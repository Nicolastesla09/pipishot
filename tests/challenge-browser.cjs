// The ghost challenge between two clean browser profiles, one upright and one on its side, through the
// real Worker code on an in-memory SQL database: `npm run build && npm start`, then
//   CHROME_BIN=/path/to/chromium node tests/challenge-browser.cjs [duel] [trouble] [sizes]
const assert = require('node:assert/strict')
const fs = require('node:fs')
const { DatabaseSync } = require('node:sqlite')
const { chromium } = require('playwright')
const url = process.env.GAME_URL || 'http://127.0.0.1:3000/'
const out = (process.env.SCREENSHOT_DIR || 'output/playwright/challenge') + '/'
fs.mkdirSync(out, { recursive: true })
const errors = []
const SAVE = 'pipi-duck-1'
const UPRIGHT = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }
const WIDE = { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }
const shot = (p, name) => p.screenshot({ path: out + name + '.png' })

const db = new DatabaseSync(':memory:')
for (const file of ['schema.sql', 'migrations/0002_challenges.sql']) db.exec(fs.readFileSync('worker/' + file, 'utf8'))
const DB = { prepare(sql) {
  const stmt = db.prepare(sql)
  let args = []
  const query = {
    bind(...values) { args = values; return query },
    first: () => stmt.get(...args), all: () => ({ results: stmt.all(...args) }), run: () => ({ meta: stmt.run(...args) }),
  }
  return query
} }

