import test from 'node:test'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { onRequest } from '../functions/api/[[path]].js'
import { runnerAppearance } from '../src/runner.js'
import { characterLevel } from '../src/ranking.js'
import assert from 'node:assert/strict'
import { cleanName, newPid, validPid, shouldOfferScore } from '../src/world.js'
import { career } from '../src/ranking.js'
import worker, { parseScore } from '../worker/index.js'

test('names are sanitised and clipped', () => {
  assert.equal(cleanName('  <b>Pi"pi</b>   Duck  '), 'bPipi/b Duck'.slice(0, 16))
  assert.equal(cleanName('x'.repeat(40)).length, 16)
  assert.equal(cleanName(null), '')
})

test('career keeps a valid pid and name, and creates them when missing', () => {
  const fresh = career({})
  assert.ok(validPid(fresh.pid))
  assert.equal(fresh.name, '')
  const pid = newPid()
  const kept = career({ pid, name: 'Nico' })
  assert.equal(kept.pid, pid)
  assert.equal(kept.name, 'Nico')
  assert.ok(validPid(career({ pid: 'bad' }).pid))
})

test('worker validates score payloads', () => {
  const pid = newPid()
  assert.ok(parseScore({ pid, name: 'Nico', score: 100, streak: 2 }))
  assert.equal(parseScore({ pid, name: 'N', score: 100, streak: 2 }), null)
  assert.equal(parseScore({ pid: 'x', name: 'Nico', score: 100, streak: 2 }), null)
  assert.equal(parseScore({ pid, name: 'Nico', score: -1, streak: 2 }), null)
  assert.equal(parseScore({ pid, name: 'Nico', score: 1.5, streak: 2 }), null)
  assert.equal(parseScore({ pid, name: 'Nico', score: 1e9, streak: 2 }), null)
})

test('Pages Function uses real SQL for ties, projection, guest reads and monotonic scores', async () => {
  const db = new DatabaseSync(':memory:')
  db.exec(readFileSync(new URL('../worker/schema.sql', import.meta.url), 'utf8'))
  const env = { DB: { prepare(sql) {
    const stmt = db.prepare(sql)
    let args = []
    const query = {
      bind(...values) { args = values; return query },
      first() { return stmt.get(...args) },
      all() { return { results: stmt.all(...args) } },
      run() { return { meta: stmt.run(...args) } },
    }
    return query
  } } }
  const request = (path, body) => onRequest({
    request: new Request('https://local.test/api/' + path,
      body ? { method: 'POST', body: JSON.stringify(body) } : {}),
    env,
  })
  const ids = [1, 2, 3, 4, 5, 6].map(i => String(i).repeat(32))
  for (const [i, score] of [900, 900, 800, 500, 400, 350].entries()) {
    const res = await request('score', { pid: ids[i], name: 'Test ' + i, score, streak: 3 })
    assert.equal(res.status, 200)
  }
  const guest = await (await request('rank')).json()
  assert.equal(guest.total, 6)
  assert.deepEqual(guest.top.map(row => row.rank), [1, 1, 3, 4, 5, 6])
  assert.ok(guest.top.every(row => !('pid' in row) && !row.me))
  // Add 20 more players (26 total) and confirm the board caps at Global Top 20
  for (let i = 7; i <= 26; i++) {
    const pid = i.toString(16).padStart(32, '0')
    const res = await request('score', { pid, name: 'Player ' + i, score: 100 + i, streak: 1 })
    assert.equal(res.status, 200)
  }
  const full = await (await request('rank')).json()
  assert.equal(full.total, 26)
  assert.equal(full.top.length, 20)
  assert.equal(full.top[0].score, 900)
  const mine = async score => (await request('rank?pid=' + ids[5] + '&candidate=' + score)).json()
  const same = await mine(399)
  assert.equal(same.rank, 6)
  assert.equal(same.myScore, 350)
  assert.equal(same.projectedRank, 6)
  assert.equal(shouldOfferScore(same, 399), false)
  assert.equal(shouldOfferScore(await mine(400), 400), true)
  assert.equal(shouldOfferScore(await mine(350), 350), false)
  assert.equal(shouldOfferScore(await mine(349), 349), false)
  assert.equal(shouldOfferScore(await (await request('rank?candidate=1')).json(), 1), true)
  assert.equal((await mine(1000)).myScore, 350, 'projection is read-only')
  assert.equal((await request('score', { pid: ids[5], name: 'Renamed', score: 1, streak: 0 })).status, 429)
  db.exec('UPDATE players SET updated_at = 0')
  assert.equal((await request('score', { pid: ids[5], name: 'Renamed', score: 1, streak: 0 })).status, 200)
  assert.equal((await mine(0)).myScore, 350)
  assert.equal((await mine(0)).myName, 'Renamed')
  const missing = await worker.fetch(new Request('https://local.test/api/rank'), {})
  assert.equal(missing.status, 503)
  db.close()
})

test('Rookie and Brawler share only the visual appearance and higher tiers retain theirs', () => {
  const rookie = characterLevel(0)
  const brawler = characterLevel(9500)
  assert.equal(rookie.id, 'rookie')
  assert.equal(brawler.id, 'brawler')
  assert.notEqual(rookie.swayScale, brawler.swayScale)
  assert.deepEqual(runnerAppearance(rookie), runnerAppearance(brawler))
  assert.deepEqual(runnerAppearance(rookie), { id: 'brawler', bulk: 1 })
  for (const points of [20000, 45000, 130000]) {
    const tier = characterLevel(points)
    assert.equal(runnerAppearance(tier), tier)
  }
})
