import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { Game } from '../src/game.js'
import { SILENT, seeded } from '../src/silent.js'
import { DARE_MAX, openDare, packLog, readDare, sealDare, unpackLog, validId } from '../src/dare.js'
import { compareNights, dareLink, dareOf, dareRef, fetchDare, nightOf, publishDare, rivalOf, settleDare } from '../src/challenge.js'
import { REPLAY_TEXT } from '../src/replay-i18n.js'
import { LANGS } from '../src/i18n.js'
import { MOMENTS } from '../src/moments.js'
import { isDareable, TRIAL, trialOf } from '../src/trial.js'
import worker from '../worker/index.js'
import { KEEP_MS, PER_HOUR } from '../worker/challenge.js'

// A night by script: { step: fn }. Any screen, any frame rate: only steps count.
function night(script, prepare) {
  const g = new Game(0, false, null, { silent: true, lang: 'en' })
  prepare?.(g)
  for (let i = 0; i < 6000 && !g.ended; i++) {
    script[i]?.(g)
    g.step()
  }
  return g
}
const aim = (g, angle, power) => ([g.angle, g.power] = [angle, power])
const quiet = { 30: (g) => aim(g, 45, 29), 40: (g) => g.tap(true) }
const loud = { 40: (g) => g.tap(true) }
// Over ten seconds, with pauses, moves and both draughts.
const long = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [
  [100 + i * 150, (g) => (aim(g, 45 + (i % 3), 29), g.tap(true))],
  [122 + i * 150, (g) => g.tap(false)],
]).flat())

test('the original wide 3 AM challenge keeps its rules for the ghost, retry and return link', async () => {
  // This shot reaches the quiet wall of the old bowl but misses the new one.
  const original = { mode: '3am', v: 1, log: '0a45,32;40t1' }
  const { dare, night: result } = await fetchDare({ sealed: await sealDare(original) })
  assert.equal(result.won, true)
  assert.equal(rivalOf(dare, 'en').game.level.scale, 1.3)
  const reply = new Game(0, false, null, { silent: true, silentVersion: dare.v })
  aim(reply, 45, 32)
  for (let i = 0; i < 40; i++) reply.step()
  reply.tap(true)
  assert.equal(dareOf(reply).v, 1)
  assert.deepEqual(settleDare(dareOf(reply)), result)
  const current = dareOf(night({ 0: (g) => aim(g, 45, 32), 40: (g) => g.tap(true) }))
  assert.equal(current.v, SILENT.version)
  assert.equal(rivalOf(current, 'en').game.level.scale, 1)
  assert.equal(settleDare(current).outcome, 'alarm')
})

test('an old wide trial dare keeps its bowl for the ghost and the reply, and new turns are true width', async () => {
  for (const mode of ['t-bell', 't-boss', 'day-2026-12-24', 't-free-1'].filter(isDareable)) {
    const original = { mode, v: 1, log: '0t1' }
    const got = await fetchDare({ sealed: await sealDare(original) })
    assert.ok(got.dare, mode + ' ' + JSON.stringify(got))
    const ghost = rivalOf(got.dare, 'en').game
    assert.equal(ghost.level.trialVersion, 1, mode)
    const reply = new Game(0, false, null, { trial: mode, trialVersion: got.dare.v, lang: 'en' })
    assert.equal(reply.level.scale, ghost.level.scale, mode)
    assert.equal(dareOf(reply).v, 1, mode)
    const current = new Game(0, false, null, { trial: mode, lang: 'en' })
    assert.equal(dareOf(current).v, TRIAL.version, mode)
    assert.equal(rivalOf(dareOf(current), 'en').game.level.trialVersion, TRIAL.version, mode)
    if (mode !== 't-boss') {
      assert.equal(ghost.level.widen, 1.3, mode)
      assert.equal(current.level.widen, 1, mode)
      assert.equal(current.level.scale, 1, mode)
    }
    assert.deepEqual(await fetchDare({ sealed: await sealDare({ ...original, v: TRIAL.version + 1 }) }), { error: 'version', mode })
  }
  assert.equal(trialOf('t-bell', 1).level.widen, 1.3)
  assert.equal(trialOf('t-bell').level.widen, 1)
  assert.equal(trialOf('t-bell', 7).level.trialVersion, TRIAL.version)
})

test('a dare is the whole turn, not its last seconds', () => {
  const g = night(long)
  assert.ok(g.time > 10, 'seconds ' + g.time)
  assert.equal(g.shifts, 2)
  const dare = dareOf(g)
  assert.deepEqual(readDare(JSON.parse(JSON.stringify(dare))), dare)
  assert.deepEqual(settleDare(dare), nightOf(g))
})