// `down`: the server does not answer.
async function open(browser, { path = '', opts = UPRIGHT, save = null, down = false } = {}) {
  const { default: worker } = await import('../worker/index.js')
  const context = await browser.newContext(opts)
  const p = await context.newPage()
  p.setDefaultTimeout(30000)
  p.down = down
  p.on('pageerror', (e) => errors.push(e.stack || e.message))
  p.on('console', (e) => e.type() === 'error' && !/api\//.test(e.location().url) && errors.push(e.text()))
  await p.route('**/api/**', async (r) => {
    if (p.down) return r.abort()
    const req = r.request()
    const res = await worker.fetch(new Request(req.url(), { method: req.method(), headers: { 'content-type': 'application/json' }, body: req.postData() || undefined }), { DB })
    return r.fulfill({ status: res.status, contentType: 'application/json', body: await res.text() })
  })
  await p.addInitScript(([key, value]) => {
    if (value && !localStorage.getItem(key)) localStorage.setItem(key, value)
    // What was copied, without needing the clipboard permission.
    navigator.canShare = ({ files }) => !!files?.length
    navigator.share = async ({ files, text, url }) => {
      window.shared = { file: files?.[0]?.type, text, url }
    }
    navigator.clipboard.writeText = async (text) => void (window.copied = text)
  }, [SAVE, save && JSON.stringify(save)])
  await p.goto(url + path)
  await p.evaluate(() => document.fonts.ready)
  return p
}
const saved = (p) => p.evaluate((key) => {
  const data = JSON.parse(localStorage.getItem(key))
  delete data?.boardCache
  return data
}, SAVE)
const press = async (p, action) => {
  await p.waitForFunction(() => !document.querySelector('dialog.settling'))
  await p.locator('dialog[open] [data-action=' + action + ']').last().click()
}
const mode = (p) => p.locator('dialog[open]').getAttribute('data-mode')
const result = (p) => p.locator('dialog[data-mode=result][open]').waitFor({ timeout: 150000 })
// Every cell of the table on show, by row.
const table = (p) => p.locator('dialog[open] .nights tbody tr').evaluateAll((rows) => rows.map((r) => [...r.querySelectorAll('td')].map((c) => c.textContent)))
async function hold(p, power) {
  if (power) await p.locator('#power').fill(String(power))
  await p.keyboard.down('Space')
  await result(p)
  await p.keyboard.up('Space')
}
async function copyLink(p, action = 'challenge') {
  await press(p, action)
  await p.locator('dialog[open] [data-action=dare-copy]').waitFor()
  await press(p, 'dare-copy')
  await p.waitForFunction(() => window.copied)
  return p.evaluate(() => window.copied)
}
const pathOf = (text) => text.match(/https?:\/\/\S+$/)[0].slice(url.length)

// A quiet, winning night put straight into the database.
async function seed(id) {
  const { SILENT } = await import('../src/silent.js')
  db.prepare('INSERT INTO challenges VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, SILENT.version, '3am', '30a45,29;10t1', 'x', Date.now(), Date.now() + 1e9)
  return id
}

async function duel(browser) {
  const a = await open(browser, { path: '?mode=3am' })
  await hold(a)
  await shot(a, 'a-card')
  const invite = await copyLink(a)
  await a.locator('.stage-scene').evaluate(img => img.decode())
  assert.equal(await a.locator('.stage-scene').getAttribute('src'), '/challenge-scenes/silent.jpg')
  await shot(a, 'a-dare')
  await press(a, 'dare-share')
  assert.deepEqual(await a.evaluate(() => [shared.file, shared.text]), ['image/jpeg', invite])
  await a.evaluate(() => { navigator.canShare = () => false })
  await press(a, 'dare-share')
  assert.equal(await a.evaluate(() => shared.url), url + pathOf(invite))
  assert.match(invite, /03:17: \d+% · woke the house/)
  assert.match(pathOf(invite), /^\?mode=3am&pts=\d+&hit=\d+&c=[a-z2-9]{12}$/)
  // Asking again gives the same link, not another row.
  await press(a, 'replay-close')
  assert.equal(await copyLink(a), invite)
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM challenges').get().n, 1)

  // B has a campaign stage half played, and is a guest.
  const career = { seed: 145, starter: 3, sr: 1200, attempt: { acc: 12 }, run: { orderVersion: 2, round: 3, score: 700, streak: 2, active: true } }
  const b = await open(browser, { path: pathOf(invite), opts: WIDE, save: career })
  await b.locator('dialog[open] [data-action=dare-accept]').waitFor()
  assert.equal(await b.locator('.stage-scene').getAttribute('src'), '/challenge-scenes/silent.jpg')
  await shot(b, 'b-met')
  const theirs = (await table(b)).map(([cell]) => cell)
  assert.equal(theirs[0], 'House awake')
  assert.equal(theirs[1], '100')
  assert.match(await b.locator('.rules').innerText(), /lower noise/)
  assert.match(await b.locator('#clock').innerText(), /30s/, 'nothing runs while he reads')
  await press(b, 'dare-accept')
  assert.equal(await b.locator('#rival').isVisible(), true)
  await b.locator('#power').fill('29')
  await b.keyboard.down('Space')
  await b.waitForFunction(() => parseInt(document.querySelector('#rival span').textContent) > 30, null, { polling: 30 })
  await shot(b, 'b-ghost')
  // Off and on again in the middle of it.
  await b.locator('#rival').click()
  assert.equal(await b.locator('#rival').getAttribute('aria-pressed'), 'false')
  await b.locator('#rival').click()
  await result(b)
  await b.keyboard.up('Space')
  await shot(b, 'b-card')
  assert.match(await b.locator('.duel').innerText(), /You beat them/)
  const rows = await table(b)
  assert.deepEqual(rows.map((r) => r[1]), theirs, 'their column is what was promised')
  assert.equal(rows[0][0], 'House asleep')

  // B dares A back; A finds B's very numbers.
  const back = await copyLink(b, 'challenge')
  assert.notEqual(pathOf(back), pathOf(invite))
  assert.match(back, /03:17 cleared\. Peak noise \d+/)
  await a.goto(url + pathOf(back))
  await a.locator('dialog[open] [data-action=dare-accept]').waitFor()
  assert.deepEqual((await table(a)).map(([cell]) => cell), rows.map((r) => r[0]))
  // A reload opens the same dare; the same hands give a dead heat or close to it, never a crash.
  await a.reload()
  await a.locator('dialog[open] [data-action=dare-accept]').waitFor()
  await press(a, 'dare-ghost')
  assert.equal(await a.locator('[data-action=dare-ghost]').getAttribute('aria-pressed'), 'false')
  await press(a, 'dare-accept')
  await hold(a)
  assert.match(await a.locator('.duel').innerText(), /They still have it/)
  await press(a, 'retry')
  assert.equal(await a.locator('#rival').isVisible(), true, 'the same dare again')

  // B goes back to his campaign: only what an ordinary visit settles has happened, and the dare is gone.
  await press(b, 'replay-close')
  assert.deepEqual(await saved(b), career, 'career untouched by the dare')
  await press(b, 'leave-silent')
  assert.doesNotMatch(b.url(), /[?&#]c=|mode=/)
  assert.equal(await b.locator('#rival').isVisible(), false)
  await a.context().close()
  await b.context().close()
  console.log('duel: dared, beaten, dared back, careers unchanged')
}

async function trouble(browser) {
  // Nobody answers: the link carries the run, and opens with nobody answering either.
  const a = await open(browser, { path: '?mode=3am', down: true })
  await hold(a, 29)
  const invite = await copyLink(a)
  assert.match(pathOf(invite), /^\?mode=3am&pts=\d+&hit=\d+#c=z/)
  assert.match(await a.locator('dialog[open]').innerText(), /longer link/)
  await shot(a, 'offline-link')
  const b = await open(browser, { path: pathOf(invite), opts: WIDE, down: true })
  await b.locator('dialog[open] [data-action=dare-accept]').waitFor()
  assert.equal((await table(b))[0][0], 'House asleep')
  // Every way a link can be bad says so, claims no duel, and still lets him play.
  for (const [name, path, text] of [
    ['gone', '?c=aaaaaaaaaaaa', /expired or never existed/],
    ['odd', '?c=../rank', /expired or never existed/],
    ['broken', '#c=zzzzzz', /damaged/],
  ]) {
    const p = await open(browser, { path })
    await p.locator('dialog[open] [role=alert]').waitFor()
    assert.match(await p.locator('dialog[open] [role=alert]').innerText(), text)
    await shot(p, 'bad-' + name)
    await press(p, 'dare-practice')
    assert.equal(await p.locator('#rival').isVisible(), false)
    assert.match(p.url(), /mode=3am/)
    if (name === 'gone') {
      await hold(p)
      assert.equal(await p.locator('.duel').count(), 0)
    }
    await p.context().close()
  }
  // Offline for a moment: try again works.
  const p = await open(browser, { path: '?c=' + await seed('retryretryre'), down: true })
  await p.locator('dialog[open] [data-action=dare-retry]').waitFor()
  p.down = false
  await press(p, 'dare-retry')
  await p.locator('dialog[open] [data-action=dare-accept]').waitFor()
  await p.context().close()
  await a.context().close()
  await b.context().close()
  console.log('trouble: no server, bad links, retry')
}

async function sizes(browser) {
  const id = await seed('sizesizesize')
  for (const [width, height, lang] of [[320, 568, 'es'], [390, 844, 'zh'], [844, 390, 'es'], [1280, 720, 'en']]) {
    const p = await open(browser, { path: '?c=' + id, opts: { viewport: { width, height }, ...(width < 900 && { hasTouch: true, isMobile: true }) },
      save: { seed: 145, starter: 3, lang, run: { orderVersion: 2 } } })
    const name = lang + '-' + width + 'x' + height
    await p.locator('dialog[open] [data-action=dare-accept]').waitFor()
    await p.locator('.stage-scene').evaluate(img => img.decode())
    assert.ok(await p.locator('.stage-scene').isVisible())
    assert.ok(await p.locator('[data-action=dare-accept]').evaluate(button =>
      button.getBoundingClientRect().bottom <= button.closest('dialog').getBoundingClientRect().bottom), name)
    await shot(p, 'met-' + name)
    const spill = () => p.evaluate(() => {
      const box = document.querySelector('dialog[open]').getBoundingClientRect()
      return [...document.querySelectorAll('dialog[open] button, dialog[open] td, dialog[open] th')].filter((el) => {
        const r = el.getBoundingClientRect()
        return r.width && (r.left < box.left - 1 || r.right > box.right + 1 || el.scrollWidth > el.clientWidth + 1)
      }).map((el) => el.textContent)
    })
    assert.deepEqual(await spill(), [], 'met ' + name)
    await press(p, 'dare-accept')
    await p.waitForTimeout(400)
    await shot(p, 'play-' + name)
    const bad = await p.evaluate(() => {
      const seen = ['#logo', '#runBadge', '#tip', '#pause', '#lang', '#zoom', '#noise', '#wcSign', '#rival', '#tank', '#fire']
        .map((id) => [id, document.querySelector(id).getBoundingClientRect()]).filter(([, r]) => r.width)
      return seen.filter(([id, r]) => r.left < 0 || r.right > innerWidth + 0.5 || seen.some(([other, b]) => other !== id &&
        r.top < b.bottom - 0.5 && r.bottom > b.top + 0.5 && r.right > b.left + 0.5 && r.left < b.right - 0.5)).map(([id]) => id)
    })
    assert.deepEqual(bad, [], 'play ' + name)
    await hold(p)
    await shot(p, 'card-' + name)
    assert.deepEqual(await spill(), [], 'card ' + name)
    assert.ok(await p.locator('dialog[open] [data-action=retry]').isVisible())
    assert.equal(await mode(p), 'result')
    await p.context().close()
  }
  console.log('challenge screens fit 4 sizes')
}

;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || ['/usr/bin/chromium'].find(require('node:fs').existsSync) })
  const all = { duel, trouble, sizes }
  try {
    for (const name of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(all)) await all[name](browser)
    assert.deepEqual(errors, [])
    console.log('challenge browser checks passed')
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e, errors)
  process.exit(1)
})
