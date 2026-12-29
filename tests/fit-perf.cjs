// Run against a regular build. Use DIST to compare builds and SOAK_SECONDS=1800 for endurance.
const { start, finish, open, sized, clash } = require('./play.cjs')
const assert = require('node:assert/strict')
const { WILD_ORDER } = require('../src/stage-codes.js')

const scene = (size) => open('', {
  opts: sized(size),
  save: { seed: 41, starter: 3, lang: 'en', sound: false, run: { round: 7, orderVersion: WILD_ORDER } },
})

async function sample(p, ms) {
  return p.evaluate(ms => new Promise(resolve => {
    const intervals = []
    const canvas = document.getElementById('scene')
    const sizes = new Set()
    let first, prev
    function frame(t) {
      first ??= t
      if (prev != null) intervals.push(t - prev)
      sizes.add(canvas.width + 'x' + canvas.height)
      prev = t
      if (t - first < ms) return requestAnimationFrame(frame)
      intervals.sort((a, b) => a - b)
      const percentile = q => +intervals[Math.floor(q * intervals.length)].toFixed(1)
      resolve({ frames: intervals.length, median: percentile(0.5), p95: percentile(0.95),
        over40ms: intervals.filter(v => v > 40).length, buffers: [...sizes] })
    }
    requestAnimationFrame(frame)
  }), ms)
}

async function run(size, soak) {
  const p = await scene(size)
  try {
    const box = await p.locator('#fire').boundingBox()
    await p.mouse.move(box.x + 12, box.y + 12)
    await p.waitForTimeout(2300)
    assert.deepEqual(await clash(p), [])
    if (!soak) {
      const water = async () => Number(await p.locator('#tank').getAttribute('aria-valuenow'))
      const initial = await water()
      await p.mouse.down()
      console.log(size, await sample(p, 3900))
      await p.mouse.up()
      assert.ok(await water() < initial, 'benchmark must actually fire')
      return
    }
    const cdp = await p.context().newCDPSession(p)
    await p.evaluate(() => {
      const c = document.getElementById('scene').getContext('2d')
      const clear = c.clearRect
      window.paints = 0
      c.clearRect = function (...args) {
        window.paints++
        return clear.apply(this, args)
      }
    })
    const start = Date.now()
    for (let pass = 0; Date.now() - start < soak * 1000; pass++) {
      await p.locator('#angle').fill(String(36 + pass % 44))
      const paints = await p.evaluate(() => window.paints)
      const result = await sample(p, 10000)
      assert.ok((await p.evaluate(() => window.paints)) - paints >= result.frames * 0.85, 'game keeps rendering')
      if (pass % 6 === 0 || Date.now() - start >= soak * 1000) {
        await cdp.send('HeapProfiler.collectGarbage')
        const { usedSize } = await cdp.send('Runtime.getHeapUsage')
        const { nodes } = await cdp.send('Memory.getDOMCounters')
        console.log(JSON.stringify({ seconds: Math.round((Date.now() - start) / 1000), usedSize, nodes, ...result }))
      }
      assert.ok(await p.locator('#fire').isVisible(), 'stage stayed open')
    }
  } finally {
    await p.context().close()
  }
}

async function bench() {
  await start()
  const soak = Number(process.env.SOAK_SECONDS)
  if (soak > 0) return run([360, 640], soak)
  for (const size of [[360, 640], [1366, 768], [2560, 1080]]) await run(size)
}
bench().finally(finish).catch(e => { console.error(e); process.exit(1) })