test('the same inputs end the same on an upright and a wide screen, and the ghost changes nothing', () => {
  const upright = night(long, (g) => (g.aspect = 1.9)),
    wide = night(long, (g) => (g.aspect = 0.8))
  assert.deepEqual(nightOf(upright), nightOf(wide))
  const alone = night(quiet)
  const rival = rivalOf(dareOf(night(loud)), 'en')
  const beside = new Game(0, false, null, { silent: true, lang: 'en' })
  for (let i = 0; i < 6000 && !beside.ended; i++) {
    quiet[i]?.(beside)
    beside.step()
    rival.step()
  }
  assert.deepEqual(nightOf(beside), nightOf(alone))
  assert.equal(rival.game.silent.outcome, 'alarm')
})

test('a finished night beats a failed one, then noise, Ninja points and time decide', () => {
  const base = { won: true, peak: 40, points: 232, hits: 116, time: 9 }
  const better = (a, b) => assert.deepEqual([compareNights({ ...base, ...a }, { ...base, ...b }), compareNights({ ...base, ...b }, { ...base, ...a })], [1, -1])
  better({}, { won: false, peak: 1, hits: 115 })
  better({ peak: 32, points: 1, time: 20 }, { peak: 33 })
  better({ points: 233, time: 20 }, { points: 232 })
  better({ time: 8.9 }, {})
  better({ won: false, hits: 60, peak: 100 }, { won: false, hits: 59, peak: 10 })
  assert.equal(compareNights(base, { ...base }), 0)
  assert.equal(compareNights({ ...base, won: false }, { ...base, won: false, peak: 99, time: 1 }), 0)
})

test('only well-formed dares are read, and nothing extra survives', () => {
  const good = dareOf(night(quiet))
  assert.deepEqual(readDare({ ...good, name: 'x', email: 'y', pid: 'z' }), good)
  for (const bad of [null, 1, 'x', {}, { ...good, v: 0 }, { ...good, v: '1' }, { ...good, mode: 'boss' }, { ...good, log: '' },
    { ...good, log: '5t0' }, { ...good, log: good.log + ';' }, { ...good, log: '5t1;<script>' }, { ...good, log: '5t1;9a45' },
    { ...good, log: '1t1;'.repeat(DARE_MAX / 4) + '1t1' }]) assert.equal(readDare(bad), null, JSON.stringify(bad)?.slice(0, 60))
  assert.deepEqual(unpackLog(packLog([[0, 'v', 1, 2], [3, 'a', -20, 40], [3, 't', 1], [90, 'l', 'es'], [90, 'x'], [95, 't', 0]])),
    [[3, 'a', -20, 40], [3, 't', 1], [90, 'x'], [95, 't', 0]])
})

test('a link can carry the dare itself, and a damaged one is caught', async () => {
  const dare = dareOf(night(long))
  const sealed = await sealDare(dare)
  assert.match(sealed, /^z[\w-]+$/)
  assert.ok(sealed.length < 400, 'length ' + sealed.length)
  assert.deepEqual(await openDare(sealed), dare)
  const home = 'https://pipi.example/'
  const ref = dareRef(new URL(dareLink(home, { sealed })))
  assert.deepEqual((await fetchDare(ref)).night, settleDare(dare))
  for (const bad of ['', 'z', 'q123', sealed.slice(0, -9), 'z!!!', 'r' + btoa('1|nonsense')]) assert.equal(await openDare(bad), null, bad)
  assert.deepEqual(dareRef(new URL(home + '?c=abc')), { id: 'abc' })
  assert.equal(dareRef(new URL(home + '?mode=3am#visit')), null)
  // Too long for a link: none, rather than one that breaks when it is pasted.
  let log = '9t1'
  const roll = seeded(5)
  while (log.length < DARE_MAX - 20) log += ';' + Math.floor(roll() * 900) + 'a' + Math.floor(roll() * 180) + ',' + Math.floor(roll() * 100)
  assert.equal(await sealDare({ v: 1, log }), '')
})

// The real Pages code on real SQL.
function server({ auth = false, migrated = true } = {}) {
  const db = new DatabaseSync(':memory:')
  for (const file of ['schema.sql', 'migrations/0001_accounts.sql', ...(migrated ? ['migrations/0002_challenges.sql'] : [])])
    db.exec(readFileSync(new URL('../worker/' + file, import.meta.url), 'utf8'))
  const DB = { prepare(sql) {
    const stmt = db.prepare(sql)
    let args = []
    const query = {
      bind(...values) { args = values; return query },
      first() { return stmt.get(...args) },
      all() { return { results: stmt.all(...args) } },
      run() { return { meta: stmt.run(...args) } },
    }
    return query
  } }
  const env = { DB, ...(auth && { AUTH_REQUIRED: 'true', APP_ORIGIN: 'https://pipi.example', GOOGLE_CLIENT_ID: 'x' }) }
  const fetcher = (path, init = {}) => worker.fetch(new Request(new URL(path, 'https://pipi.example'), {
    ...init, headers: { ...init.headers, origin: init.origin || 'https://pipi.example', 'cf-connecting-ip': init.ip || '203.0.113.5' } }), env)
  return { db, fetcher }
}

