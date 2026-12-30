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
import { trialCard } from '../src/modes.js'
import { playMeta } from '../src/playmeta.js'
import { stageImage, sceneKeys } from '../src/challenge-scenes.js'
import { metDialog } from '../src/dialogs.js'
import { readStageResult, stageResultOf, stageResultQuery, writeStageResult } from '../src/stage-result.js'
import worker from '../worker/index.js'
import { KEEP_MS, PER_HOUR } from '../worker/challenge.js'

test('a stage win over a friend is distinct from clearing the stage', () => {
  const game = new Game(0, false, null, { trial: 's-9-2-fveb79-20261227' })
  game.ended = true
  game.time = 26.3
  game.hits = 98
  const target = { hit: 46 }
  const card = trialCard(game, 'en', { target })
  assert.match(card, /You beat your friend!/)
  assert.match(card, /49% vs 46% .*Goal 56%/)
  assert.match(card, /Einstein/)
  assert.doesNotMatch(card, /Not this time|Puzzle cleared/)
  for (const lang of LANGS) {
    const html = trialCard(game, lang, { target })
    for (const value of ['46%', '49%', '56%']) assert.ok(html.includes(value))
    assert.doesNotMatch(html, /\{(friend|acc|goal)\}/)
  }
  for (const hit of [49, 50, undefined]) assert.match(trialCard(game, 'en', { target: { hit } }), /Not this time/)
  assert.match(trialCard(game, 'en'), /Not this time/)
  const mine = nightOf(game)
  const dare = { mine, theirs: { ...mine, acc: 52, score: 52 } }
  assert.doesNotMatch(trialCard(game, 'en', { target, dare }), /You beat your friend!/)
  dare.theirs = { ...mine, acc: 45, score: 45 }
  assert.match(trialCard(game, 'en', { dare }), /49% vs 45% .*Goal 56%/)
  game.hits = 112
  assert.match(trialCard(game, 'en', { target }), /Puzzle cleared/)
})

test('the card and challenge back share the rendered room including all boss looks', () => {
  const home = 'https://pew.example/'
  const id = 'abcdefghijkl'
  const code = 's-9-2-fveb79-20261227'
  const { level } = trialOf(code)
  assert.equal(level.room, 25)
  assert.equal(stageImage(level), '/challenge-scenes/w4.jpg')
  const query = stageResultQuery(code, { hit: 46 }, level)
  assert.equal(query, '?play=' + code + '&hit=46&scene=w4')
  assert.equal(playMeta(new URLSearchParams(query.replace('w4', 'w2')), home).url, home + query)
  const url = new URL(dareLink(home, { id }, code, { acc: 49 }))
  assert.deepEqual(dareRef(url), { id })
  const meta = playMeta(url.searchParams, url.origin)
  assert.equal(meta.url, url.href)
  assert.equal(meta.image, url.origin + stageImage(level))
  for (const key of sceneKeys) {
    const img = readFileSync(new URL('../art/challenge-scenes/' + key + '.jpg', import.meta.url))
    assert.equal(img.readUInt16BE(0), 0xffd8)
    if (key.startsWith('w')) {
      const scene = { ...level, boss: { ...level.boss, look: Number(key.slice(1)) } }
      assert.equal(stageImage(scene), '/challenge-scenes/' + key + '.jpg')
    }
  }
})

test('a shared campaign stage carries its own result and opens with the performance to beat', () => {
  const code = 's-7-0-1k7mav'
  const game = { ended: true, rating: 2, accuracy: 83, score: { points: 1383, runScore: 28401 } }
  const query = stageResultQuery(code, stageResultOf(game))
  assert.equal(query, '?play=s-7-0-1k7mav&pts=1383&hit=83')
  const result = readStageResult(new URLSearchParams(query), code)
  const view = { state: 'stage', name: 'Stage 1 · Storm Cargo Port', goal: 'Land 72% in the bowl.' }
  const invite = metDialog('en', { ...view, result })
  assert.match(invite, /class="stage-target">Their run<strong>1,383 pts · 83%/)
  assert.match(invite, /data-action="dare-accept"/)
  assert.doesNotMatch(invite, /28,401/)
  assert.doesNotMatch(metDialog('en', view), /stage-target/)

  assert.equal(stageResultQuery(code, stageResultOf({ ...game, ended: false })), '?play=' + code)
  assert.equal(stageResultQuery(code, stageResultOf({ ...game, rating: 0, accuracy: 0 })), '?play=' + code + '&hit=0')
  assert.equal(stageResultOf({ ...game, trial: {} }), null)
})

