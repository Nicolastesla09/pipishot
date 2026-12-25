// MediaRecorder writes as it goes, so what it saves does not say how long it is: a fragmented MP4 keeps
// the lengths it guessed at its first flush, and a WebM has none. Galleries believe the header. Here an
// MP4 is rewritten as an ordinary one and a WebM is given its Duration. Anything not understood is
// handed back as it came.

export function remux(input) {
  try {
    const bytes = input instanceof Uint8Array ? input : new Uint8Array(input)
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    if (bytes.length < 16) return input
    if (view.getUint32(0) === 0x1a45dfa3) return webm(bytes, view) || input
    if (view.getUint32(4) === fourcc('ftyp')) return mp4(bytes, view) || input
  } catch {}
  return input
}

const need = (ok) => {
  if (!ok) throw new Error('unexpected')
}
const join = (parts) => {
  const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const p of parts) {
    all.set(p, at)
    at += p.length
  }
  return all
}

// ---- MP4 -----------------------------------------------------------------------------------------
const fourcc = (name) => [...name].reduce((n, c) => n * 256 + c.charCodeAt(0), 0)
const name = (n) => String.fromCharCode(n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255)
const u64 = (view, at) => view.getUint32(at) * 2 ** 32 + view.getUint32(at + 4)
const put64 = (view, at, n) => {
  view.setUint32(at, Math.floor(n / 2 ** 32))
  view.setUint32(at + 4, n % 2 ** 32)
}

// The boxes between two points: { type, start, body, end }.
function boxes(view, from, to) {
  const list = []
  for (let at = from; at < to; ) {
    need(at + 8 <= to)
    let size = view.getUint32(at),
      body = at + 8
    if (size === 1) {
      size = u64(view, at + 8)
      body += 8
    } else if (!size) size = to - at
    need(size >= body - at && at + size <= to)
    list.push({ type: name(view.getUint32(at + 4)), start: at, body, end: at + size })
    at += size
  }
  return list
}
const inside = (view, box) => boxes(view, box.body, box.end)
const one = (list, type) => {
  const found = list.find((b) => b.type === type)
  need(found)
  return found
}

function box(type, ...parts) {
  const body = join(parts)
  const head = new Uint8Array(8)
  const view = new DataView(head.buffer)
  view.setUint32(0, body.length + 8)
  view.setUint32(4, fourcc(type))
  return join([head, body])
}
// A full box made of 32-bit words.
function table(type, version, words) {
  const body = new Uint8Array(4 + words.length * 4)
  const view = new DataView(body.buffer)
  view.setUint8(0, version)
  words.forEach((w, i) => view.setInt32(4 + i * 4, w | 0))
  return box(type, body)
}
// [value, value, ...] as [count, value] pairs.
function runs(values) {
  const list = []
  for (const v of values) {
    if (list.length && list[list.length - 1][1] === v) list[list.length - 1][0]++
    else list.push([1, v])
  }
  return list
}
// A copy of a header box with its length written in: mvhd, tkhd and mdhd keep it at different places.
function timed(bytes, b, duration) {
  const copy = bytes.slice(b.start, b.end)
  const view = new DataView(copy.buffer)
  const head = b.body - b.start,
    version = copy[head]
  need(version < 2)
  const at = head + 4 + (version ? 16 : 8) + (b.type === 'tkhd' ? 8 : 4)
  if (version) put64(view, at, duration)
  else {
    need(duration < 2 ** 32)
    view.setUint32(at, duration)
  }
  return copy
}
const scaleOf = (view, b) => view.getUint32(b.body + (view.getUint8(b.body) ? 20 : 12))

