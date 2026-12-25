import { test } from 'node:test'
import assert from 'node:assert/strict'
import { remux } from '../src/remux.js'

// ---- A small fragmented MP4, written the way a recorder writes one --------------------------------
const cat = (...parts) => Buffer.concat(parts.flat())
const u32 = (...ns) => cat(ns.map((n) => {
  const b = Buffer.alloc(4)
  b.writeUInt32BE(n >>> 0)
  return b
}))
const u64 = (n) => u32(Math.floor(n / 2 ** 32), n % 2 ** 32)
const box = (type, ...parts) => {
  const body = cat(...parts)
  return cat(u32(body.length + 8), Buffer.from(type), body)
}
const full = (type, version, flags, ...parts) => box(type, u32(version * 2 ** 24 + flags), ...parts)

const MOVIE = 1000,
  VIDEO = { id: 1, scale: 30000, step: 1000, count: 90, per: 12 }, // 3 s, first fragment 0.4 s
  AUDIO = { id: 2, scale: 48000, step: 960, count: 120, late: 0.5 } // 2.4 s from 0.5 s
const BIG = 2 ** 32 // a tfdt that only fits in 64 bits
const NON_SYNC = 0x10000

const samplesOf = (t) => Array.from({ length: t.count }, (_, i) => ({
  data: Buffer.alloc(3 + ((i * 7 + t.id) % 11), (i * 3 + t.id * 100) & 255),
  duration: t.step,
  shift: t.id === 1 ? [0, 2000, 0][i % 3] : 0,
  sync: t.id === 2 || i % 36 === 0,
}))

const trak = (t) => box('trak',
  full('tkhd', 0, 3, u32(0, 0, t.id, 0, 400), Buffer.alloc(60)),
  box('mdia',
    full('mdhd', 0, 0, u32(0, 0, t.scale, t.scale * 0.4, 0)),
    full('hdlr', 0, 0, u32(0), Buffer.from(t.id === 1 ? 'vide' : 'soun'), Buffer.alloc(13)),
    box('minf', box('stbl', full('stsd', 0, 0, u32(1), box('test', Buffer.from('codec' + t.id))),
      full('stts', 0, 0, u32(0)), full('stsc', 0, 0, u32(0)), full('stsz', 0, 0, u32(0, 0)), full('stco', 0, 0, u32(0))))))

// `explicit` gives each traf its own base offset; otherwise it counts from its moof.
function movie({ explicit = false, base = BIG, hollow = false, mute = false } = {}) {
  const video = samplesOf(VIDEO),
    audio = mute ? [] : samplesOf(AUDIO)
  const ftyp = box('ftyp', Buffer.from('iso6'), u32(1), Buffer.from('iso6mp41'))
  const moov = box('moov', full('mvhd', 0, 0, u32(0, 0, MOVIE, 400), Buffer.alloc(80)), trak(VIDEO), trak(AUDIO),
    box('mvex', full('trex', 0, 0, u32(1, 1, VIDEO.step, 0, NON_SYNC)), full('trex', 0, 0, u32(2, 1, 0, 0, 0))))
  const out = [ftyp, moov]
  let length = ftyp.length + moov.length,
    audioAt = 0
  const push = (b) => {
    out.push(b)
    length += b.length
  }
  for (let from = 0, seq = 1; from < VIDEO.count; from += VIDEO.per, seq++) {
    const vids = video.slice(from, from + VIDEO.per)
    const until = (from + VIDEO.per) / 30 - AUDIO.late
    const auds = []
    while (audioAt < audio.length && (audioAt * AUDIO.step) / AUDIO.scale < until) auds.push(audio[audioAt++])
    const moofAt = length
    // Video: two runs, durations from trex, first_sample_flags, signed or unsigned offsets.
    const half = [vids.slice(0, 5), vids.slice(5)]
    const build = (offsets) => {
      const vtraf = box('traf',
        full('tfhd', 0, explicit ? 1 : 0x20000, u32(1), explicit ? u64(moofAt) : Buffer.alloc(0)),
        full('tfdt', 1, 0, u64(base + from * VIDEO.step)),
        half.map((run, i) => full('trun', seq % 2, 0x1 | 0x200 | 0x800 | (run[0].sync ? 0x4 : 0),
          u32(run.length, offsets[i]), run[0].sync ? u32(0) : Buffer.alloc(0),
          run.map((s) => u32(s.data.length, s.shift)))))
      // Audio: size and duration per sample, flags from tfhd; the second runs straight on.
      const atraf = auds.length ? box('traf',
        full('tfhd', 0, 0x20 | (explicit ? 1 : 0x20000), u32(2), explicit ? u64(moofAt) : Buffer.alloc(0), u32(0)),
        full('tfdt', 1, 0, u64(base * 1.6 + Math.round(AUDIO.late * AUDIO.scale) + (audioAt - auds.length) * AUDIO.step)),
        full('trun', 0, 0x1 | 0x100 | 0x200, u32(1, offsets[2], auds[0].duration, auds[0].data.length)),
        full('trun', 0, 0x100 | 0x200, u32(auds.length - 1), auds.slice(1).map((s) => u32(s.duration, s.data.length)))) : Buffer.alloc(0)
      return box('moof', full('mfhd', 0, 0, u32(seq)), vtraf, atraf)
    }
    const size = build([0, 0, 0]).length
    const bytes = (list) => list.reduce((n, s) => n + s.data.length, 0)
    const first = size + 8
    push(build([first, first + bytes(half[0]), first + bytes(vids)]))
    push(box('mdat', [...vids, ...auds].map((s) => s.data)))
  }
  // Sound that ended before the picture: a last run of nothing, its clock back at 0.
  if (hollow) push(box('moof', full('mfhd', 0, 0, u32(99)), box('traf',
    full('tfhd', 0, 0x20020, u32(2, 0)), full('tfdt', 1, 0, u64(0)), full('trun', 1, 0x301, u32(0, 0)))))
  push(box('mfra', full('mfro', 0, 0, u32(16))))
  return { file: new Uint8Array(cat(out)), video, audio }
}

