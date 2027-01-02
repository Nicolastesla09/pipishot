import test from 'node:test'
import { build } from 'esbuild'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { TITLES, titleIndex, topPercent, nextTitle, standing } from '../src/titles.js'
import { TITLE_NAMES, st, titleName } from '../src/share-i18n.js'
import { inflateSync } from 'node:zlib'
import { gameLink, scoreLink, shareTargets, shareText } from '../src/share.js'
import { readScoreLink, scoreResponse, MAX_SHARE_SCORE, CARD_SIZE, PREVIEW_CARD_PATH } from '../src/scorelink.js'
import { shareCardPng, crc32, CARD_LINES } from '../src/share-card.js'
import { LANGS, HTML_LANG, formatNumber } from '../src/i18n.js'
import { onRequest as sharePageRoute } from '../functions/s.js'
import { onRequest as imageRoute } from '../functions/score-card.js'
import { publishDialog } from '../src/dialogs.js'
import { submitScore, fetchRank, SUBMIT_TIMEOUT } from '../src/world.js'
import worker, { MAX_SCORE } from '../worker/index.js'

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
    facebook: ['www.facebook.com', '/sharer/sharer.php', { u: url }], // no quote: Facebook ignores it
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

test('score links carry only bounded numbers and a language', () => {
  const top = TITLES.length - 1
  const link = scoreLink({ score: 4761, rank: 2, index: top - 1, name: 'Nico', pid: 'a'.repeat(32) }, 'zh', 'https://pew.example/')
  const url = new URL(link)
  assert.equal(url.origin + url.pathname, 'https://pew.example/s')
  assert.deepEqual(Object.fromEntries(url.searchParams), { p: '4761', r: '2', t: String(top - 1), l: 'zh' })
  assert.doesNotMatch(link, /Nico|aaaa/)
  // No rank: no r, and a podium title falls back to the score band.
  const plain = new URL(scoreLink({ score: 4761, rank: 0, index: top }, 'xx', 'https://pew.example'))
  assert.deepEqual(Object.fromEntries(plain.searchParams), { p: '4761', t: String(titleIndex({ score: 4761 })), l: 'en' })
  const wild = new URL(scoreLink({ score: 1e12, rank: -5, index: 999 }, 'es', 'https://pew.example/'))
  assert.equal(wild.searchParams.get('p'), String(MAX_SHARE_SCORE))
  assert.equal(wild.searchParams.get('r'), null)
  assert.equal(MAX_SHARE_SCORE, MAX_SCORE, 'same cap as the leaderboard')
  const offline = new URL(scoreLink({ score: 5 }, 'en', 'file:///a/index.html'))
  assert.equal(offline.origin + offline.pathname, 'https://pipishot.pages.dev/s')
  assert.equal(offline.searchParams.get('p'), '5')
})

test('reading a score link distrusts every value', () => {
  const read = (q) => readScoreLink(new URLSearchParams(q))
  assert.deepEqual(read('p=4761&r=2&t=28&l=zh'), { lang: 'zh', info: { score: 4761, rank: 2, index: 28 } })
  assert.deepEqual(read('l=es'), { lang: 'es', info: null })
  assert.equal(read('p=1&l=pt').lang, 'en', 'Portuguese is not shipped')
  assert.equal(read('p=1&l=id').lang, 'en', 'Indonesian is not shipped')
  assert.equal(read('p=1&l=ja').lang, 'en', 'Japanese is not shipped')
  for (const p of ['abc', '-1', '1.5', '5000001', '1e3', '99999999999']) assert.equal(read('p=' + p).info, null, p)
  assert.equal(read('p=10&r=-3').info.rank, 0)
  assert.equal(read('p=10&r=x').info.rank, 0)
  assert.equal(read('p=4761&t=29').info.index, titleIndex({ score: 4761 }), 'a podium title needs its rank')
  assert.equal(read('p=4761&r=2&t=29').info.index, titleIndex({ score: 4761 }), 'and the right one')
  assert.equal(read('p=4761&r=1&t=29').info.index, 29)
  assert.equal(read('p=4761&t=99').info.index, titleIndex({ score: 4761 }))
  assert.equal(read('p=1&l=vi').lang, 'en', 'Vietnamese is not shipped')
  assert.equal(read('p=1&l=<b>').lang, 'en')
})

