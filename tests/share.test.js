import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { TITLES, titleIndex, topPercent, nextTitle, standing } from '../src/titles.js'
import { TITLE_NAMES, st, titleName } from '../src/share-i18n.js'
import { gameLink, shareTargets, shareText } from '../src/share.js'
import { publishDialog } from '../src/dialogs.js'
import { submitScore, fetchRank, SUBMIT_TIMEOUT } from '../src/world.js'
import worker from '../worker/index.js'

const name = (place, lang = 'en') => titleName(titleIndex(place), lang)

test('the ladder is long, strictly harder upwards and named in every language', () => {
  assert.ok(TITLES.length >= 25 && TITLES.length <= 30, String(TITLES.length))
  for (const names of Object.values(TITLE_NAMES)) {
    assert.equal(names.length, TITLES.length)
    assert.equal(new Set(names).size, names.length)
  }
  const banded = TITLES.filter((tier) => !tier.rank)
  for (let i = 1; i < banded.length; i++) {
    assert.ok(banded[i].top < banded[i - 1].top)
    assert.ok(banded[i].score > banded[i - 1].score)
  }
  assert.equal(titleName(0, 'xx'), 'Rookie Sprinkler', 'unknown languages fall back to English')
  assert.equal(st('fr', 'save'), 'Save to ranking')
})

test('percentile to title: podium, exact boundaries and a lone player', () => {
  assert.equal(name({ rank: 1, total: 10000 }), 'The One Who Never Misses')
  assert.equal(name({ rank: 1, total: 1 }), 'The One Who Never Misses')
  assert.equal(name({ rank: 2, total: 10000 }), 'Heir to the Golden Throne')
  assert.equal(name({ rank: 3, total: 10000 }), 'Guardian of the Third Throne')
  assert.equal(name({ rank: 4, total: 10000 }), 'Porcelain Demigod') // 0.04%
  assert.equal(name({ rank: 10, total: 10000 }), 'Porcelain Demigod') // exactly 0.1%
  assert.equal(name({ rank: 11, total: 10000 }), 'Legend of the Bowl')
  assert.equal(name({ rank: 100, total: 10000 }), 'Throne Lord') // exactly 1%
  assert.equal(name({ rank: 101, total: 10000 }), 'Prince of Porcelain')
  assert.equal(name({ rank: 500, total: 10000 }), 'Golden Stream')
  assert.equal(name({ rank: 3500, total: 10000 }), 'Porcelain Knight')
  assert.equal(name({ rank: 10000, total: 10000 }), 'Rookie Sprinkler')
  assert.equal(name({ rank: 9500, total: 10000 }), 'Puddle Apprentice')
  // A projected rank can be one past the known total.
  assert.equal(name({ rank: 11, total: 10 }), 'Rookie Sprinkler')
  assert.equal(name({ rank: 1, total: 10, score: 999999 }, 'zh'), '百发百中之神')
})

test('without a rank the score band decides, and never grants a podium title', () => {
  assert.equal(name({ score: 0 }), 'Rookie Sprinkler')
  assert.equal(name({ score: 99 }), 'Rookie Sprinkler')
  assert.equal(name({ score: 100 }), 'Puddle Apprentice')
  assert.equal(name({ score: 4761 }), 'Arc Artisan')
  assert.equal(name({ rank: 0, total: 50, score: 22000 }), 'Throne Lord')
  assert.equal(name({ score: 5_000_000 }), 'Porcelain Demigod')
})

test('top percent rounds up and the next title is one that can be reached', () => {
  assert.equal(topPercent(2, 6), 34)
  assert.equal(topPercent(1, 100000), 0.1)
  assert.equal(topPercent(33, 1000), 3.3)
  assert.equal(topPercent(0, 10), null)
  assert.deepEqual(nextTitle(1, 100), null)
  assert.deepEqual(nextTitle(2, 6), { rank: 1, index: TITLES.length - 1 })
  for (const total of [1, 2, 7, 40, 1000, 100000]) {
    for (let rank = 1; rank <= Math.min(total, 300); rank++) {
      const step = nextTitle(rank, total)
      if (rank === 1) continue
      assert.ok(step && step.rank < rank && step.index > titleIndex({ rank, total }), rank + '/' + total)
      assert.equal(titleIndex({ rank: step.rank, total }), step.index)
    }
  }
})

test('standing: projected, posted, server cutoff, top-list cutoff and offline', () => {
  const top = [900, 800, 700].map((score, i) => ({ score, rank: i + 1 }))
  const fresh = standing({ rank: 0, total: 5, myScore: 0, projectedRank: 3, top }, 750)
  assert.deepEqual([fresh.rank, fresh.total], [3, 6], 'an unposted score adds one player')
  assert.equal(fresh.next.points, 50) // to reach #2 (800)
  const posted = standing({ rank: 40, total: 100, myScore: 500, top, next: { score: 500, index: 13, points: 312 } }, 500)
  assert.deepEqual(posted.next, { index: 13, points: 312 })
  const offline = standing(null, 4761)
  assert.equal(offline.rank, 0)
  assert.equal(offline.percent, null)
  assert.deepEqual(offline.next, { index: offline.index + 1, points: 5200 - 4761 })
  assert.equal(standing({ error: 503 }, 10).rank, 0)
})