test('stage result parameters use bounded canonical decimals and only follow their own link', () => {
  const code = 's-7-0-1k7mav'
  const resultOf = (query) => readStageResult(new URLSearchParams('play=' + code + '&' + query))
  for (const invalid of ['101', '-1', '083', '83.0', '8e1', '%2083', '%3Cimg%3E', '83%0A', '83&hit=83']) {
    assert.equal(resultOf('pts=1383&hit=' + invalid), null)
  }
  for (const invalid of ['1000000', '-1', '01383', '1383.0', '1e3', '%2B1383', '%3Cimg%3E', '1383&pts=1383']) {
    assert.deepEqual(resultOf('hit=83&pts=' + invalid), { hit: 83 })
  }
  const params = new URLSearchParams('play=' + code + '&hit=83&pts=1383')
  assert.equal(writeStageResult(params, readStageResult(params, code)).toString(), 'play=' + code + '&pts=1383&hit=83')
  assert.equal(writeStageResult(params, readStageResult(params, 't-bidet')).toString(), 'play=' + code)
  assert.equal(readStageResult(new URLSearchParams('play=s-7-bad-bad-not-a-stage&pts=1383&hit=83')), null)
})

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

test('campaign and endless stage challenge codes round-trip, reproduce stage types, and support ghost dares', async () => {
  const { stageCode, parseStageCode, isStageCode } = await import('../src/trial.js')
  const { STAFF_ORDER, levelAt, CLUB_ORDER, SPECIAL_ORDER, TOTAL_LEVELS } = await import('../src/levels.js')
  const { bowlScale } = await import('../src/physics.js')
  const { results, pauseMenu, metDialog } = await import('../src/dialogs.js')
  const { trialName, trialShort } = await import('../src/modes.js')
  const { TRIAL_TEXT } = await import('../src/trial-i18n.js')
  const { career } = await import('../src/ranking.js')

  // Round-trip & validation
  const plain = stageCode({ orderVersion: CLUB_ORDER, index: 5, seed: 145 })
  assert.ok(isStageCode(plain))
  assert.deepEqual(parseStageCode(plain), { orderVersion: CLUB_ORDER, index: 5, seed: 145, day: undefined })
  const special = stageCode({ orderVersion: SPECIAL_ORDER, index: 9, seed: 145 })
  assert.deepEqual(parseStageCode(special), { orderVersion: SPECIAL_ORDER, index: 9, seed: 145, day: undefined })
  const dated = stageCode({ orderVersion: CLUB_ORDER, index: 7, seed: 145, day: '2026-01-01', reality: true })
  assert.deepEqual(parseStageCode(dated), { orderVersion: CLUB_ORDER, index: 7, seed: 145, day: '2026-01-01' })
  // Non-reality omits day
  assert.equal(stageCode({ orderVersion: CLUB_ORDER, index: 7, seed: 145, day: '2026-01-01', reality: false }), stageCode({ orderVersion: CLUB_ORDER, index: 7, seed: 145 }))
  // Rejects bad, non-canonical, or out-of-range codes
  for (const bad of ['', 's-0-0-1', 's-13-0-1', 's-99-0-1', 's-7-00-1', 's-7-0-1-20260230', 's-7-0--1', 's-7-zzzz-1', 't-bell'])
    assert.equal(parseStageCode(bad), null, 'bad ' + bad)
  assert.equal(stageCode({ orderVersion: STAFF_ORDER + 1, index: 0, seed: 1 }), '')
  assert.equal(stageCode({ orderVersion: CLUB_ORDER, index: -1, seed: 1 }), '')
  assert.equal(stageCode({ orderVersion: CLUB_ORDER, index: 0, seed: 0x80000000 }), '')

  // Find representative campaign/endless stages: arcade, club, office, boss/urinal, tightrope, horror, reality
  const found = {}
  for (let i = 0; i < TOTAL_LEVELS + 30; i++) {
    const l = levelAt(i, 145, 'en', CLUB_ORDER, '2026-01-01')
    if (!found.arcade && !l.boss && !l.club && !l.gossip && !l.rope && !l.reality && l.mood !== 'horror') found.arcade = { i, l }
    if (!found.club && l.club) found.club = { i, l }
    if (!found.office && l.gossip) found.office = { i, l }
    if (!found.boss && l.boss && l.urinal) found.boss = { i, l }
    if (!found.horror && !l.boss && l.fright === 'horror') found.horror = { i, l }
    if (!found.reality && l.reality && !l.boss) found.reality = { i, l }
  }
  for (let i = 0; i < TOTAL_LEVELS; i++) {
    const l = levelAt(i, 23, 'en', CLUB_ORDER, '2026-01-01')
    if (!found.rope && l.rope) found.rope = { i, l, seed: 23 }
  }
  for (const kind of ['arcade', 'club', 'office', 'boss', 'horror', 'reality', 'rope']) {
    const { i, l, seed = 145 } = found[kind]
    const code = stageCode({ orderVersion: CLUB_ORDER, index: i, seed, day: '2026-01-01', reality: l.reality })
    const spec = trialOf(code)
    assert.ok(spec, kind)
    assert.equal(spec.level.room, l.room, kind + ' room')
    assert.equal(spec.level.fixed, true, kind + ' fixed')
    assert.equal(spec.level.scale, bowlScale(1, spec.level), kind + ' scale')
    assert.ok(spec.level.timeLimit > 0, kind + ' timeLimit')
    assert.deepEqual(spec.level.goals, l.goals, kind + ' full goals')
    assert.equal(spec.level.minBurst, 10, kind + ' minBurst')
    if (kind === 'club') assert.ok(spec.level.club, 'club kept')
    if (kind === 'office') assert.ok(spec.level.gossip, 'gossip kept')
    if (kind === 'boss') assert.ok(spec.level.boss && spec.level.urinal, 'boss kept')
    if (kind === 'horror') assert.equal(spec.level.fright, 'horror', 'horror fright kept')
    if (kind === 'reality') assert.ok(spec.level.reality, 'reality kept')
    if (kind === 'rope') assert.ok(spec.level.rope, 'rope kept')
    const g = new Game(0, false, null, { trial: code, lang: 'en' })
    assert.equal(g.code, code)
    assert.equal(g.level.room, l.room)
  }
  const { inMensRoom } = await import('../src/rig.js')
  const { haunts } = await import('../src/haunt.js')
  const { encode, DEFAULT } = await import('../src/custom.js')
  // v3 trials enforce main-game MIN_BURST = 10, anti-probe shifts, men's-room build, horror haunts, and club/office traits
  assert.equal(inMensRoom(trialOf('t-boss').level), true)
  assert.equal(inMensRoom(trialOf('t-boss', 2).level), false)
  assert.equal(haunts(trialOf(stageCode({ orderVersion: CLUB_ORDER, index: found.horror.i, seed: 145 })).level), true)
  const customClub = trialOf(encode({ ...DEFAULT, room: 79, obstacle: 0, twist: 0 })).level
  assert.ok(customClub.club && customClub.drunk > 0 && customClub.fixture === 'hoodurinal')
  const customOffice = trialOf(encode({ ...DEFAULT, room: 69, obstacle: 0, twist: 0 })).level
  assert.ok(customOffice.gossip)
  const probe = (trialVersion) => {
    const g = new Game(0, false, null, { trial: 't-bell', trialVersion, lang: 'en' })
    for (let b = 0; b < 6; b++) {
      g.tap(true); g.step(); g.tap(false)
      for (let k = 0; k < 25; k++) g.step()
    }
    return { minBurst: g.level.minBurst, shifts: g.shifts }
  }
  assert.deepEqual(probe(2), { minBurst: 4, shifts: 0 })
  assert.deepEqual(probe(TRIAL.version), { minBurst: 10, shifts: 2 })
  assert.equal(new Game(0, false, null, { silent: true, silentVersion: 2 }).level.minBurst, 4)
  assert.equal(new Game(0, false, null, { silent: true }).level.minBurst, 10)
  // Legacy v2 3 AM dare stays replayable
  assert.ok((await fetchDare({ sealed: await sealDare({ mode: '3am', v: 2, log: '0a45,29;10t1' }) })).dare)

  // Full ghost dare round-trip on an s-... stage (worker SQL DB + sealed offline link + aspect independence)
  const sampleCode = stageCode({ orderVersion: CLUB_ORDER, index: found.arcade.i, seed: 145 })
  const runTurn = (aspect) => {
    const g = new Game(0, false, null, { trial: sampleCode, lang: 'en' })
    g.aspect = aspect
    for (let k = 0; k < 2000 && !g.ended; k++) {
      if (k === 10) { g.angle = 52; g.power = 66 }
      if (k === 20) g.tap(true)
      g.step()
    }
    return g
  }
  const upright = runTurn(1.9)
  const wide = runTurn(0.8)
  assert.deepEqual(nightOf(upright), nightOf(wide))
  const dare = dareOf(upright)
  assert.equal(dare.mode, sampleCode)
  assert.deepEqual(readDare(dare), dare)
  const sealed = await sealDare(dare)
  assert.deepEqual((await fetchDare({ sealed })).night, nightOf(upright))
  const { db, fetcher } = server()
  const posted = await publishDare(dare, fetcher)
  assert.ok(validId(posted.id))
  const fetched = await fetchDare({ id: posted.id }, fetcher)
  assert.deepEqual(fetched.night, nightOf(upright))
  assert.equal(compareNights(nightOf(wide), fetched.night), 0)
  db.close()

  // Result card, Pause menu, metDialog, and 6-language copy
  const d = career({ bestScore: 1000 })
  const camp = new Game(found.club.i, false, null, { seed: 145, orderVersion: CLUB_ORDER, day: '2026-01-01', lang: 'en' })
  assert.equal(camp.orderVersion, CLUB_ORDER)
  assert.equal(camp.day, '2026-01-01')
  assert.match(pauseMenu(camp, true, 'en', d), /data-action="challenge"/)
  camp.ended = true
  camp.score = { points: 500, time: 10, runScore: 500, streak: 1, bottles: 3, supports: 3 }
  camp.hits = 120
  assert.match(results(camp, d, 'en'), /data-action="challenge"/)
  assert.match(results(camp, d, 'en'), /Challenge/)
  const metHtml = metDialog('en', { state: 'stage', name: trialName(sampleCode, 'en'), goal: '58% in the bowl within 30 seconds.' })
  assert.match(metHtml, /data-action="dare-accept"/)
  assert.match(metHtml, /data-action="leave-silent"/)
  assert.match(metHtml, /Stage \d+/)
  for (const lang of LANGS) {
    assert.ok(trialName(sampleCode, lang).length > 3, lang + ' trialName')
    assert.ok(trialShort(sampleCode, lang).length > 1, lang + ' trialShort')
    for (const k of ['stageDareWin', 'stageDarePlay', 'stageDareAsk']) assert.ok(TRIAL_TEXT[lang][k], lang + ' ' + k)
  }
})

