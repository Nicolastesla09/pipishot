// CHROME_BIN=/usr/bin/chromium node --test tests/title-browser.cjs
const assert = require('node:assert/strict')
const { execFileSync, spawn } = require('node:child_process')
const { once } = require('node:events')
const { resolve } = require('node:path')
const test = require('node:test')
const { chromium } = require('playwright')

const repo = resolve(__dirname, '..')
const dist = 'output/title-tests'
const shots = resolve(repo, process.env.SCREENSHOT_DIR || 'output/title-tests-shots')
const port = 40000 + process.pid % 20000
const url = 'http://127.0.0.1:' + port + '/'
const title = '#accountGate[open][data-mode="title"]'
const sizes = [[320, 480], [320, 568], [360, 634], [375, 667], [390, 844], [568, 320], [1280, 720], [1920, 1080]]
let browser, server, LANGS, HTML_LANG, translate, duo

test.before(async () => {
  ;({ LANGS, HTML_LANG, t: translate } = await import('../src/i18n.js'))
  ;({ duo } = await import('../src/duo-i18n.js'))
  execFileSync(process.execPath, ['build.js'], {
    cwd: repo,
    env: { ...process.env, AUTH_REQUIRED: 'true', PIPI_API: '', OUT_DIR: dist },
    stdio: 'inherit',
  })
  server = spawn(process.execPath, ['server.js'], {
    cwd: repo,
    env: { ...process.env, DIST: dist, PORT: String(port) },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  await Promise.race([
    once(server.stdout, 'data'),
    once(server, 'exit').then(([code]) => { throw new Error('Title test server exited with code ' + code) }),
  ])
  browser = await chromium.launch({ ...(process.env.CHROME_BIN && { executablePath: process.env.CHROME_BIN }) })
})

test.after(async () => {
  try {
    await browser?.close()
  } finally {
    if (server?.exitCode === null && server.kill()) await once(server, 'exit')
  }
})

// The layout needs Google's footprint and focusable button, without a live identity provider.
function installGoogleFixture() {
  window.google = { accounts: { id: {
    initialize() {},
    renderButton(target, options) {
      const button = document.createElement('button')
      button.type = 'button'
      button.setAttribute('aria-label', 'Continue with Google')
      button.dataset.googleFixture = options.locale
      button.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;gap:9px;width:' + options.width + 'px;height:40px;' +
        'background:#202124;border:1px solid #747775;border-radius:20px;color:white;font:500 14px Arial;white-space:nowrap;'
      const logo = document.createElement('b')
      logo.textContent = 'G'
      logo.style.cssText = 'color:#4285f4;background:#fff;border-radius:50%;padding:3px 5px;'
      button.append(logo, 'Continue with Google')
      target.append(button)
    },
  } } }
}

async function open(t, [width, height], { locale = 'en-US', reducedMotion = 'reduce', textScale, googleAvailable = () => true } = {}) {
  const mobile = width < 900
  const context = await browser.newContext({
    viewport: { width, height }, isMobile: mobile, hasTouch: mobile, locale, reducedMotion, serviceWorkers: 'block',
  })
  t.after(() => context.close())
  const page = await context.newPage()
  page.setDefaultTimeout(15000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  t.after(() => assert.deepEqual(errors, []))
  if (textScale) {
    const cdp = await context.newCDPSession(page)
    await cdp.send('Emulation.setEmulatedOSTextScale', { scale: textScale })
  }
  await page.route('https://accounts.google.com/gsi/client', route => googleAvailable()
    ? route.fulfill({ contentType: 'application/javascript', body: `(${installGoogleFixture})();` })
    : route.abort())
  await page.route('**/api/**', route => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/party') return route.fulfill({ json: { ready: true } })
    if (path === '/api/auth/challenge') return route.fulfill({ json: { clientId: 'synthetic', nonce: 'synthetic' } })
    if (path === '/api/auth/session') return route.fulfill({ json: { account: null } })
    return route.fulfill({ status: 503, json: { error: 'fixture-unavailable' } })
  })
  await page.goto(url)
  await page.evaluate(() => document.fonts.ready)
  await page.locator(title).waitFor()
  await page.locator('#launch').waitFor({ state: 'detached' })
  await page.locator('.gate-party').waitFor()
  return page
}

const button = (page, action) => page.locator(`${title} [data-auth="${action}"]`)
const language = page => page.locator(title + ' .lang-btn')
const shot = (page, name) => page.screenshot({ path: resolve(shots, name + '.png'), animations: 'disabled' })
const activate = (page, target) => page.viewportSize().width < 900 ? target.tap() : target.click()
const controls = ['.gate-logo', '.gate-stream', '.gate-versus', '.gate-party', '[data-auth="play"]', '[data-auth="silent"]', '[data-auth="modes"]', '.lang-btn', '[data-google-fixture]']

async function ready(page, lang) {
  await page.locator(`${title} [data-google-fixture="${HTML_LANG[lang]}"]`).waitFor()
  assert.equal(await page.locator('html').getAttribute('lang'), HTML_LANG[lang])
  assert.equal(await button(page, 'retry').isVisible(), false)
  assert.equal(await page.locator(title + ' #authError').isVisible(), false)
  assert.ok((await button(page, 'play').textContent()).includes(translate(lang, 'playNow')))
  assert.equal(await button(page, 'silent').locator('b').textContent(), translate(lang, 'silentMode'))
  assert.equal(await button(page, 'modes').locator('b').textContent(), duo(lang, 'moreShort'))
  assert.equal(await button(page, 'versus').innerText(), '1 VS 1')
  assert.equal(await button(page, 'party').locator('b').textContent(), duo(lang, 'party'))
}

async function fits(page, selectors, where) {
  const issues = await page.locator(title).evaluate((dialog, selectors) => {
    const boxes = selectors.map(selector => {
      const element = dialog.querySelector(selector)
      return { selector, element, box: element?.getBoundingClientRect() }
    })
    const viewport = window.visualViewport
    return boxes.flatMap(({ selector, element, box }) => {
      if (!box?.width || !box.height || box.top < -1 || box.left < -1 ||
          box.bottom > viewport.height + 1 || box.right > viewport.width + 1) return [selector + ' outside viewport']
      if (element.scrollWidth > element.clientWidth + 1) return [selector + ' overflows horizontally']
      if (element.matches('button') && !element.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))) {
        return [selector + ' is covered']
      }
      if (boxes.some(other => other.element !== element && other.box &&
          Math.min(box.right, other.box.right) - Math.max(box.left, other.box.left) > 1 &&
          Math.min(box.bottom, other.box.bottom) - Math.max(box.top, other.box.top) > 1)) {
        return [selector + ' overlaps another control']
      }
      return []
    })
  }, selectors)
  assert.deepEqual(issues, [], where)
}