function mp4(bytes, view) {
  const top = boxes(view, 0, bytes.length)
  if (!top.some((b) => b.type === 'moof')) return null
  need(top.every((b) => ['ftyp', 'moov', 'moof', 'mdat', 'mfra', 'free', 'skip', 'sidx', 'styp'].includes(b.type)))
  const moov = one(top, 'moov')
  const parts = inside(view, moov)
  const mvhd = one(parts, 'mvhd')
  const scale = scaleOf(view, mvhd)

  const tracks = new Map()
  for (const trak of parts.filter((b) => b.type === 'trak')) {
    const kids = inside(view, trak)
    const tkhd = one(kids, 'tkhd'),
      mdia = one(kids, 'mdia')
    const media = inside(view, mdia)
    const mdhd = one(media, 'mdhd'),
      minf = one(media, 'minf')
    const info = inside(view, minf)
    const stbl = one(info, 'stbl')
    const tables = inside(view, stbl)
    const stsz = tables.find((b) => b.type === 'stsz')
    need(!stsz || !view.getUint32(stsz.body + 8))
    const id = view.getUint32(tkhd.body + (view.getUint8(tkhd.body) ? 20 : 12))
    tracks.set(id, {
      kids, tkhd, media, mdhd, info, stsd: one(tables, 'stsd'),
      scale: scaleOf(view, mdhd), samples: [], chunks: [], start: 0, time: 0,
      defaults: { desc: 1, duration: 0, size: 0, flags: 0 },
    })
  }
  for (const trex of inside(view, one(parts, 'mvex')).filter((b) => b.type === 'trex')) {
    const t = tracks.get(view.getUint32(trex.body + 4))
    if (!t) continue
    const [desc, duration, size, flags] = [8, 12, 16, 20].map((i) => view.getUint32(trex.body + i))
    t.defaults = { desc, duration, size, flags }
  }

  // Every run of samples, in the order they lie in the file.
  const chunks = []
  for (const moof of top.filter((b) => b.type === 'moof')) {
    let previousEnd = moof.start
    for (const traf of inside(view, moof).filter((b) => b.type === 'traf')) {
      const kids = inside(view, traf)
      const tfhd = one(kids, 'tfhd')
      const flags = view.getUint32(tfhd.body) & 0xffffff
      const t = tracks.get(view.getUint32(tfhd.body + 4))
      need(t)
      let at = tfhd.body + 8
      const word = () => view.getUint32((at += 4) - 4)
      let base = flags & 0x20000 ? moof.start : previousEnd
      if (flags & 1) {
        base = u64(view, at)
        at += 8
      }
      const d = { ...t.defaults }
      if (flags & 2) d.desc = word()
      if (flags & 8) d.duration = word()
      if (flags & 16) d.size = word()
      if (flags & 32) d.flags = word()

      const truns = kids.filter((b) => b.type === 'trun')
      const tfdt = kids.find((b) => b.type === 'tfdt')
      // A run of nothing (sound that ended before the picture) comes with a clock of 0.
      if (tfdt && truns.some((b) => view.getUint32(b.body + 4))) {
        const time = view.getUint8(tfdt.body) ? u64(view, tfdt.body + 4) : view.getUint32(tfdt.body + 4)
        const last = t.samples[t.samples.length - 1]
        // A gap or an overlap between fragments belongs to the sample before it.
        if (last) {
          need(last.duration + time - t.time >= 0)
          last.duration += time - t.time
        } else t.start = time
        t.time = time
      }
      let data = base
      for (const trun of truns) {
        const has = view.getUint32(trun.body) & 0xffffff
        const signed = view.getUint8(trun.body) > 0
        const count = view.getUint32(trun.body + 4)
        at = trun.body + 8
        if (has & 1) data = base + view.getInt32((at += 4) - 4)
        const first = has & 4 ? word() : null
        const each = [0x100, 0x200, 0x400, 0x800].filter((bit) => has & bit).length * 4
        need(at + each * count <= trun.end)
        const chunk = { track: t, desc: d.desc, from: data, size: 0, count }
        for (let i = 0; i < count; i++) {
          const duration = has & 0x100 ? word() : d.duration
          const size = has & 0x200 ? word() : d.size
          const own = has & 0x400 ? word() : i === 0 && first !== null ? first : d.flags
          const shift = has & 0x800 ? (signed ? view.getInt32((at += 4) - 4) : word()) : 0
          t.samples.push({ duration, size, shift, sync: !(own & 0x10000) })
          t.time += duration
          chunk.size += size
        }
        data += chunk.size
        need(chunk.from >= 0 && data <= bytes.length)
        if (!count) continue
        t.chunks.push(chunk)
        chunks.push(chunk)
      }
      previousEnd = data
    }
  }
  const used = [...tracks.values()].filter((t) => t.samples.length)
  need(used.length)
  const origin = Math.min(...used.map((t) => t.start / t.scale))

  const payload = chunks.reduce((n, c) => n + c.size, 0)
  const wide = payload + bytes.length > 0xffffffff
  let movie = 0
  for (const t of used) {
    t.length = t.samples.reduce((n, s) => n + s.duration, 0)
    t.delay = Math.round((t.start / t.scale - origin) * scale)
    t.shown = Math.round((t.length / t.scale) * scale)
    movie = Math.max(movie, t.delay + t.shown)
  }

  const trak = (t) => {
    const sizes = t.samples.map((s) => s.size)
    const times = runs(t.samples.map((s) => s.duration))
    const out = [t.stsd && bytes.subarray(t.stsd.start, t.stsd.end), table('stts', 0, [times.length, ...times.flat()])]
    if (t.samples.some((s) => s.shift)) {
      const shifts = runs(t.samples.map((s) => s.shift))
      out.push(table('ctts', shifts.some((r) => r[1] < 0) ? 1 : 0, [shifts.length, ...shifts.flat()]))
    }
    const sync = t.samples.flatMap((s, i) => (s.sync ? [i + 1] : []))
    if (sync.length < t.samples.length) out.push(table('stss', 0, [sync.length, ...sync]))
    const groups = []
    t.chunks.forEach((c, i) => {
      const last = groups[groups.length - 1]
      if (!last || last[1] !== c.count || last[2] !== c.desc) groups.push([i + 1, c.count, c.desc])
    })
    out.push(table('stsc', 0, [groups.length, ...groups.flat()]))
    out.push(table('stsz', 0, [0, sizes.length, ...sizes]))
    const offsets = t.chunks.flatMap((c) => (wide ? [Math.floor(c.to / 2 ** 32), c.to % 2 ** 32] : [c.to]))
    out.push(table(wide ? 'co64' : 'stco', 0, [t.chunks.length, ...offsets]))

    const copy = (b) => bytes.subarray(b.start, b.end)
    const minf = box('minf', ...t.info.map((b) => (b.type === 'stbl' ? box('stbl', ...out) : copy(b))))
    const mdia = box('mdia', ...t.media.map((b) => (b.type === 'mdhd' ? timed(bytes, b, t.length) : b.type === 'minf' ? minf : copy(b))))
    const kids = []
    for (const b of t.kids) {
      if (b.type === 'edts') continue
      if (b.type === 'tkhd') {
        kids.push(timed(bytes, b, t.delay + t.shown))
        const edit = editOf(view, t, scale)
        if (edit) kids.push(edit)
      } else kids.push(b.type === 'mdia' ? mdia : copy(b))
    }
    return box('trak', ...kids)
  }
  const header = () => {
    let next = 0
    // A track that never got a sample is left out.
    const list = [...tracks.values()].map((t) => (t.samples.length ? trak(t) : new Uint8Array(0)))
    return box('moov', ...parts.filter((b) => b.type !== 'mvex').map((b) =>
      b.type === 'mvhd' ? timed(bytes, b, movie) : b.type === 'trak' ? list[next++] : bytes.subarray(b.start, b.end)))
  }
  const ftyp = one(top, 'ftyp')
  const mdatHead = new Uint8Array(wide ? 16 : 8)
  const head = new DataView(mdatHead.buffer)
  head.setUint32(0, wide ? 1 : payload + 8)
  head.setUint32(4, fourcc('mdat'))
  if (wide) put64(head, 8, payload + 16)
  // The header's size does not depend on where the data lands, so it is made once to be measured.
  for (const c of chunks) c.to = 0
  let at = ftyp.end - ftyp.start + header().length + mdatHead.length
  for (const c of chunks) {
    c.to = at
    at += c.size
  }
  return join([bytes.subarray(ftyp.start, ftyp.end), header(), mdatHead, ...chunks.map((c) => bytes.subarray(c.from, c.from + c.size))])
}
// An edit list: kept from the source if it skips into the media, and led by a pause for a late track.
function editOf(view, t, scale) {
  let skip = 0
  const edts = t.kids.find((b) => b.type === 'edts')
  if (edts) {
    const elst = one(inside(view, edts), 'elst')
    const version = view.getUint8(elst.body),
      count = view.getUint32(elst.body + 4)
    need(count === 1 && version < 2)
    skip = version ? u64(view, elst.body + 16) : view.getInt32(elst.body + 12)
    need(skip >= 0 && skip < t.length)
  }
  if (!t.delay && !skip) return null
  const entries = []
  if (t.delay) entries.push(t.delay, -1, 0x10000)
  entries.push(t.shown - Math.round((skip / t.scale) * scale), skip, 0x10000)
  return box('edts', table('elst', 0, [entries.length / 3, ...entries]))
}