test('v9 links require a canonical source card only for endless specials', async () => {
  const { parseStageCode, stageCode } = await import('../src/trial.js')
  const opts = { orderVersion: 9, index: 60, seed: 145 }
  for (let card = 0; card <= 10; card++) {
    const code = 's-9-1o-41-r' + card.toString(36)
    assert.equal(stageCode({ ...opts, card }), code)
    assert.deepEqual(parseStageCode(code), { ...opts, day: undefined, card })
  }
  assert.equal(stageCode(opts), '')
  assert.equal(stageCode({ ...opts, card: 11 }), '')
  assert.equal(stageCode({ ...opts, index: 59, card: 10 }), 's-9-1n-41')
  assert.equal(stageCode({ ...opts, index: 61, day: '2026-12-27', reality: true }), 's-9-1p-41-20261227')
  assert.equal(parseStageCode('s-9-1p-41-20261227').day, '2026-12-27')
  assert.equal(parseStageCode('s-8-1o-41').orderVersion, 8)
  for (const mode of ['s-9-1o-41', 's-9-1o-41-rb', 's-9-1o-41-rA', 's-9-1o-41-r00', 's-9-1o-41-r0-r1', 's-9-1o-41-20261227-r0', 's-9-1p-41-r0', 's-9-1n-41-r0', 's-8-1o-41-r0']) {
    const raw = { mode, v: TRIAL.version, log: '0t1' }
    assert.equal(parseStageCode(mode), null, mode)
    assert.equal(readDare(raw), null, mode)
    assert.equal(await sealDare(raw), '', mode)
  }
})

