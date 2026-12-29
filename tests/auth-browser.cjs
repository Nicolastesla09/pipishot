const assert = require('node:assert/strict')
const { chromium } = require('playwright')

async function exercise(browser, touch) {
  const page = await browser.newPage(touch
    ? { viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true, locale: 'es-ES' }
    : { viewport: { width: 1280, height: 800 } })
  page.setDefaultTimeout(10000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const action = locator => touch ? locator.tap() : locator.click()
  const id = 'fixture-a'
  let current = null
  let scorePosted = 0
  let rankReads = 0
  let rejectCredential = true
  let lastScore
  let nickname = ''
  const board = () => ({
    rank: 7, total: 12, top: [], myScore: lastScore ?? 300, myName: current?.name, projectedRank: null,
  })
  await page.addInitScript(() => {
    if (!localStorage.getItem('pipi-duck-1')) localStorage.setItem('pipi-duck-1', JSON.stringify({
      seed: 145, starter: 3, run: { orderVersion: 2 }, bestScore: 30000, name: 'Local legacy',
      accountWorld: { id: 'fixture-a', completed: { score: 900, streak: 2 } },
    }))
  })
  await page.route('https://accounts.google.com/gsi/client', route => route.fulfill({
    contentType: 'application/javascript',
    body: 'window.google={accounts:{id:{ initialize(options){this.options=options},' +
      ' renderButton(target){const b=document.createElement("button");b.textContent="Google fixture";' +
      'b.onclick=()=>this.options.callback({credential:"synthetic"});target.append(b)},disableAutoSelect(){} }}}',
  }))
  await page.route('**/api/**', async route => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    const body = request.postDataJSON()
    let json
    let status = 200
    switch (path) {
      case '/api/party': json = { ready: true }; break
      case '/api/auth/session': json = { account: current }; break
      case '/api/auth/challenge': json = { clientId: 'synthetic', nonce: 'synthetic' }; break
      case '/api/auth/google':
        if (rejectCredential) {
          status = 401
          json = { error: 'credential' }
          rejectCredential = false
        } else {
          current = { id, name: nickname, expiresAt: Date.now() + 30 * 86400000 }
          json = { account: current }
        }
        break
      case '/api/auth/name':
        assert.equal(body.accountId, current.id)
        nickname = body.name
        current = { ...current, name: nickname }
        json = { account: current }
        break
      case '/api/rank':
        ++rankReads
        if (current) {
          assert.equal(request.headers()['x-pipi-account'], current.id)
          assert.equal(new URL(request.url()).searchParams.has('pid'), false)
        }
        json = board()
        break
      case '/api/score':
        ++scorePosted
        assert.equal(request.headers()['x-pipi-account'], current.id)
        assert.deepEqual(body, { score: 900, streak: 2 })
        lastScore = body.score
        json = board()
        break
      case '/api/auth/delete':
      case '/api/auth/logout':
        assert.equal(body.accountId, current.id)
        current = null
        json = { ok: true }
        break
      default: throw new Error('Unexpected API ' + path)
    }
    await route.fulfill({ status, json })
  })

  await page.goto(process.env.GAME_URL || 'http://127.0.0.1:3104/')
  const gate = page.locator('#accountGate')
  await gate.locator('[data-auth="play"]').waitFor()
  assert.equal(await gate.getAttribute('data-mode'), 'title')
  assert.equal(await page.evaluate(() => document.body.classList.contains('on-title')), true)
  assert.equal(await gate.locator('[data-auth="retry"]').isVisible(), false)
  // Title-screen language menu: one line, stays on screen, re-renders the card, Esc keeps the gate.
  const langButton = gate.locator('.lang-btn')
  const startLang = await page.locator('html').getAttribute('lang')
  assert.ok((await langButton.boundingBox()).height <= 48)
  for (const [code, html] of [['zh', 'zh-CN'], [startLang, startLang]]) {
    await action(langButton)
    for (const option of await gate.locator('[role=option]').all()) {
      const box = await option.boundingBox()
      assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= page.viewportSize().width)
    }
    await action(gate.locator('[role=option][data-lang=' + code + ']'))
    assert.equal(await page.locator('html').getAttribute('lang'), html)
    assert.equal(await gate.locator('.lang-btn').getAttribute('aria-expanded'), 'false')
  }
  await langButton.focus()
  await page.keyboard.press('Enter')
  assert.equal(await langButton.getAttribute('aria-expanded'), 'true')
  await page.keyboard.press('Escape')
  assert.equal(await langButton.getAttribute('aria-expanded'), 'false')
  assert.equal(await gate.getAttribute('data-mode'), 'title')
  assert.equal(await gate.isVisible(), true)
  await page.keyboard.press('Enter')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  assert.notEqual(await page.locator('html').getAttribute('lang'), startLang)
  assert.equal(await page.evaluate(() => document.activeElement.className), 'lang-btn')
  await page.keyboard.press('Enter')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Enter')
  assert.equal(await page.locator('html').getAttribute('lang'), startLang)
  // Play-First: clicking Play Now enters live gameplay immediately as a Guest.
  await action(gate.locator('[data-auth="play"]'))
  await gate.waitFor({ state: 'hidden' })
  assert.equal(await page.evaluate(() => document.body.classList.contains('on-title')), false)
  // Guest can open Ranking and sees the Global Top 5 / Sign-In invite.
  await action(page.locator('#runBadge'))
  await page.locator('.guest-world-card').waitFor()
  assert.ok(rankReads > 0)
  await action(page.locator('.guest-world-card [data-action="sign-in"], .guest-world-card [data-action="sign-in-claim"]').first())
  await gate.locator('#googleButton button').waitFor()
  assert.equal(await gate.locator('[data-auth="retry"]').isVisible(), false)
  await action(gate.locator('#googleButton button'))
  await gate.locator('#authError').filter({ hasText: /Try again|Inténtalo/ }).waitFor()
  assert.equal(await gate.locator('[data-auth="retry"]').isVisible(), true)
  await action(gate.locator('[data-auth="retry"]'))
  await action(gate.locator('#googleButton button'))
  await gate.locator('#firstNickname').waitFor()
  await page.reload()
  await gate.locator('#firstNickname').fill('Arcade')
  await action(gate.locator('button[type="submit"]'))
  await gate.waitFor({ state: 'hidden' })
  assert.equal(scorePosted, 0)
  // Start showing position from the same local API used by Settings.
  await action(page.locator('#pause'))
  await page.locator('#pauseWorldRank').filter({ hasText: '#7' }).waitFor()
  assert.match(await page.locator('.pause-profile').innerText(), /Arcade/)
  assert.ok(rankReads > 0)
  assert.equal(scorePosted, 0)
  await action(page.locator('#panel [data-action="edit-name"]'))
  await page.locator('#nameInput').fill('Pipí')
  await action(page.locator('#nameForm button[type="submit"]'))
  await page.locator('.world-profile').filter({ hasText: 'Pipí' }).waitFor()
  assert.equal(scorePosted, 0)
  // A completed result belongs to the session that played it. Fixture seeds it only after login.
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('pipi-duck-1'))
    saved.accountWorld.completed = { score: 900, streak: 2 }
    localStorage.setItem('pipi-duck-1', JSON.stringify(saved))
  })
  await page.reload()
  await action(gate.locator('[data-auth=play]'))
  await action(page.locator('#runBadge'))
  await action(page.locator('[data-action="offer-score"]'))
  await action(page.locator('[data-action="cancel-score"]'))
  assert.equal(scorePosted, 0)
  await action(page.locator('[data-action="offer-score"]'))
  await action(page.locator('[data-action="confirm-score"]'))
  await action(page.locator('[data-action="view-ranking"]'))
  await page.locator('.world-profile').waitFor()
  assert.equal(scorePosted, 1)
  await page.reload()
  await action(gate.locator('[data-auth=play]'))
  await action(page.locator('#pause'))
  await action(page.locator('[data-action="sign-out"]'))
  await gate.locator('#googleButton button').waitFor()
  assert.equal(current, null)
  await action(gate.locator('#googleButton button'))
  await gate.waitFor({ state: 'hidden' })
  await action(page.locator('[data-action="delete-account"]'))
  await action(gate.locator('[data-auth="cancel"]'))
  assert.ok(current)
  await action(page.locator('[data-action="delete-account"]'))
  await action(gate.locator('[data-auth="verify"]'))
  await action(gate.locator('#googleButton button'))
  await gate.locator('#authTitle').filter({ hasText: /Sign in|Inicia sesión/ }).waitFor()
  assert.equal(current, null)
  assert.equal(scorePosted, 1)
  assert.deepEqual(errors, [])
  console.log('PASS account browser flow ' + (touch ? '320×568 touch ES' : '1280×800 desktop EN'))
  await page.close()
}

