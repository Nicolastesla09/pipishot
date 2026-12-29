// npm run build && CHROME_BIN=/usr/bin/chromium node --test tests/camera-browser.cjs
const test = require('node:test')
const assert = require('node:assert/strict')
const { clash, finish, open, sized, start } = require('./play.cjs')

test.before(start)
test.after(finish)

const save = { seed: 145, starter: 3, sound: false, lang: 'en', run: { orderVersion: 2, day: '2026-01-01' } }

async function openCamera(size, round = 0) {
  const p = await open('', { opts: sized(size), save: { ...save, run: { ...save.run, round } }, more: { reducedMotion: 'reduce' } })
  await p.evaluate(() => {
    const scene = document.querySelector('#scene').getContext('2d')
    const draw = scene.drawImage
    scene.drawImage = function (image, ...args) {
      if (image.width === 620 && image.height === 600 && args.length === 4) {
        const [left, top, , height] = args
        const unit = height / 2.4
        window.actorBox = { x: left + unit * 2 - innerWidth / 2, foot: top + height, unit }
      }
      return draw.call(this, image, ...args)
    }
  })
  return p
}

async function actorBox(p) {
  await p.waitForFunction(() => !!window.actorBox)
  return p.evaluate(async () => {
    for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame)
    return window.actorBox
  })
}

test('the arcade arena stays centered through ultrawide resize, zoom and Fit', async () => {
  const p = await openCamera([1920, 1080])
  try {
    const at16x9 = await actorBox(p)
    await p.setViewportSize({ width: 2560, height: 1080 })
    const wide = await actorBox(p)
    assert.ok(Math.abs(wide.unit / at16x9.unit - 1) < 0.04)
    assert.ok(Math.abs(wide.x / at16x9.x - 1) < 0.04)
    const controls = await p.locator('.controls').boundingBox()
    assert.ok(controls.width <= 960)
    assert.ok(Math.abs(controls.x + controls.width / 2 - 1280) < 1)
    const header = await p.locator('#field header').boundingBox()
    assert.ok(header.x >= 320 && header.x + header.width <= 2240)
    assert.deepEqual(await clash(p), [])

    await p.getByRole('button', { name: 'Zoom in' }).click()
    const zoom = await actorBox(p)
    assert.ok(Math.abs(zoom.unit / wide.unit - 1.15) < 0.01)
    await p.getByRole('button', { name: 'Fit' }).click()
    assert.deepEqual(await actorBox(p), wide)
  } finally {
    await p.context().close()
  }
})

test('a changing warning sign does not shift the phone camera before or after rotation', async () => {
  const p = await openCamera([390, 844], 2)
  try {
    for (const [width, height] of [[390, 844], [844, 390]]) {
      await p.setViewportSize({ width, height })
      const fit = await actorBox(p)
      await p.locator('#sign').evaluate(sign => {
        sign.querySelector('span').textContent = 'Warning text wraps onto a second line'
        sign.style.width = '142px'
        sign.hidden = false
      })
      assert.deepEqual(await actorBox(p), fit)
      await p.locator('#sign').evaluate(sign => { sign.hidden = true })
      assert.deepEqual(await actorBox(p), fit)
      await p.getByRole('button', { name: 'Fit' }).click()
      assert.deepEqual(await actorBox(p), fit)
      assert.ok(fit.unit > 0 && fit.foot < height)
      assert.deepEqual(await clash(p), [])
    }
  } finally {
    await p.context().close()
  }
})
