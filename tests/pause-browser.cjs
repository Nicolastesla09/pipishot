// Run after npm run build with node --test tests/pause-browser.cjs.
const test = require('node:test')
const assert = require('node:assert/strict')
const { dir, finish, open, press, screen, sized, spill, start } = require('./play.cjs')
const shot = dir('pause')
const save = { seed: 145, starter: 3, name: 'SNL', bestScore: 25308, lang: 'en', sound: false,
  run: { orderVersion: 9, day: '2026-01-01', round: 0, score: 700 } }

test.before(start)
test.after(finish)

test('pause puts the player first and all four play choices in view', async () => {
  for (const [width, height, lang] of [[320, 568, 'es'], [360, 640, 'en'], [568, 320, 'pt'], [844, 390, 'ja'], [1280, 720, 'id']]) {
    const p = await open('', { opts: sized([width, height]), save: { ...save, lang } })
    await p.route('**/api/**', r => r.fulfill({ json: { rank: 2, total: 4, top: [], myScore: 25308 } }))
    await p.locator('#pause').click()
    await p.locator('.campaign-head #pauseWorldRank').filter({ hasText: '#2 / 4' }).waitFor()
    assert.match(await p.locator('#panel > :first-child').innerText(), /SNL/)
    assert.equal(await p.locator('.stage-info, #panel [data-action=install]').count(), 0)
    const buttons = await p.locator('.menu-more button').evaluateAll(els => els.map(el => {
      const rect = el.getBoundingClientRect()
      return { action: el.dataset.action, background: getComputedStyle(el).backgroundImage,
        visible: rect.height >= 44 && rect.top >= 0 && rect.bottom <= innerHeight }
    }))
    assert.deepEqual(buttons.map(b => b.action), ['challenge', 'silent', 'lobby', 'modes'])
    assert.ok(buttons.every(b => b.visible), JSON.stringify(buttons))
    assert.equal(new Set(buttons.map(b => b.background)).size, 4)
    assert.deepEqual(await spill(p), [], lang)
    await shot(p, lang + '-' + width)
    await press(p, 'resume')
    assert.equal(await screen(p), '')
    await p.context().close()
  }
})

test('the invite displays a shared result without applying it to the receiving player', async () => {
  const p = await open('?play=s-7-0-1k7mav&pts=1383&hit=83', { opts: sized([360, 640]), save })
  for (let i = 0; i < 2; i++) {
    if (i) await p.reload()
    assert.equal(await screen(p), 'met')
    assert.equal(await p.locator('.met .trial-name').textContent(), 'Stage 1 · Storm Cargo Port')
    assert.equal(await p.locator('.met .stage-target strong').textContent(), '1,383 pts · 83%')
    assert.deepEqual(await spill(p), [])
  }
  const scene = p.locator('.met .stage-scene')
  assert.equal(await scene.getAttribute('src'), '/challenge-scenes/31.jpg')
  assert.deepEqual(await scene.evaluate(img => [img.naturalWidth, img.naturalHeight]), [1200, 630])
  assert.ok(await scene.isVisible())
  await shot(p, 'storm-invite')
  await press(p, 'dare-accept')
  assert.equal(await screen(p), '')
  await p.keyboard.press('Escape')
  await press(p, 'leave-silent')
  assert.equal(new URL(p.url()).search, '')
  const own = await p.evaluate(() => JSON.parse(localStorage.getItem('pipi-duck-1')))
  assert.equal(own.bestScore, save.bestScore)
  assert.equal(own.run.score, save.run.score)
  await p.context().close()
})

test('the shared office uses the same red-tiled room as the playable stage', async () => {
  const p = await open('?play=s-9-2-fveb79-20261227&hit=46', { opts: sized([384, 700]), save })
  const scene = p.locator('.met .stage-scene')
  await scene.evaluate(img => img.decode())
  assert.equal(await scene.getAttribute('src'), '/challenge-scenes/w4.jpg')
  assert.equal(await p.locator('.stage-target strong').innerText(), '46%')
  assert.deepEqual(await spill(p), [])
  await shot(p, 'office-invite')
  await press(p, 'dare-accept')
  await p.waitForFunction(() => performance.getEntriesByType('resource').some(r => r.name.endsWith('/scenes/wc-4.webp')))
  await shot(p, 'office-stage')
  await p.context().close()
})

test('campaign dare keeps the sender kit and sends a percentage rematch on the same stage', async () => {
  const code = 's-11-0-6qp7sj-p14cccc-q3cbx3so'
  const p = await open('?play=' + code + '&hit=12', { opts:sized([360,640]), save })
  await p.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async text => { window.lastCopy = text } } }))
  await press(p, 'dare-accept')
  assert.match(await p.locator('#support').innerText(), /4/)
  assert.ok(!await p.locator('#wcSign').isVisible())
  await p.locator('#power').fill('76')
  await p.locator('#power').blur()
  await p.keyboard.down('Space')
  await p.locator('.matchup').waitFor()
  await p.keyboard.up('Space')
  const values = await p.locator('.matchup dd').allTextContents()
  assert.equal(values[1], '12%')
  assert.match(values[2], /58% ✓/)
  assert.ok(parseInt(values[0]) >= 58)
  await p.waitForTimeout(700)
  await shot(p, 'campaign-reply')
  assert.deepEqual(await spill(p), [])
  assert.equal(await p.locator('.result-actions .big').getAttribute('data-action'), 'challenge')
  await press(p, 'challenge')
  await press(p, 'dare-copy')
  const text = await p.evaluate(() => window.lastCopy)
  assert.ok(text.includes(values[0]), text)
  const reply = new URL(text.split('\n').at(-1))
  assert.equal(reply.searchParams.get('play'), code)
  assert.equal(reply.searchParams.get('hit'), String(parseInt(values[0])))
  assert.match(reply.searchParams.get('frame'), /^[a-z2-7]{12}$/)
  await p.context().close()
})