test('a v9 endless special preserves its source card, layout and luck in replays and ghost dares', async () => {
  const { stageCode } = await import('../src/trial.js')
  const { Player } = await import('../src/replay.js')
  const { trialName, trialShort } = await import('../src/modes.js')
  const opts = { orderVersion: 9, seed: 145, card: 10, lang: 'en' }
  const live = new Game(60, false, null, opts)
  const code = stageCode(live)
  assert.equal(code, 's-9-1o-41-ra')
  assert.equal(live.tape.setup.card, 10)
  const replay = new Player(live.tape).game
  assert.equal(stageCode(replay), code)
  assert.deepEqual(replay.level, live.level)
  const shared = new Game(0, false, null, { trial: code, lang: 'en' })
  for (const key of ['specialRule', 'specialLuck', 'goals', 'view', 'x', 'scale', 'timeLimit', 'minBurst'])
    assert.deepEqual(shared.level[key], live.level[key], key)
  assert.notEqual(shared.level.specialRule, new Game(60, false, null, { ...opts, card: 0 }).level.specialRule)
  assert.equal(shared.luck, live.luck)
  assert.equal(trialName(code, 'en'), 'Stage 61 · ' + live.level.name)
  assert.equal(trialShort(code, 'en'), live.level.name)
  shared.tap(true)
  for (let i = 0; i < 5000 && !shared.ended; i++) shared.step()
  assert.ok(shared.ended)
  const dare = dareOf(shared)
  const sealed = await sealDare(dare)
  assert.deepEqual(await openDare(sealed), dare)
  assert.deepEqual((await fetchDare({ sealed })).night, nightOf(shared))
  const ghost = rivalOf(dare, 'en').game
  assert.deepEqual(ghost.level.view, live.level.view)
  assert.equal(ghost.level.specialRule, live.level.specialRule)
  assert.equal(ghost.luck, live.luck)
})