// ---- Reading an ordinary MP4 back -----------------------------------------------------------------
function boxes(b, from = 0, to = b.length) {
  const list = []
  for (let at = from; at < to; at += b.readUInt32BE(at)) {
    assert.ok(b.readUInt32BE(at) >= 8 && at + b.readUInt32BE(at) <= to)
    list.push({ type: b.toString('latin1', at + 4, at + 8), at, body: at + 8, end: at + b.readUInt32BE(at) })
  }
  return list
}
const find = (b, parent, path) => path.split('/').reduce((p, type) => p && boxes(b, p.body, p.end).find((x) => x.type === type), parent)
const words = (b, x) => x ? Array.from({ length: (x.end - x.body - 4) / 4 }, (_, i) => b.readUInt32BE(x.body + 4 + i * 4)) : []

function read(bytes) {
  const b = Buffer.from(bytes)
  const top = boxes(b)
  assert.deepEqual(top.map((x) => x.type), ['ftyp', 'moov', 'mdat'])
  const moov = top[1]
  assert.equal(find(b, moov, 'mvex'), undefined)
  const scale = words(b, find(b, moov, 'mvhd'))[2]
  const tracks = boxes(b, moov.body, moov.end).filter((x) => x.type === 'trak').map((trak) => {
    const stbl = find(b, trak, 'mdia/minf/stbl')
    const t = (type) => words(b, find(b, stbl, type))
    const stsz = t('stsz').slice(2),
      stsc = t('stsc').slice(1),
      stco = t('stco').slice(1)
    const data = []
    let sample = 0
    stco.forEach((offset, chunk) => {
      let i = stsc.length - 3
      while (stsc[i] > chunk + 1) i -= 3
      for (let n = 0; n < stsc[i + 1]; n++) {
        data.push(b.subarray(offset, offset + stsz[sample]))
        offset += stsz[sample++]
      }
    })
    const expand = (list) => {
      const out = []
      for (let i = 0; i < list.length; i += 2) out.push(...Array(list[i]).fill(list[i + 1] | 0))
      return out
    }
    const elst = words(b, find(b, trak, 'edts/elst'))
    return {
      data,
      durations: expand(t('stts').slice(1)),
      shifts: expand(t('ctts').slice(1)),
      sync: find(b, stbl, 'stss') ? t('stss').slice(1) : null,
      stsd: b.subarray(find(b, stbl, 'stsd').at, find(b, stbl, 'stsd').end),
      mdhd: words(b, find(b, trak, 'mdia/mdhd')),
      tkhd: words(b, find(b, trak, 'tkhd'))[4],
      elst: elst.length ? elst.slice(1) : null,
    }
  })
  return { scale, duration: words(b, find(b, moov, 'mvhd'))[3], tracks }
}

test('a fragmented MP4 becomes an ordinary one with its true length', () => {
  for (const options of [{}, { explicit: true }, { base: 0 }, { hollow: true }]) {
    const { file, video, audio } = movie(options)
    const before = file.slice()
    const out = remux(file)
    assert.notEqual(out, file)
    assert.deepEqual(file, before, 'the source is left alone')
    const got = read(out)
    assert.equal(got.duration, 3000, 'the longer of 3 s of picture and 0.5 + 2.4 s of sound')
    for (const [i, t, want] of [[0, VIDEO, video], [1, AUDIO, audio]]) {
      const track = got.tracks[i]
      assert.equal(track.data.length, t.count)
      want.forEach((s, n) => assert.deepEqual(track.data[n], s.data, 'sample ' + n))
      assert.deepEqual(track.durations, want.map((s) => s.duration))
      assert.equal(track.mdhd[3], t.count * t.step)
      assert.ok(track.stsd.includes('codec' + t.id))
    }
    const [v, a] = got.tracks
    assert.deepEqual(v.shifts, video.map((s) => s.shift))
    assert.deepEqual(v.sync, [1, 37, 73])
    assert.equal(a.sync, null)
    assert.equal(v.tkhd, 3000)
    assert.equal(a.tkhd, 2900)
    assert.equal(v.elst, null)
    assert.deepEqual(a.elst.map((n) => n | 0), [500, -1, 0x10000, 2400, 0, 0x10000])
  }
})