test('Turbine Hall renders the pest round for both players and shares from one compact row', async () => {
  const opts = sized([360,640])
  const p = await open('', { opts, save: { ...save, seed: parseInt('ixlc1b',36),
    run: { ...save.run, orderVersion: 11, round: 3 } } })
  await p.evaluate(() => {
    navigator.share = async data => { window.shared = data }
    Object.defineProperty(navigator.clipboard, 'writeText', { value: t => { window.copied = t } })
  })
  await p.locator('#pause').click()
  await press(p, 'challenge')
  // A newly reconstructed turn has no display scale until its first draw.
  // Verify the white urinal is actually painted between the player and wall.
  const checkFixture = async page => {
    const bright = await page.locator('canvas.stage-scene').evaluate(canvas => {
      const { width: w, height: h } = canvas
      const pixels = canvas.getContext('2d').getImageData(w * .65, h * .64, w * .19, h * .25).data
      let count = 0
      for (let i = 0; i < pixels.length; i += 4)
        if (pixels[i] > 175 && pixels[i+1] > 175 && pixels[i+2] > 175) count++
      return count
    })
    assert.ok(bright > 300, 'missing urinal in challenge frame')
  }
  await checkFixture(p)
  await p.waitForTimeout(350)
  assert.deepEqual(await spill(p), [])
  assert.ok(await p.locator('.dare-actions').evaluate(row => {
    const [a, b] = [...row.children].map(el => el.getBoundingClientRect())
    return a.height >= 44 && b.height >= 44 && a.top === b.top && a.right <= b.left
  }))
  await shot(p, 'pest-outgoing')
  await press(p, 'dare-share')
  await press(p, 'dare-copy')
  const [link, copied] = await p.evaluate(() => [window.shared, window.copied])
  assert.equal(copied, link.text + '\n' + link.url)
  assert.equal(new URL(link.url).searchParams.get('scene'), 'p38')
  await press(p, 'replay-close')
  await press(p, 'resume')
  assert.equal(await screen(p), '')
  await p.context().close()

  const friend = await open(new URL(link.url).search, { opts, save })
  await checkFixture(friend)
  await friend.waitForTimeout(1400)
  await shot(friend, 'pest-incoming')
  assert.deepEqual(await spill(friend), [])
  await press(friend, 'dare-accept')
  assert.equal(await screen(friend), '')
  await friend.context().close()
})

test('Tower Service Walk shares its own canvas, not another deal in room 28', async () => {
  const code = 's-12-3-rc0fsc-p33zccc-q2fuaf2b'
  const p = await open('?play=' + code + '&hit=59&scene=p28', { opts: sized([360, 640]), save })
  await p.locator('canvas.stage-scene').waitFor()
  assert.match(await p.locator('.met .trial-name').innerText(), /Tower Service Walk/)
  assert.equal(await p.locator('.stage-target strong').innerText(), '59%')
  await p.locator('#launch').waitFor({ state: 'detached' })
  await shot(p, 'tower-original')
  await press(p, 'dare-accept')
  await shot(p, 'tower-playing')
  await p.locator('#power').fill('10')
  await p.locator('#power').blur()
  await p.keyboard.down('Space')
  await p.locator('.matchup').waitFor()
  await p.keyboard.up('Space')
  await press(p, 'challenge')
  await press(p, 'dare-copy')
  const link = new URL((await p.evaluate(() => window.copied)).split('\n').at(-1))
  assert.equal(link.searchParams.get('play'), code)
  const id = link.searchParams.get('frame')
  assert.match(id, /^[a-z2-7]{12}$/)
  const friend = await open(link.search, { opts: sized([390, 844]), save: { ...save, seed: 11 } })
  const og = await friend.locator('meta[property="og:image"]').getAttribute('content')
  assert.equal(og, link.origin + '/api/stage-frame?play=' + code + '&id=' + id)
  assert.equal(await friend.locator('meta[name="twitter:image"]').getAttribute('content'), og)
  const jpeg = await fetch(og)
  assert.equal(jpeg.status, 200)
  assert.equal(jpeg.headers.get('content-type'), 'image/jpeg')
  const other = og.replace('rc0fsc', 'rc0fsd')
  assert.equal((await fetch(other)).status, 404, 'another deal must not borrow the photo')
  const error = await p.locator('canvas.stage-scene').evaluate(async (canvas, url) => {
    const image = new Image()
    image.src = url
    await image.decode()
    const copy = document.createElement('canvas')
    copy.width = image.naturalWidth
    copy.height = image.naturalHeight
    const ctx = copy.getContext('2d')
    ctx.drawImage(image, 0, 0)
    const a = canvas.getContext('2d').getImageData(0, 0, 1200, 630).data
    const b = ctx.getImageData(0, 0, 1200, 630).data
    let diff = 0
    for (let i = 0; i < a.length; i++) diff += Math.abs(a[i] - b[i])
    return diff / a.length
  }, og)
  assert.ok(error < 4, 'OG must match the sender canvas within JPEG tolerance: ' + error)
  await friend.locator('canvas.stage-scene').waitFor()
  await friend.locator('#launch').waitFor({ state: 'detached' })
  await shot(friend, 'tower-return')
  await friend.context().close()
  await p.context().close()
})