async function languageMenu(page, where) {
  const list = page.locator(title + ' [role="listbox"]')
  await list.waitFor()
  await fits(page, ['[role="listbox"]'], where)
  const trigger = await language(page).boundingBox()
  const menu = await list.boundingBox()
  assert.ok(Math.abs(trigger.x + trigger.width - menu.x - menu.width) <= 1, where + ' right edges align')
  assert.ok(await list.evaluate(el => el.scrollHeight <= el.clientHeight + 1), where + ' options fit')
  const options = await page.locator(title + ' [role="option"]').evaluateAll(items => items.map(item => item.dataset.lang))
  assert.deepEqual(options, LANGS)
}

for (const size of sizes) {
  const name = size.join('x')
  test('the title fits at ' + name, async t => {
    const page = await open(t, size)
    const languages = size[0] <= 360 || size[1] <= 320 ? LANGS : ['en', 'es']
    for (const lang of languages) {
      if (lang !== 'en') {
        await activate(page, language(page))
        await languageMenu(page, name + ' language menu before ' + lang)
        if ((name === '360x634' || name === '568x320') && lang === 'es') await shot(page, name + '-language-menu')
        await activate(page, page.locator(`${title} [data-lang="${lang}"]`))
      }
      await ready(page, lang)
      const where = name + ' ' + lang
      await fits(page, controls, where)
      await fits(page, ['.gate-links button:first-child b', '.gate-links button:last-child b', '.gate-versus b', '.gate-party b'], where)
      const headings = await page.locator(title + ' .gate-tiles b').evaluateAll(items => items.map(el => el.getBoundingClientRect().top))
      assert.ok(Math.abs(headings[0] - headings[1]) <= 1, where + ' mode headings align')
      if (name === '320x480') {
        const top = await page.locator(title + ' .gate-top').boundingBox()
        const play = await button(page, 'play').boundingBox()
        assert.ok(play.y - top.y - top.height >= 130, where + ' leaves room for the hero')
      }
      assert.equal(await language(page).getAttribute('aria-expanded'), 'false')
      if (lang === 'en' || (name === '360x634' && lang === 'es')) await shot(page, name + '-' + lang)
    }
  })
}