test('a track that never got a sample is left out', () => {
  const { file, video } = movie({ mute: true })
  const got = read(remux(file))
  assert.equal(got.duration, 3000)
  assert.equal(got.tracks.length, 1)
  assert.equal(got.tracks[0].data.length, video.length)
})

// ---- WebM -----------------------------------------------------------------------------------------
const vint = (n) => Buffer.from([1, 0, 0, 0, (n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255])
const el = (id, ...parts) => cat(Buffer.from(id, 'hex'), vint(cat(...parts).length), ...parts)
const open = (id, ...parts) => cat(Buffer.from(id, 'hex'), Buffer.from('01ffffffffffffff', 'hex'), ...parts)
const uint = (n) => Buffer.from([(n >> 16) & 255, (n >> 8) & 255, n & 255])
const block = (track, time) => cat(Buffer.from([0x80 | track, (time >> 8) & 255, time & 255, 0x80]), Buffer.alloc(5, time))
const EBML = el('1a45dfa3', el('4282', Buffer.from('webm')))
const float = (n) => {
  const b = Buffer.alloc(8)
  b.writeDoubleBE(n)
  return b
}
function webm({ duration, open: unknown = true, extra = [], cues = false } = {}) {
  const info = el('1549a966', el('2ad7b1', uint(1000000)), el('4d80', Buffer.from('x')), duration === undefined ? [] : [el('4489', float(duration))])
  const clusters = [0, 1000, 2000].map((at) => (unknown ? open : el)('1f43b675', el('e7', uint(at)),
    el('a3', block(1, 0)), el('a3', block(2, 10)), el('a3', block(1, 33)), el('a0', el('a1', block(2, 960)), el('9b', uint(40)))))
  const body = [info, ...extra, el('1654ae6b'), ...clusters, ...(cues ? [el('1c53bb6b', el('bb'))] : [])]
  return new Uint8Array(cat(EBML, unknown ? open('18538067', ...body) : el('18538067', ...body)))
}
const durationOf = (bytes) => {
  const b = Buffer.from(bytes)
  const at = b.indexOf(Buffer.from('4489', 'hex'))
  assert.ok(at > 0)
  return b.readDoubleBE(at + (b[at + 2] === 0x88 ? 3 : 10))
}

test('a WebM is told how long it is', () => {
  for (const unknown of [true, false]) {
    const file = webm({ open: unknown })
    const out = remux(file)
    assert.equal(out.length, file.length + 11)
    assert.equal(durationOf(out), 3000, 'the last cluster, its last block and that block\'s length')
    // Apart from the new field and the two sizes around it, nothing has changed.
    assert.deepEqual(Buffer.from(out).subarray(-200), Buffer.from(file).subarray(-200))
    assert.deepEqual(remux(out), out, 'and it is stable')
  }
  const written = webm({ duration: 5 })
  const out = remux(written)
  assert.equal(out.length, written.length)
  assert.equal(durationOf(out), 3000)
})

test('an index of positions is never left stale', () => {
  const stuck = webm({ cues: true })
  assert.equal(remux(stuck), stuck)
  const roomy = webm({ cues: true, open: false, extra: [el('ec', Buffer.alloc(40))] })
  const out = remux(roomy)
  assert.equal(out.length, roomy.length)
  assert.equal(durationOf(out), 3000)
  const at = (bytes) => Buffer.from(bytes).indexOf(Buffer.from('1f43b675', 'hex'))
  assert.equal(at(out), at(roomy))
})

test('anything not understood comes back as it was', () => {
  const { file } = movie()
  const inputs = [new Uint8Array(0), new Uint8Array(3), new Uint8Array(100).fill(7), file.subarray(0, file.length - 700),
    webm().subarray(0, 90), new Uint8Array(cat(EBML, Buffer.alloc(40))), new Uint8Array(cat(box('ftyp', u32(0)), u32(9999), Buffer.alloc(30)))]
  for (const input of inputs) assert.equal(remux(input), input)
  const plain = remux(file)
  assert.equal(remux(plain), plain, 'an ordinary MP4 is not touched')
  const buffer = new ArrayBuffer(64)
  assert.equal(remux(buffer), buffer)
  assert.equal(remux(null), null)
})