// ---- WebM ----------------------------------------------------------------------------------------
const SEGMENT = 0x18538067,
  SEEKHEAD = 0x114d9b74,
  INFO = 0x1549a966,
  CLUSTER = 0x1f43b675,
  CUES = 0x1c53bb6b,
  VOID = 0xec,
  DURATION = 0x4489,
  SCALE = 0x2ad7b1,
  TIMECODE = 0xe7,
  SIMPLE = 0xa3,
  GROUP = 0xa0,
  BLOCK = 0xa1,
  BLOCK_DURATION = 0x9b,
  POSITION = 0xa7
// What may follow a cluster of unknown length, and so ends it.
const LEVEL1 = [SEEKHEAD, INFO, CLUSTER, CUES, 0x1654ae6b, 0x1254c367, 0x1043a770, 0x1941a469]

// A number of EBML: the leading zeros of its first byte say how many bytes it takes.
function vint(bytes, at, keep) {
  const first = bytes[at]
  need(first)
  const long = Math.clz32(first) - 23
  need(at + long <= bytes.length)
  let value = keep ? first : first & (0xff >> long),
    ones = !keep && value === 0xff >> long
  for (let i = 1; i < long; i++) {
    value = value * 256 + bytes[at + i]
    ones &&= bytes[at + i] === 255
  }
  return { value: ones ? null : value, long }
}
// { id, start, body, end }; `end` is null where the length was never written.
function element(bytes, at, to) {
  const id = vint(bytes, at, true)
  const size = vint(bytes, at + id.long)
  const body = at + id.long + size.long
  const end = size.value === null ? null : body + size.value
  need(body <= to && (end === null || end <= to))
  return { id: id.value, start: at, body, end, long: size.long, sizeAt: at + id.long }
}
function children(bytes, from, to) {
  const list = []
  for (let at = from; at < to; ) {
    const e = element(bytes, at, to)
    need(e.end !== null)
    list.push(e)
    at = e.end
  }
  return list
}
const number = (bytes, e) => bytes.subarray(e.body, e.end).reduce((n, b) => n * 256 + b, 0)
// A size written in `long` bytes, or in more if it does not fit.
function sized(value, long) {
  while (value >= 2 ** (7 * long) - 1) long++
  need(long <= 8)
  const out = new Uint8Array(long)
  for (let i = long - 1; i >= 0; i--, value = Math.floor(value / 256)) out[i] = value % 256
  out[0] |= 0x80 >> (long - 1)
  return out
}

