// npm run build && node --test tests/office-browser.cjs
const test = require('node:test')
const assert = require('node:assert/strict')
const { clash, finish, open, sized, start } = require('./play.cjs')
const { WILD_ORDER } = require('../src/stage-codes.js')

test.before(start)
test.after(finish)

async function furnitureScale(p) {
  const scale = await p.evaluate(() => {
    const { furniture } = window.officePaint
    if (!furniture) return null
    const { canvas, x, y } = furniture
    const box = canvas.getBoundingClientRect()
    return [x * box.width / canvas.width, y * box.height / canvas.height]
  })
  assert.ok(scale, 'the backdrop draws the furniture together')
  assert.ok(Math.abs(scale[0] / scale[1] - 1) < 0.03, `furniture scale on each axis: ${scale}`)
  return scale[1]
}

async function checkStaticBackdrop(p) {
  const { backdrop, scene } = await p.evaluate(async () => {
    const start = { ...window.officePaint }
    for (let frame = 0; frame < 18; frame++) await new Promise(requestAnimationFrame)
    return { backdrop: window.officePaint.backdrop - start.backdrop, scene: window.officePaint.scene - start.scene }
  })
  assert.ok(scene >= 12, `game rendered only ${scene} frames`)
  assert.ok(backdrop < 5, `office image was drawn ${backdrop} times across ${scene} game frames`)
  assert.deepEqual(await clash(p), [])
}

test('Open Plan keeps furniture in proportion at fit, zoom and after a resize', async () => {
  const save = { seed: 170, starter: 3, lang: 'en', sound: false, run: { round: 5, orderVersion: WILD_ORDER } }
  const p = await open('', { opts: sized([360, 642]), save })
  try {
    await p.addInitScript((save) => {
      localStorage.setItem('pipi-duck-1', JSON.stringify(save))
      const ctx = CanvasRenderingContext2D.prototype
      const drawImage = ctx.drawImage
      const clearRect = ctx.clearRect
      const paint = window.officePaint = { backdrop: 0, scene: 0 }
      ctx.clearRect = function (...args) {
        if (this.canvas.id === 'scene') paint.scene++
        return clearRect.apply(this, args)
      }
      ctx.drawImage = function (image, ...args) {
        const result = drawImage.call(this, image, ...args)
        if (this.canvas.id !== 'backdrop' || !image.src?.endsWith('/scenes/room-72.webp')) return result
        const [, sy, sw, sh, dx, , dw, dh] = args.length === 8
          ? args
          : [0, 0, image.naturalWidth, image.naturalHeight, ...args]
        const transform = this.getTransform()
        const center = transform.a * (dx + dw / 2) + transform.e
        // Count each redraw of the main furniture, excluding ceiling and side extensions.
        if (transform.a <= 0 || Math.abs(center - this.canvas.width / 2) > 1 || sy + sh < 1030) return result
        paint.backdrop++
        // The desks and chairs straddle the original wall/floor split.
        if (sy <= 600) {
          paint.furniture = { canvas: this.canvas, x: transform.a * dw / sw, y: transform.d * dh / sh }
        }
        return result
      }
    }, save)
    await p.reload()
    await p.waitForFunction(() => window.officePaint.backdrop > 0, null, { timeout: 5000 })
    await checkStaticBackdrop(p)

    const fit = await furnitureScale(p)
    // A desk spans about 160 source pixels and sits behind the 84 CSS pixel player.
    const desk = fit * 160
    assert.ok(desk >= 22 && desk <= 40, `fit desk height: ${desk}px`)

    await p.getByRole('button', { name: 'Zoom in' }).click()
    await checkStaticBackdrop(p)
    const zoomed = await furnitureScale(p)
    assert.ok(Math.abs(zoomed / fit - 1.15) < 0.04, `zoomed furniture scale relative to fit: ${zoomed / fit}`)

    await p.setViewportSize({ width: 390, height: 844 })
    await checkStaticBackdrop(p)
    const resized = await furnitureScale(p)
    assert.ok(resized > zoomed, `furniture scale after resizing: ${resized}, previously ${zoomed}`)
  } finally {
    await p.context().close()
  }
})