test('keyboard focus stays visible through language selection and Play opens the campaign', async t => {
  const page = await open(t, [1280, 720], { reducedMotion: 'no-preference' })
  await ready(page, 'en')
  await page.keyboard.press('Tab')
  assert.ok(await page.locator(title + ' button:focus-visible').evaluate(el => {
    const style = getComputedStyle(el)
    return (style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0) || style.boxShadow !== 'none'
  }))
  await language(page).focus()
  await page.keyboard.press('Enter')
  await languageMenu(page, 'desktop keyboard menu')
  await page.keyboard.press('Escape')
  assert.equal(await language(page).getAttribute('aria-expanded'), 'false')
  assert.equal(await language(page).evaluate(el => el === document.activeElement), true)
  await page.keyboard.press('Enter')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await ready(page, 'es')
  assert.equal(await language(page).evaluate(el => el === document.activeElement), true)
  await button(page, 'play').focus()
  await page.keyboard.press('Enter')
  await page.locator(title).waitFor({ state: 'hidden' })
  await page.locator('body:not(.on-title) #fire').waitFor()
})

for (const [action, destination] of [['silent', 'body.silent #noise'], ['modes', 'dialog[open][data-screen="modes"]']]) {
  test('tapping the title ' + action + ' control opens its mode', async t => {
    const page = await open(t, [360, 634], { locale: 'es-ES' })
    await ready(page, 'es')
    await button(page, action).tap()
    await page.locator(title).waitFor({ state: 'hidden' })
    await page.locator(destination).waitFor()
  })
}

test('the title fits with larger OS text and keeps a still stage with reduced motion', async t => {
  const page = await open(t, [360, 634], { locale: 'es-ES', textScale: 1.4 })
  await ready(page, 'es')
  await fits(page, controls, '360x634 ES with larger text')
  const stage = page.locator('#scene')
  const sameFrame = await stage.evaluate(async canvas => {
    const before = canvas.toDataURL()
    for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame)
    return before === canvas.toDataURL()
  })
  assert.ok(sameFrame, 'the reduced-motion backdrop is still')
  await shot(page, '360x634-es-large-text')
})

test('a Google SDK load failure leaves the title usable and Retry restores the button', async t => {
  let available = false
  const page = await open(t, [360, 634], { googleAvailable: () => available })
  await button(page, 'retry').waitFor()
  assert.ok((await page.locator(title + ' #authError').textContent()).trim())
  assert.equal(await page.locator(title + ' #googleButton').isVisible(), false)
  await fits(page, [...controls.slice(0, -1), '[data-auth="retry"]', '#authError'], 'title with Google failure')
  await shot(page, '360x634-google-failure')
  available = true
  await button(page, 'retry').tap()
  await ready(page, 'en')
  await fits(page, controls, 'title after successful retry')
})