const page = async (query, init) => {
  const res = await sharePageRoute({ request: new Request('https://pew.example/s' + query, init), env: {} })
  return { res, html: await res.text() }
}
const tag = (html, key) => html.match(new RegExp('<meta (?:property|name)="' + key + '" content="([^"]*)"'))?.[1]

test('the score page has server-rendered preview tags, a public PNG and a way to the game', async () => {
  const { res, html } = await page('?p=4761&r=2&t=28&l=en&name=Nico&pid=' + 'a'.repeat(32) + '&key=secret')
  assert.equal(res.status, 200)
  assert.match(res.headers.get('content-type'), /^text\/html/)
  assert.match(res.headers.get('cache-control'), /public/)
  assert.equal(tag(html, 'og:title'), '4,761 PTS · World rank #2 · PipiShot')
  assert.match(html, /<title>4,761 PTS · World rank #2 · PipiShot<\/title>/)
  assert.match(tag(html, 'og:description'), /4,761 pts.*#2.*Heir to the Golden Throne/)
  assert.equal(tag(html, 'og:image'), 'https://pew.example/score-card?p=4761&amp;r=2')
  assert.equal(tag(html, 'og:image:type'), 'image/png')
  assert.equal(tag(html, 'og:image:width'), String(CARD_SIZE.width))
  assert.equal(tag(html, 'twitter:card'), 'summary_large_image')
  // The shared link is rebuilt from clean values: extra query parameters are never echoed.
  assert.equal(tag(html, 'og:url'), 'https://pew.example/s?p=4761&amp;r=2&amp;t=28&amp;l=en')
  assert.doesNotMatch(html, /Nico|aaaa|secret|quote/)
  assert.match(html, /location\.replace\("https:\/\/pew\.example\/"\)/)
  assert.match(html, /<a href="https:\/\/pew\.example\/">Can you out-aim me\?/, 'a plain link without scripts')
  assert.match(html, /name="robots" content="noindex"/)
})

test('the score page works in every language and without a score', async () => {
  for (const lang of LANGS) {
    const { html } = await page('?p=4761&r=12&t=20&l=' + lang)
    assert.ok(html.includes('<html lang="' + HTML_LANG[lang] + '">'), lang)
    assert.ok(tag(html, 'og:title').startsWith(formatNumber(4761, lang) + ' PTS'), lang)
    assert.ok(tag(html, 'og:title').includes('#' + formatNumber(12, lang)), lang)
    assert.ok(tag(html, 'og:description').length > 10, lang)
  }
  const unranked = await page('?p=900&l=es')
  assert.equal(tag(unranked.html, 'og:title'), '900 PTS · PipiShot')
  const bare = await page('')
  assert.equal(tag(bare.html, 'og:title'), 'PipiShot · Aim &amp; Pray')
  assert.equal(tag(bare.html, 'og:url'), 'https://pew.example/')
  for (const key of ['og:image', 'og:image:secure_url', 'twitter:image'])
    assert.equal(tag(bare.html, key), 'https://pew.example' + PREVIEW_CARD_PATH)
})

test('the score page escapes everything and only answers GET and HEAD', async () => {
  const { html } = await page('?p=1&l=%22%3E%3Cscript%3Ealert(1)%3C/script%3E&t=%3Cb%3E')
  assert.equal((html.match(/<script>/g) || []).length, 1, 'only the redirect')
  assert.doesNotMatch(html, /alert|<b>/)
  const head = await page('?p=1', { method: 'HEAD' })
  assert.equal(head.res.status, 200)
  assert.equal(head.html, '')
  const post = await page('?p=1', { method: 'POST', body: 'x' })
  assert.equal(post.res.status, 405)
  assert.equal((await scoreResponse(new Request('https://pew.example/s?p=1', { method: 'PUT' }))).status, 405)
})

test('the score image varies with score and rank and ignores private query fields', async () => {
  const get = (query, method = 'GET') => imageRoute({ request: new Request('https://pew.example/score-card?' + query, { method }) })
  const bytes = async query => Buffer.from(await (await get(query)).arrayBuffer())
  const png = await bytes('p=1811&r=3')
  assert.deepEqual(png, await bytes('p=1811&r=3&name=Test'))
  assert.ok(!png.equals(await bytes('p=1812&r=3')))
  assert.ok(!png.equals(await bytes('p=1811&r=4')))
  assert.equal((await get('p=1', 'HEAD')).headers.get('content-type'), 'image/png')
  assert.equal((await get('p=1', 'POST')).status, 405)
  assert.equal((await get('p=NaN')).status, 400)
})

test('the preview picture is a valid 1200x630 PNG with the title drawn on it', async () => {
  const png = Buffer.from(await shareCardPng())
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10])
  const chunks = []
  for (let at = 8; at < png.length;) {
    const size = png.readUInt32BE(at)
    const type = png.toString('latin1', at + 4, at + 8)
    const body = png.subarray(at + 4, at + 8 + size)
    assert.equal(png.readUInt32BE(at + 8 + size), crc32(body), type + ' CRC')
    chunks.push({ type, data: body.subarray(4) })
    at += 12 + size
  }
  assert.deepEqual(chunks.map((c) => c.type), ['IHDR', 'PLTE', 'IDAT', 'IEND'])
  const head = chunks[0].data
  assert.deepEqual([head.readUInt32BE(0), head.readUInt32BE(4), head[8], head[9]], [CARD_SIZE.width, CARD_SIZE.height, 8, 3])
  assert.deepEqual([CARD_SIZE.width, CARD_SIZE.height], [1200, 630], 'the size Facebook asks for')
  const raw = inflateSync(chunks[2].data)
  const stride = CARD_SIZE.width + 1
  assert.equal(raw.length, stride * CARD_SIZE.height)
  const pixel = (x, y) => {
    const at = raw[y * stride + 1 + x] * 3
    return [...chunks[1].data.subarray(at, at + 3)]
  }
  // The first stroke of the P in PIPISHOT, then the background beside it.
  const { y, scale, text } = CARD_LINES[0]
  const left = Math.round((CARD_SIZE.width - (text.length * 6 * scale - scale)) / 2)
  assert.deepEqual(pixel(left + scale / 2, y + scale / 2), [255, 255, 255])
  assert.notDeepEqual(pixel(100, 100), [255, 255, 255])
  assert.ok(png.length < 300 * 1024, png.length + ' bytes')
})