test('share links encode score, rank, title and game URL', () => {
  const url = gameLink({ origin: 'https://pew.example', href: 'https://pew.example/?x=1' })
  assert.equal(url, 'https://pew.example/')
  assert.equal(gameLink({ origin: 'null', href: 'file:///a/index.html?x#y' }), 'file:///a/index.html')
  const info = { score: 4761, rank: 2, index: TITLES.length - 2 }
  const text = shareText(info, 'en')
  for (const part of ['4,761', '#2', 'Heir to the Golden Throne']) assert.ok(text.includes(part), part)
  assert.doesNotMatch(shareText({ ...info, rank: 0 }, 'en'), /#|rank/)
  assert.match(shareText(info, 'zh'), /黄金王座继承人/)
  const targets = Object.fromEntries(shareTargets(text + ' & #?', url).map((t) => [t.id, new URL(t.href)]))
  assert.deepEqual(Object.keys(targets), ['x', 'facebook', 'threads', 'reddit', 'telegram'])
  const expect = {
    x: ['x.com', '/intent/post', { text: text + ' & #?', url }],
    facebook: ['www.facebook.com', '/sharer/sharer.php', { u: url, quote: text + ' & #?' }],
    threads: ['www.threads.net', '/intent/post', { text: text + ' & #? ' + url }],
    reddit: ['www.reddit.com', '/submit', { url, title: text + ' & #?' }],
    telegram: ['t.me', '/share/url', { url, text: text + ' & #?' }],
  }
  for (const [id, [host, path, params]] of Object.entries(expect)) {
    const got = targets[id]
    assert.equal(got.host, host)
    assert.equal(got.pathname, path)
    assert.deepEqual(Object.fromEntries(got.searchParams), params, id)
    assert.equal(got.hash, '', 'the # in the text is encoded')
  }
})

test('publish dialog separates saving from sharing in every state', () => {
  const proposal = { score: 4761, name: '<Nico>', standing: standing(null, 4761) }
  const view = { link: 'https://pew.example/', canShare: true }
  const idle = publishDialog(proposal, false, 'en', view)
  assert.match(idle, /data-action="confirm-score">Save to ranking/)
  for (const action of ['share-instagram', 'share-copy', 'share-more', 'cancel-score']) assert.ok(idle.includes(action))
  assert.equal(idle.match(/target="_blank" rel="noopener noreferrer"/g).length, 5)
  assert.doesNotMatch(idle, /<Nico>/)
  assert.doesNotMatch(publishDialog(proposal, false, 'en', {}), /share-more/)
  const busy = publishDialog(proposal, true, 'en', view)
  assert.match(busy, /class="stepped big" data-action="confirm-score" disabled aria-busy="true"/)
  assert.match(busy, /share-copy/, 'sharing stays available while saving')
  assert.match(publishDialog({ ...proposal, error: 'timeout' }, false, 'en', view), /role="alert">No answer[\s\S]*>Retry</)
  const saved = publishDialog({ ...proposal, saved: true }, false, 'en', view)
  assert.match(saved, /view-ranking/)
  assert.doesNotMatch(saved, /confirm-score/)
})

test('posting settles after 8 s even when fetch never resolves and ignores abort', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const realFetch = globalThis.fetch
  let signal
  globalThis.fetch = (_url, init) => ((signal = init.signal), new Promise(() => {}))
  t.after(() => (globalThis.fetch = realFetch))
  assert.equal(SUBMIT_TIMEOUT, 8000)
  let result
  submitScore({ pid: 'a'.repeat(32), name: 'Nico', score: 10, streak: 1 }).then((r) => (result = r))
  t.mock.timers.tick(7999)
  await new Promise(setImmediate)
  assert.equal(result, undefined)
  t.mock.timers.tick(1)
  await new Promise(setImmediate)
  assert.deepEqual(result, { error: 'timeout' })
  assert.equal(signal.aborted, true)
})

test('posting settles when the response body stalls', async (t) => {
  const realFetch = globalThis.fetch
  globalThis.fetch = async () => ({ ok: true, json: () => new Promise(() => {}) })
  t.after(() => (globalThis.fetch = realFetch))
  assert.deepEqual(await submitScore({ pid: 'a'.repeat(32), name: 'Nico', score: 10, streak: 1 }, undefined, 20), { error: 'timeout' })
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const rank = fetchRank('a'.repeat(32))
  t.mock.timers.tick(6000)
  assert.deepEqual(await rank, { error: 'timeout' })
})

test('worker returns the points needed for the next title (real SQL)', async () => {
  const db = new DatabaseSync(':memory:')
  db.exec(readFileSync(new URL('../worker/schema.sql', import.meta.url), 'utf8'))
  const insert = db.prepare('INSERT INTO players VALUES (?, ?, ?, 0, 0)')
  const pid = (i) => String(i).padStart(32, '0')
  for (let i = 1; i <= 100; i++) insert.run(pid(i), 'P' + i, (101 - i) * 10) // rank i = (101 - i) * 10
  const env = { DB: { prepare(sql) {
    const stmt = db.prepare(sql)
    let args = []
    const q = { bind: (...v) => ((args = v), q), first: () => stmt.get(...args), all: () => ({ results: stmt.all(...args) }) }
    return q
  } } }
  const get = async (query) => (await worker.fetch(new Request('https://local.test/api/rank' + query), env)).json()
  const mine = await get('?pid=' + pid(50)) // #50 of 100 holds 510
  const step = nextTitle(50, 100)
  assert.deepEqual(mine.next, { score: 510, index: step.index, points: (101 - step.rank) * 10 - 510 })
  assert.equal(mine.total, 100)
  const projected = await get('?candidate=515') // unposted: #50 of 101
  assert.equal(projected.next.score, 515)
  assert.equal(projected.next.index, nextTitle(50, 101).index)
  assert.equal(projected.next.points, (101 - nextTitle(50, 101).rank) * 10 - 515)
  assert.equal((await get('')).next, null)
  assert.equal((await get('?pid=' + pid(1))).next, null)
})