test('A dares B through the server and B dares A back, both as guests', async () => {
  for (const auth of [false, true]) {
    const { db, fetcher } = server({ auth })
    const a = night(loud)
    const link = await publishDare(dareOf(a), fetcher)
    assert.ok(validId(link.id))
    const got = await fetchDare(dareRef(new URL(dareLink('https://pipi.example/', link))), fetcher)
    assert.deepEqual(got.night, nightOf(a))
    const b = night(quiet)
    assert.equal(compareNights(nightOf(b), got.night), 1)
    const back = await publishDare(dareOf(b), fetcher)
    assert.notEqual(back.id, link.id)
    assert.deepEqual((await fetchDare(back, fetcher)).night, nightOf(b))
    // The row holds the inputs and nothing about anybody.
    const row = db.prepare('SELECT * FROM challenges WHERE id = ?').get(link.id)
    assert.deepEqual(Object.keys(row), ['id', 'version', 'mode', 'log', 'source', 'created_at', 'expires_at'])
    assert.match(row.source, /^[0-9a-f]{6}$/)
    db.close()
  }
})

test('the server refuses what is malformed, too large, too frequent or from elsewhere', async () => {
  const { db, fetcher } = server()
  const dare = dareOf(night(quiet))
  const post = (body, more) => fetcher('/api/challenge', { method: 'POST', headers: { 'content-type': 'application/json' }, body: typeof body === 'string' ? body : JSON.stringify(body), ...more })
  assert.equal((await post('{')).status, 400)
  assert.equal((await post({ ...dare, log: 'x' })).status, 400)
  assert.equal((await post({ ...dare, log: '1t1;'.repeat(DARE_MAX) })).status, 413)
  assert.equal((await fetcher('/api/challenge')).status, 404)
  assert.equal((await fetcher('/api/challenge/' + 'a'.repeat(12), { method: 'DELETE' })).status, 404)
  for (let i = 0; i < PER_HOUR; i++) assert.equal((await post(dare)).status, 200)
  assert.equal((await post(dare)).status, 429)
  assert.equal((await post(dare, { ip: '198.51.100.77' })).status, 200, 'somebody else is not held up')
  assert.ok((await publishDare(dare, fetcher)).sealed, 'the player still gets a link')
  db.close()
  const signed = server({ auth: true })
  const outside = await signed.fetcher('/api/challenge', { method: 'POST', origin: 'https://evil.example', headers: { 'content-type': 'application/json' }, body: JSON.stringify(dare) })
  assert.equal(outside.status, 403)
  signed.db.close()
})

test('expired, missing, damaged, other-version and unreachable dares are told apart', async () => {
  const { db, fetcher } = server()
  const dare = dareOf(night(quiet))
  const { id } = await publishDare(dare, fetcher)
  db.prepare('UPDATE challenges SET expires_at = ?').run(Date.now() - 1)
  assert.deepEqual(await fetchDare({ id }, fetcher), { error: 'gone' })
  // The next post sweeps it away.
  await publishDare(dare, fetcher)
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM challenges').get().n, 1)
  assert.ok(db.prepare('SELECT expires_at - created_at AS kept FROM challenges').get().kept === KEEP_MS)
  assert.deepEqual(await fetchDare({ id: 'a'.repeat(12) }, fetcher), { error: 'gone' })
  assert.deepEqual(await fetchDare({ id: '../rank' }, fetcher), { error: 'gone' })
  const answer = (body, status = 200) => async () => new Response(body, { status })
  assert.deepEqual(await fetchDare({ id }, answer('{"v":1}')), { error: 'broken' })
  assert.deepEqual(await fetchDare({ id }, answer('<html>')), { error: 'broken' })
  assert.deepEqual(await fetchDare({ id }, answer('', 500)), { error: 'offline' })
  assert.deepEqual(await fetchDare({ id }, async () => { throw new TypeError('network') }), { error: 'offline' })
  assert.deepEqual(await fetchDare({ id }, answer(JSON.stringify({ ...dare, v: SILENT.version + 1 }))), { error: 'version' })
  db.close()
  // A server whose database has not been migrated yet: links still work.
  const old = server({ migrated: false })
  assert.ok((await publishDare(dare, old.fetcher)).sealed)
  assert.equal((await old.fetcher('/api/rank')).status, 200)
  old.db.close()
})

test('a dare that never fires is over with the clock, not never', () => {
  assert.equal(settleDare({ v: SILENT.version, mode: '3am', log: '9999x' }).outcome, 'time')
})

test('the replay and challenge words exist in every language, for every moment', () => {
  const keys = Object.keys(REPLAY_TEXT.en).sort()
  for (const kind of Object.keys(MOMENTS)) assert.ok(keys.includes(kind), kind)
  for (const lang of LANGS) {
    assert.deepEqual(Object.keys(REPLAY_TEXT[lang]).sort(), keys, lang)
    for (const key of keys)
      assert.deepEqual((REPLAY_TEXT[lang][key].match(/\{\w+\}/g) || []).sort(), (REPLAY_TEXT.en[key].match(/\{\w+\}/g) || []).sort(), lang + ' ' + key)
  }
})
