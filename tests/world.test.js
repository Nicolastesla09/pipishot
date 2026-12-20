import test from 'node:test'
import assert from 'node:assert/strict'
import { cleanName, newPid, validPid } from '../src/world.js'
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

// Tiny in-memory stand-in for the two D1 queries the worker uses.
function fakeDb() {
  const rows = new Map()
  return {
    prepare(sql) {
      let args = []
      const q = {
        bind: (...a) => ((args = a), q),
        first: async () => {
          if (sql.includes('COUNT(*) AS n FROM players WHERE score > 0')) return { n: [...rows.values()].filter((r) => r.score > 0).length }
          if (sql.includes('COUNT(*) AS n FROM players WHERE score > ?')) return { n: [...rows.values()].filter((r) => r.score > args[0]).length }
          return rows.get(args[0]) ?? null
        },
        all: async () => ({ results: [...rows.entries()].map(([pid, r]) => ({ pid, ...r })).sort((a, b) => b.score - a.score).slice(0, 5) }),
        run: async () => {
          const [pid, name, score, streak, at] = args
          const o = rows.get(pid)
          rows.set(pid, { name, score: Math.max(o?.score ?? 0, score), streak, updated_at: at })
        },
      }
      return q
    },
  }
}

test('worker ranks players and never lowers a best score', async () => {
  const env = { DB: fakeDb() }
  const post = (b) => worker.fetch(new Request('https://x/api/score', { method: 'POST', body: JSON.stringify(b) }), env)
  const a = newPid(), b = newPid()
  assert.equal((await post({ pid: a, name: 'Alpha', score: 500, streak: 3 })).status, 200)
  const res = await (await post({ pid: b, name: 'Bravo', score: 900, streak: 5 })).json()
  assert.equal(res.rank, 1)
  assert.equal(res.total, 2)
  const back = await (await worker.fetch(new Request('https://x/api/rank?pid=' + a), env)).json()
  assert.equal(back.rank, 2)
  assert.equal(back.top[0].name, 'Bravo')
  assert.equal(back.top.find((r) => r.me).name, 'Alpha')
  assert.equal((await post({ pid: a, name: 'Alpha2', score: 10, streak: 0 })).status, 200)
  assert.equal((await (await worker.fetch(new Request('https://x/api/rank?pid=' + a), env)).json()).rank, 2)
  assert.equal((await post({ pid: 'nope', name: 'Zed', score: 1, streak: 0 })).status, 400)
  assert.equal((await worker.fetch(new Request('https://x/other'), env)).status, 404)
})