// The end of Starter: a guest is asked to sign in once, and may walk past; an account is not.
async function starterEnd(browser) {
  const errors = []
  const fresh = async ({ starter = 2, signedIn = false, myScore = 0, locale = 'en-US' } = {}) => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, locale })
    page.setDefaultTimeout(20000)
    page.on('pageerror', error => errors.push(error.message))
    let current = signedIn ? { id: 'fixture-b', name: 'Arcade', expiresAt: Date.now() + 30 * 86400000 } : null
    await page.addInitScript(([starter]) => {
      if (!localStorage.getItem('pipi-duck-1'))
        localStorage.setItem('pipi-duck-1', JSON.stringify({ seed: 145, starter, sound: false, run: { orderVersion: 2 } }))
    }, [starter])
    await page.route('https://accounts.google.com/gsi/client', route => route.fulfill({
      contentType: 'application/javascript',
      body: 'window.google={accounts:{id:{ initialize(options){this.options=options},' +
        ' renderButton(target){const b=document.createElement("button");b.textContent="Google fixture";' +
        'b.onclick=()=>this.options.callback({credential:"synthetic"});target.append(b)},disableAutoSelect(){} }}}',
    }))
    await page.route('**/api/**', async route => {
      const path = new URL(route.request().url()).pathname
      if (path === '/api/auth/google') current = { id: 'fixture-b', name: 'Arcade', expiresAt: Date.now() + 30 * 86400000 }
      const json = path === '/api/auth/session' || path === '/api/auth/google' ? { account: current }
        : path === '/api/auth/challenge' ? { clientId: 'synthetic', nonce: 'synthetic' }
          : { rank: 0, total: 0, top: [], myScore, projectedRank: null }
      await route.fulfill({ json })
    })
    await page.clock.install()
    await page.goto(process.env.GAME_URL || 'http://127.0.0.1:3104/')
    await page.clock.runFor(500)
    return page
  }
  const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('pipi-duck-1')))
  const pill = page => page.locator('#runScore').textContent()
  const mode = page => page.evaluate(() => {
    const gate = document.querySelector('#accountGate')
    return gate.open ? gate.dataset.mode : ''
  })
  // Pass the men's room: hold Fire at a known aim, resting while the boss looks.
  const clearLast = async page => {
    assert.equal(await pill(page), 'Starter 3/3')
    await page.locator('#angle').fill('60')
    await page.locator('#power').fill('66')
    await page.evaluate(() => document.activeElement.blur())
    const card = page.locator('dialog[data-mode=result]')
    let held = false
    for (let i = 0; i < 700 && !(await card.isVisible()); i++) {
      const wait = await page.evaluate(() => document.querySelector('#wcSign').dataset.state === 'wait')
      if (held === wait) {
        await page.keyboard[wait ? 'up' : 'down']('Space')
        held = !wait
      }
      await page.clock.runFor(100)
    }
    await page.keyboard.up('Space')
    await card.waitFor()
    await page.clock.runFor(700)
    await page.waitForTimeout(650)
    await page.locator('#panel [data-action=next]').click()
    await page.clock.runFor(300)
  }
  const onStageOne = async (page, extra) => {
    const data = await saved(page)
    assert.deepEqual([data.starter, data.run.round, data.run.bottles, data.run.supports], [3, 0, extra, extra])
    assert.equal(await mode(page), '')
    assert.doesNotMatch(await pill(page), /Starter/)
    // Stage 1 is running, not paused: the stream drains the tank.
    await page.evaluate(() => document.activeElement.blur())
    await page.keyboard.down('Space')
    await page.clock.runFor(1500)
    await page.keyboard.up('Space')
    assert.notEqual((await page.locator('#tank').innerText()).trim(), '100%')
  }
  const gate = page => page.locator('#accountGate')

  for (const way of ['button', 'escape', 'sign-in']) {
    const page = await fresh()
    await gate(page).locator('[data-auth=play]').click()
    await page.clock.runFor(300)
    await clearLast(page)
    assert.equal(await mode(page), 'starter')
    const text = await gate(page).innerText()
    for (const line of [/Starter cleared!/i, /save your score/, /\+1 drink, \+1 aim support/, /Keep playing without saving/i])
      assert.match(text, line)
    if (way === 'button') {
      await gate(page).locator('.lang-btn').click()
      await gate(page).locator('[role=option][data-lang=es]').click()
      assert.equal(await mode(page), 'starter', 'a language change keeps the card')
      assert.match(await gate(page).innerText(), /Seguir sin guardar/i)
      await gate(page).locator('.lang-btn').click()
      await gate(page).locator('[role=option][data-lang=en]').click()
      await page.clock.runFor(300)
      if (process.env.SCREENSHOT_DIR) {
        await page.screenshot({ path: process.env.SCREENSHOT_DIR + 'starter_signin_390x844.png' })
        await page.setViewportSize({ width: 1280, height: 720 })
        await page.clock.runFor(300)
        await page.screenshot({ path: process.env.SCREENSHOT_DIR + 'starter_signin_1280x720.png' })
      }
      await gate(page).locator('[data-auth=play]').click()
    } else if (way === 'escape') await page.keyboard.press('Escape')
    else await gate(page).locator('#googleButton button').click()
    await gate(page).waitFor({ state: 'hidden' })
    await page.clock.runFor(300)
    await onStageOne(page, 4)
    if (way === 'sign-in') assert.equal((await saved(page)).runOwner, 'fixture-b')
    await page.close()
  }
  // Signed in already: the lobby opens, with no sign-in prompt after Starter.
  let page = await fresh({ signedIn: true })
  assert.equal(await mode(page), 'title')
  await gate(page).locator('[data-auth=play]').click()
  await gate(page).waitFor({ state: 'hidden' })
  await page.clock.runFor(300)
  await clearLast(page)
  await onStageOne(page, 4)
  await page.close()
  // An account with a world score has nothing to practise.
  page = await fresh({ starter: 0, signedIn: true, myScore: 500 })
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('pipi-duck-1')).starter === 3)
  await page.clock.runFor(300)
  await gate(page).locator('[data-auth=play]').click()
  await onStageOne(page, 3)
  await page.close()
  // Skipping shows no card.
  page = await fresh({ starter: 0 })
  await gate(page).locator('[data-auth=play]').click()
  await page.clock.runFor(800)
  await page.locator('#skipStarter').click()
  await page.clock.runFor(300)
  await onStageOne(page, 3)
  await page.close()
  assert.deepEqual(errors, [])
  console.log('PASS Starter sign-in card and accounts')
}

;(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || ['/usr/bin/chromium'].find(require('node:fs').existsSync),
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  })
  try {
    await exercise(browser, false)
    await exercise(browser, true)
    await starterEnd(browser)
  } finally {
    await browser.close()
  }
})().catch(error => { console.error(error); process.exitCode = 1 })