test('campaign links preserve initial supplies, physique and clock, including after a drink', async () => {
  const { campaignCode, parseStageCode } = await import('../src/stage-codes.js')
  const game = new Game(0, false, null, { orderVersion:11, seed:42, points:20500, supports:4, bottleTypes:['xl','classic','zen'] })
  game.bottleTypes.shift()
  game.supports--
  const code = campaignCode(game)
  assert.match(code, /-p34xcz-/)
  assert.equal(parseStageCode('s-11-0-p10').seed, parseInt('p10', 36))
  assert.equal(parseStageCode('s-11-0-p10-20261227').day, '2026-12-27')
  const reply = new Game(0, false, null, { trial:code })
  assert.deepEqual(reply.bottleTypes, ['xl','classic','zen'])
  assert.equal(reply.evolution.level, 3)
  assert.equal(reply.luck, game.luck)
  assert.equal(reply.toilet, game.toilet)
  assert.equal(reply.supports, 4)
  assert.equal(reply.level.timeLimit, game.level.timeLimit)
  assert.equal(trialOf('s-11-0-16').level.timeLimit, 30)
  for (const suffix of ['-p70-q00', '-p16-q00', '-p22cccccc-q00', '-p12u-q00', '-p10-q0zzzzzzz', '-p11-q000']) assert.equal(parseStageCode('s-11-0-16' + suffix), null)
  const empty = new Game(0, false, null, { seed:42, orderVersion:11, bottleTypes:[], supports:0 })
  const zero = trialOf(campaignCode(empty))
  assert.deepEqual([zero.bottles,zero.supports], [[],0])
})