test('the ranking dialog shares a score page without changing the base game link', () => {
  const proposal = { score: 4761, name: 'Nico', standing: { ...standing(null, 4761), rank: 2, index: TITLES.length - 2 } }
  const html = publishDialog(proposal, false, 'en', { link: 'https://pew.example/', canShare: true })
  const hrefs = [...html.matchAll(/href="(https:[^"]+)"/g)].map((m) => new URL(m[1].replaceAll('&amp;', '&')))
  const facebook = hrefs.find((u) => u.host === 'www.facebook.com')
  assert.deepEqual(Object.fromEntries(facebook.searchParams), { u: 'https://pew.example/s?p=4761&r=2&t=28&l=en' })
  assert.equal(hrefs.find((u) => u.host === 'x.com').searchParams.get('url'), 'https://pew.example/s?p=4761&r=2&t=28&l=en')
  assert.doesNotMatch(facebook.href, /Nico/)
  assert.match(html, /data-action="share-copy"/)
  assert.equal(gameLink({ origin: 'https://pew.example', href: 'https://pew.example/?room=x' }), 'https://pew.example/')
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

test('Pages can build stage previews without parsing the browser sprite atlases', async () => {
  const { metafile } = await build({
    entryPoints: ['functions/index.js'], bundle: true, format: 'esm', write: false, metafile: true,
  })
  // Wrangler 3 rejects JSON import attributes before tree shaking, so check inputs, not output size.
  assert.deepEqual(Object.keys(metafile.inputs).filter(path => path.endsWith('.json')), [])
})

test('stage, challenge, and 3 AM links rewrite Open Graph and Twitter metadata', async () => {
  const { playMeta, rewriteMeta } = await import('../src/playmeta.js')
  const { onRequest: indexRoute } = await import('../functions/index.js')
  const baseHtml = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8')
    .replaceAll('SHARE_CARD_PATH', PREVIEW_CARD_PATH)

  assert.equal(playMeta(new URLSearchParams(''), 'https://pew.example'), null)
  assert.equal(playMeta(new URLSearchParams('play=not-a-mode'), 'https://pew.example'), null)
  assert.equal(playMeta(new URLSearchParams('c=../bad'), 'https://pew.example'), null)

  const stage = playMeta(new URLSearchParams('play=s-6-7-uygurm-20261227'), 'https://pew.example')
  assert.equal(stage.title, 'Stage 8 · Office Washroom')
  assert.equal(stage.image, 'https://pew.example/challenge-scenes/w2.jpg')
  assert.equal(playMeta(new URLSearchParams('play=t-bidet'), 'https://pew.example').title, 'Toilet Revenge')
  assert.equal(playMeta(new URLSearchParams('c=abcdefghijkl'), 'https://pew.example').title, 'PipiShot Challenge')
  assert.equal(playMeta(new URLSearchParams('mode=silent'), 'https://pew.example').title, '3 AM Mode')

  const rewritten = rewriteMeta(baseHtml, stage)
  assert.equal(tag(rewritten, 'og:title'), 'Stage 8 · Office Washroom')
  for (const key of ['og:image', 'og:image:secure_url', 'twitter:image'])
    assert.equal(tag(rewritten, key), stage.image)
  assert.equal(tag(rewritten, 'og:image:type'), 'image/jpeg')
  assert.equal(tag(rewritten, 'twitter:title'), 'Stage 8 · Office Washroom')
  assert.doesNotMatch(rewritten, /<script>alert/)

  const xss = rewriteMeta(baseHtml, { title: '<b onmouseover=1>', description: '"x"&y $& $1', url: 'https://pew.example/', image: stage.image })
  assert.equal(tag(xss, 'og:title'), '&lt;b onmouseover=1&gt;')
  assert.equal(tag(xss, 'og:description'), '&quot;x&quot;&amp;y $&amp; $1')

  const next = () => new Response(baseHtml, { headers: {
    'content-type': 'text/html; charset=utf-8',
    'content-length': String(Buffer.byteLength(baseHtml)),
    etag: '"static"',
  } })
  const route = (query = '', method = 'GET') => indexRoute({
    request: new Request('https://pew.example/' + query, { method }), next,
  })
  const plain = await route('?play=unknown')
  assert.equal(tag(await plain.text(), 'og:title'), 'PipiShot')
  assert.equal(plain.headers.get('etag'), '"static"')
  const storm = await (await route('?play=s-7-0-1k7mav&pts=1383&hit=83&name=Nico')).text()
  for (const key of ['og:title', 'twitter:title'])
    assert.equal(tag(storm, key), 'Stage 1 · Storm Cargo Port · 1,383 pts · 83%')
  assert.equal(tag(storm, 'og:description'), 'The throne is up for grabs. Can you beat 83%?')
  assert.equal(tag(storm, 'og:image'), 'https://pew.example/challenge-scenes/31.jpg')
  assert.equal(tag(storm, 'og:url'), 'https://pew.example/?play=s-7-0-1k7mav&amp;pts=1383&amp;hit=83')
  assert.doesNotMatch(storm, /Nico/)
  const office = await (await route('?play=s-9-2-fveb79-20261227&hit=46')).text()
  assert.equal(tag(office, 'og:image'), 'https://pew.example/challenge-scenes/w4.jpg')
  assert.equal(tag(office, 'twitter:image'), tag(office, 'og:image'))
  assert.equal(tag(office, 'og:title'), 'Stage 3 · Office Washroom · 46%')
  const alarm = await (await route('?mode=3am&pts=73&hit=36&c=abcdefghijkl')).text()
  assert.equal(tag(alarm, 'og:title'), '3 AM · 73 pts · 36%')
  assert.equal(tag(alarm, 'og:url'), 'https://pew.example/?mode=3am&amp;pts=73&amp;hit=36&amp;c=abcdefghijkl')
  assert.equal(tag(alarm, 'og:image:type'), 'image/jpeg')
  assert.equal(tag(alarm, 'og:image'), 'https://pew.example/challenge-scenes/silent.jpg')
  const invalid = await (await route('?play=s-7-0-1k7mav&pts=1000000&hit=%3Cscript%3E')).text()
  assert.equal(tag(invalid, 'og:title'), 'Stage 1 · Storm Cargo Port')
  assert.equal(tag(invalid, 'og:url'), 'https://pew.example/?play=s-7-0-1k7mav')
  for (const [query, title] of [['play=t-bidet', 'Toilet Revenge'], ['c=abcdefghijkl', 'PipiShot Challenge'], ['mode=silent', '3 AM Mode'], ['mode=3am', '3 AM Mode']]) {
    const silent = query.startsWith('mode=')
    const dare = await route('?' + query + '&name=Nico' + (silent ? '&hit=101' : '&pts=1383&hit=83'))
    const html = await dare.text()
    assert.equal(tag(html, 'og:title'), title)
    assert.equal(tag(html, 'twitter:title'), title)
    assert.equal(tag(html, 'og:url'), 'https://pew.example/?' + query)
    for (const key of ['og:image', 'og:image:secure_url', 'twitter:image'])
      assert.equal(tag(html, key), 'https://pew.example' + (silent ? '/challenge-scenes/silent.jpg' : PREVIEW_CARD_PATH))
    assert.match(dare.headers.get('cache-control'), /public/)
    assert.equal(dare.headers.get('x-content-type-options'), 'nosniff')
    assert.equal(dare.headers.get('content-length'), null)
    assert.equal(dare.headers.get('etag'), null)
  }
  const head = await route('?play=t-bidet', 'HEAD')
  assert.equal(head.status, 200)
  assert.equal(head.headers.get('x-content-type-options'), 'nosniff')
  assert.equal(await head.text(), '')
})

test('the stage preview names the source card from a v9 endless special link', async () => {
  const { playMeta } = await import('../src/playmeta.js')
  const { levelAt } = await import('../src/levels.js')
  const origin = 'https://pew.example'
  const code = 's-9-1o-41-ra'
  const preview = playMeta(new URLSearchParams({ play: code }), origin)
  const level = levelAt(60, 145, 'en', 9, undefined, 10)
  assert.equal(preview.title, 'Stage 61 · ' + level.name)
  assert.equal(preview.url, origin + '/?play=' + code)
  assert.equal(preview.image, origin + '/challenge-scenes/' + level.room + '.jpg')
  assert.notEqual(preview.title, playMeta(new URLSearchParams('play=s-9-1o-41-r0'), origin).title)
  assert.equal(playMeta(new URLSearchParams('play=s-9-1o-41'), origin), null)
})

test('campaign invites tease the sender and keep the actual stage, percentage and preview', async () => {
  const { stageInvite } = await import('../src/trial-i18n.js')
  const { playMeta } = await import('../src/playmeta.js')
  const { trialName } = await import('../src/modes.js')
  const { trialOf } = await import('../src/trial.js')
  const play = 's-11-3-ixlc1b'
  const room = trialOf(play).level.room
  const name = trialName(play, 'en')
  const meta = hit => playMeta(new URLSearchParams({ play, hit }), 'https://pew.example')
  assert.equal(stageInvite('en', name, 30, room), 'Stage 4 · Turbine Hall · 30% — I blame the turbines. What’s your excuse?')
  assert.equal(meta(30).description, 'Beat 30% and give the mop a break.')
  assert.equal(meta(30).image, 'https://pew.example/challenge-scenes/p38.jpg')
  assert.equal(meta(30).url, 'https://pew.example/?play=' + play + '&hit=30')
  assert.match(meta(100).description, /perfect round/)
  assert.match(meta(0).description, /bar is on the floor/)
  assert.doesNotMatch(meta(101).description, /101/)
  for (const lang of LANGS) {
    const lines = new Set()
    for (const hit of [0, 30, 50, 80, 100]) {
      const text = stageInvite(lang, name, hit, room)
      assert.ok(text.includes(name) && text.includes(hit + '%'), text)
      assert.doesNotMatch(text, /[{}]/)
      lines.add(text.split(' — ')[1])
    }
    assert.equal(lines.size, 5, lang)
    assert.notEqual(stageInvite(lang, name, 30, room), stageInvite(lang, name, 30, 31))
  }
})