function webm(bytes, view) {
  const head = element(bytes, 0, bytes.length)
  const segment = element(bytes, head.end, bytes.length)
  need(segment.id === SEGMENT)
  const stop = segment.end ?? bytes.length

  let info = null,
    after = null, // what follows Info
    indexed = false,
    scale = 1e6,
    cluster = 0
  const last = new Map() // track -> { time, step, length }
  const block = (e, length) => {
    const track = vint(bytes, e.body)
    const at = e.body + track.long
    need(at + 3 <= e.end)
    const time = cluster + view.getInt16(at)
    const seen = last.get(track.value)
    if (!seen) last.set(track.value, { time, step: 0, length })
    else if (time >= seen.time) last.set(track.value, { time, step: time - seen.time || seen.step, length })
  }
  for (let at = segment.body; at < stop; ) {
    const e = element(bytes, at, stop)
    if (e.id === CLUSTER) {
      const to = e.end ?? stop
      for (at = e.body; at < to; ) {
        if (e.end === null && LEVEL1.includes(vint(bytes, at, true).value)) break
        const c = element(bytes, at, to)
        need(c.end !== null)
        if (c.id === TIMECODE) cluster = number(bytes, c)
        else if (c.id === POSITION) indexed = true
        else if (c.id === SIMPLE) block(c)
        else if (c.id === GROUP) {
          const kids = children(bytes, c.body, c.end)
          const length = kids.find((k) => k.id === BLOCK_DURATION)
          for (const k of kids) if (k.id === BLOCK) block(k, length && number(bytes, length))
        }
        at = c.end
      }
      continue
    }
    need(e.end !== null)
    if (e.id === SEEKHEAD || e.id === CUES) indexed = true
    if (e.id === INFO) info = e
    else if (info && e.start === info.end) after = e
    at = e.end
  }
  need(info && last.size)
  const fields = children(bytes, info.body, info.end)
  const unit = fields.find((f) => f.id === SCALE)
  if (unit) scale = number(bytes, unit)
  const duration = Math.max(...[...last.values()].map((t) => t.time + (t.length ?? (t.step || Math.round(33e6 / scale)))))
  need(duration > 0)

  const old = fields.find((f) => f.id === DURATION)
  if (old) {
    const copy = bytes.slice()
    const at = new DataView(copy.buffer)
    if (old.end - old.body === 8) at.setFloat64(old.body, duration)
    else if (old.end - old.body === 4) at.setFloat32(old.body, duration)
    else need(false)
    return copy
  }
  const field = new Uint8Array(11)
  field.set([0x44, 0x89, 0x88])
  new DataView(field.buffer).setFloat64(3, duration)
  const size = sized(info.end - info.body + field.length, info.long)
  const fresh = join([bytes.subarray(info.start, info.sizeAt), size, bytes.subarray(info.body, info.end), field])
  const grown = fresh.length - (info.end - info.start)

  // Room taken from a Void after Info leaves everything else where it was.
  let tail = info.end,
    filler = new Uint8Array(0)
  if (after?.id === VOID) {
    const left = after.end - after.start - grown
    if (left === 0 || left >= 2) {
      tail = after.end
      if (left) {
        const long = left > 9 ? 8 : 1
        filler = new Uint8Array(left)
        filler.set([VOID, ...sized(left - 1 - long, long)])
      }
    }
  }
  // Otherwise what comes later moves, which an index of positions would not survive.
  const moved = fresh.length + filler.length - (tail - info.start)
  if (moved && indexed) return null
  let lead = bytes.subarray(0, info.start)
  if (moved && segment.end !== null)
    lead = join([bytes.subarray(0, segment.sizeAt), sized(segment.end - segment.body + moved, segment.long), bytes.subarray(segment.body, info.start)])
  return join([lead, fresh, filler, bytes.subarray(tail)])
}