test('a percentage challenge keeps both players and the goal visible, and offers a return dare', () => {
  const game = new Game(0, false, null, {trial:'s-11-0-6qp7sj'})
  game.ended = true
  game.hits = 140
  game.clearedAt = 4
  game.clearedSpent = 166
  for (const lang of LANGS) {
    const html = trialCard(game, lang, { target:{ hit:12 } })
    for (const value of ['70%', '12%', '58%']) assert.ok(html.includes(value))
    assert.ok(html.indexOf('data-action="challenge"') < html.indexOf('data-action="retry"'))
    assert.equal(html.match(/data-action="challenge"/g).length, 1)
  }
  assert.match(trialCard(game,'en',{target:{hit:70}}), /Dead even/)
  assert.match(trialCard(game,'en',{target:{hit:71}}), /They still have it/)
})

test('campaign rematches preserve the actual setup across all 64 positions', async () => {
  const { campaignCode } = await import('../src/stage-codes.js')
  const { levelAt } = await import('../src/levels.js')
  const { toiletForRoom } = await import('../src/toilets.js')
  const day = '2026-12-27', orderVersion = 11
  for (const seed of [1,42,78,317]) for (let index=0; index<64; index++) {
    const level = levelAt(index, seed, 'en', orderVersion, day)
    const seat = level.toiletId || toiletForRoom(level.room, null, () => 0.71)
    const host = new Game(index, false, seat, { day, orderVersion, seed, luck: 400 + index, bottleTypes:['classic','zen'], supports:4, points:20003 })
    const code = campaignCode(host)
    const guest = new Game(0, false, null, { trial:code })
    for (const key of ['room','goals','timeLimit','wind','weather','x','urinal','guide','minBurst','scale'])
      assert.deepEqual(guest.level[key], host.level[key], code + ' ' + key)
    for (const key of ['luck','toilet','supports','bottleTypes','power','angle','evolution'])
      assert.deepEqual(guest[key], host[key], code + ' ' + key)
  }
})

test('only actual pest rounds get a roach preview, including cached Turbine Hall links', async () => {
  const home = 'https://pew.example'
  const { CLUB_PEST_ROOMS, pestState, pestPreviewTime } = await import('../src/pests.js')
  const code = 's-11-3-ixlc1b'
  const { level } = trialOf(code)
  assert.equal(level.fixture, 'eggurinal')
  assert.ok(pestState(level.pest, pestPreviewTime(level.pest)).active)
  const query = stageResultQuery(code, { hit: 1 }, level)
  assert.equal(query, '?play=s-11-3-ixlc1b&hit=1&scene=p38')
  const meta = playMeta(new URLSearchParams(query.replace('p38', 'p9')), home)
  assert.equal(meta.url, home + '/' + query)
  assert.equal(meta.image, home + '/challenge-scenes/p38.jpg')
  for (const room of Object.keys(CLUB_PEST_ROOMS).map(Number)) {
    assert.equal(stageImage({room}), '/challenge-scenes/' + room + '.jpg')
    assert.equal(stageImage({room, pest: level.pest}), '/challenge-scenes/p' + room + '.jpg')
    assert.ok(sceneKeys.includes('p' + room))
  }
})
