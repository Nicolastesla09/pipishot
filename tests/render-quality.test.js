import test from 'node:test'
import assert from 'node:assert/strict'
import { RENDER_QUALITY, renderDpr, renderGovernor } from '../src/render-quality.js'
import { aimForecaster } from '../src/aim-forecast.js'
import { predict } from '../src/physics.js'
import { bodyCollider } from '../src/rig.js'
import { Game } from '../src/game.js'

function clock() {
  const governor = renderGovernor()
  let now = 0
  return {
    run(ms, intervals, blocked = false) {
      const tiers = []
      const end = now + ms
      for (let i = 0; now < end; i++) {
        const previous = now
        now += intervals[i % intervals.length]
        const tier = governor.sample(now, previous, blocked)
        if (tier !== undefined) tiers.push(tier)
      }
      return tiers
    },
    pause(ms) {
      now += ms
    },
  }
}

test('render tiers reduce scene pixels at native DPR 1 and on a high-DPI screen', () => {
  assert.deepEqual(RENDER_QUALITY.map(q => q.particles), [1, 0.75, 0.5])
  for (const [width, height, device] of [[2560, 1080, 1], [1920, 1080, 2.5]]) {
    const densities = RENDER_QUALITY.map(q => {
      const dpr = renderDpr(width, height, device, q.dpr, q.pixels)
      assert.ok(width * height * dpr ** 2 <= q.pixels + 0.001)
      return dpr
    })
    assert.ok(densities[0] > densities[1] && densities[1] > densities[2])
  }
  assert.equal(renderDpr(390, 844, 1, RENDER_QUALITY[0].dpr, RENDER_QUALITY[0].pixels), 1)
})

test('consistent low refresh does not reduce rendering quality', () => {
  const frame = clock()
  assert.deepEqual(frame.run(15000, [33, 34, 33, 35]), [])
  assert.deepEqual(frame.run(15000, [25, 25, 26]), [])
  assert.deepEqual(frame.run(15000, [16, 17, 17]), [])
})

const slow = [16, 16, 17, 33, 17, 50]
const smooth = [16, 17, 17]
test('the governor steps down, then recovers one level for each ten smooth seconds', () => {
  const frame = clock()
  assert.deepEqual(frame.run(3100, slow), [1])
  assert.deepEqual(frame.run(3100, slow), [2])
  assert.deepEqual(frame.run(9900, smooth), [])
  assert.deepEqual(frame.run(1600, smooth), [1])
  assert.deepEqual(frame.run(9900, smooth), [])
  assert.deepEqual(frame.run(1600, smooth), [0])
})

test('resizing and pausing interrupt measurement, and failed upgrades back off', () => {
  const frame = clock()
  assert.deepEqual(frame.run(1900, slow), [])
  frame.pause(1000)
  assert.deepEqual(frame.run(1900, slow), [])
  assert.deepEqual(frame.run(2000, slow, true), [])
  assert.deepEqual(frame.run(3100, slow), [1])
  assert.deepEqual(frame.run(11500, smooth), [0])
  assert.deepEqual(frame.run(3100, slow), [1])
  assert.deepEqual(frame.run(19500, smooth), [])
  assert.deepEqual(frame.run(2000, smooth), [0])
})

const plain = { x: 8, room: 0, weather: 'calm', scale: 1, goals: [1, 2, 3] }
function withLevel(level) {
  const game = new Game(0)
  game.level = { ...level }
  return game
}
function expected(g) {
  return predict(g.level, g.time, g.angle, g.power, g.stamina, bodyCollider(g),
    g.activeSwayScale ?? g.evolution?.swayScale ?? 1, g.activeSpeedBuff ?? 1, g.activeWindShield ?? 1)
}

test('steady trajectories are reusable until their actual launch inputs change', () => {
  const g = withLevel(plain)
  const aim = aimForecaster()
  g.angle = 48
  g.power = 85
  const a = aim(g)
  assert.deepEqual(a, expected(g))
  g.time += 1
  assert.equal(aim(g), a)
  g.level.windShift = 1
  assert.notEqual(aim(g), a)
  assert.deepEqual(aim(g), expected(g))
  g.buffUntil = g.time + 1
  g.speedBuff = 1.1
  assert.deepEqual(aim(g), expected(g))
})

test('moving targets and shots near the changing body pose still use the current tick', () => {
  const aim = aimForecaster()
  for (const [level, angle] of [[{ ...plain, move: 0.5, rate: 0.8 }, 50], [plain, 155]]) {
    const g = withLevel(level)
    g.angle = angle
    let previous
    for (const time of [0, 0.2, 0.6]) {
      g.time = time
      const result = aim(g)
      assert.notEqual(result, previous)
      assert.deepEqual(result, expected(g))
      previous = result
    }
  }
})

test('storm particle counts scale while the lightning flash is retained', async () => {
  const { foregroundWeather } = await import('../src/room.js')
  const m = { w: 1280, h: 720, ground: 600 }
  for (const [q, droplets] of [[0, 96], [1, 72], [2, 48]]) {
    const paths = []
    const flashes = []
    let lines
    const c = {
      beginPath() { lines = 0 },
      moveTo() {},
      lineTo() { lines++ },
      stroke() { paths.push(lines) },
      fillRect() { flashes.push(this.fillStyle) },
      save() {},
      restore() {},
    }
    foregroundWeather({ c }, m, 4.32, { weather: 'storm' }, RENDER_QUALITY[q].particles)
    assert.equal(paths[0] + paths[1], droplets)
    assert.ok(paths[2] > 0)
    assert.equal(flashes.length, 1)
  }
})

test('frost and sand are painted once with the room, away from the moving layer', async () => {
  const { foregroundWeather, weatherTint } = await import('../src/room.js')
  for (const weather of ['cold', 'sandstorm']) {
    let fills = 0
    const gradient = { addColorStop() {} }
    const ctx = {
      createRadialGradient: () => gradient,
      createLinearGradient: () => gradient,
      fillRect() { fills++ },
    }
    weatherTint(ctx, 1920, 1080, weather)
    assert.equal(ctx.fillStyle, gradient)
    assert.equal(fills, 1)
    foregroundWeather({ c: ctx }, { w: 1920, h: 1080, ground: 870 }, 1, { weather })
    assert.equal(fills, 1)
  }
})
