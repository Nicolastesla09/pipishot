import test from 'node:test'
import assert from 'node:assert/strict'
import { FIXTURES, MATERIALS, fixtureOf, impact, impactNumbers, splashShare, criticalAngle } from '../src/fixtures.js'
import { STEP, TANK, launch, fly, predict, catchShare, dimsOf } from '../src/physics.js'
import { Game } from '../src/game.js'
import { mopLimit } from '../src/mop.js'
import { levelAt } from '../src/levels.js'
import { fixtureName, FIXTURE_NAMES } from '../src/i18n.js'
import { play } from './bot.js'

const IDS = ['cornucopia', 'nautilus', 'trough', 'waterfall', 'gramophone', 'ice', 'tyre', 'haybale', 'gargoyle', 'well', 'treetrunk', 'cauldron']
const URINAL_IDS = ['eggurinal', 'tallurinal', 'hoodurinal']
const seeded = (seed = 1) => () => ((seed = (Math.imul(seed, 48271) >>> 0) % 0x7fffffff) / 0x7fffffff)
const RAD = Math.PI / 180
// A hit at `angle` degrees to a floor, at `speed` world units/s.
const hitAt = (angle, speed = 7) => impactNumbers(speed * Math.cos(angle * RAD), -speed * Math.sin(angle * RAD), 0, 1)
// The share of a parcel that a material keeps at once: what soaks in and what does not splash.
const held = (mat, angle, speed) => {
  const m = MATERIALS[mat]
  return 1 - (1 - m.absorb) * splashShare(hitAt(angle, speed), m)
}
const stage = (id, extra = {}) => ({ x: 9.3, weather: 'calm', fixture: id, ...extra })
function game(id, angle, opts = {}) {
  const g = new Game(0, false, null, { fixture: id, rand: seeded(7), ...opts })
  g.angle = angle
  g.level.goals = [100, 100, 100]
  return g
}
function empty(g) {
  g.tap(true)
  for (let i = 0; i < 9000 && !g.ended; i++) g.step()
  return g
}

test('twelve fixtures plus three curved urinals, each with a closed and sane profile and a name in every language', () => {
  assert.deepEqual(FIXTURES.map((f) => f.id), [...IDS, ...URINAL_IDS])
  for (const f of FIXTURES) {
    assert.ok(MATERIALS[f.material], f.id)
    for (const run of [f.inner, f.outer]) {
      assert.deepEqual(run[0], f.mouth[0], f.id + ' front lip')
      assert.deepEqual(run.at(-1), f.mouth[1], f.id + ' back lip')
      for (let i = 0; i < run.length; i++) {
        const [x, y] = run[i]
        assert.ok(x >= -0.7 && x <= 0.8 && y >= 0 && y <= 2, `${f.id} point ${x},${y}`)
        if (i) assert.ok(Math.hypot(x - run[i - 1][0], y - run[i - 1][1]) > 0.02, f.id + ' zero segment')
      }
    }
    assert.ok(Math.min(...f.outer.map((p) => p[1])) === 0, f.id + ' stands on the floor')
    assert.ok(Math.hypot(f.mouth[1][0] - f.mouth[0][0], f.mouth[1][1] - f.mouth[0][1]) > 0.4, f.id + ' mouth')
    assert.ok(f.sump[1] > 0 && f.sump[1] < f.top)
    for (const lang of Object.keys(FIXTURE_NAMES)) assert.ok(fixtureName(f.id, lang), f.id + ' ' + lang)
  }
})

test('nothing splashes below the critical angle; above it the share rises with angle and speed', () => {
  const porcelain = MATERIALS.porcelain
  assert.ok(Math.abs(criticalAngle(porcelain) / RAD - 30) < 0.2)
  for (const angle of [5, 15, 25, 29]) assert.equal(splashShare(hitAt(angle), porcelain), 0, angle + ' deg')
  let last = 0
  for (let angle = 34; angle <= 90; angle += 4) {
    const s = splashShare(hitAt(angle), porcelain)
    assert.ok(s >= last, angle + ' deg')
    last = s
  }
  assert.ok(last > 0.4)
  assert.ok(splashShare(hitAt(60, 9), porcelain) > splashShare(hitAt(60, 4), porcelain))
  // A rough surface gives way sooner.
  assert.ok(criticalAngle(MATERIALS.stone) < criticalAngle(porcelain))
  assert.ok(splashShare(hitAt(27), MATERIALS.stone) > 0)
  // Water on the surface cushions a slanting hit and throws a taller crown from a steep one.
  assert.ok(splashShare(hitAt(40), porcelain, true) < splashShare(hitAt(40), porcelain, false))
  assert.ok(splashShare(hitAt(85), porcelain, true) > splashShare(hitAt(85), porcelain, false))
})

test('for a square hit steel loses more than porcelain, and porcelain more than straw', () => {
  const lost = (mat) => 1 - held(mat, 90, 7)
  assert.ok(lost('steel') > lost('porcelain') && lost('porcelain') > lost('straw'), [lost('steel'), lost('porcelain'), lost('straw')].join())
  assert.ok(lost('straw') < 0.05)
})

test('the share kept never grows as the hit gets steeper or faster', () => {
  for (const mat of Object.keys(MATERIALS)) {
    for (const speed of [4, 7, 10]) {
      let last = 1
      for (let angle = 0; angle <= 90; angle += 3) {
        const kept = held(mat, angle, speed)
        assert.ok(kept <= last + 1e-9, `${mat} ${speed} ${angle}`)
        last = kept
      }
    }
    for (let speed = 3; speed < 12; speed++) assert.ok(held(mat, 60, speed + 1) <= held(mat, 60, speed) + 1e-9, mat)
  }
})

test('one impact shares out all of the parcel, into at most four drops that leave the wall', () => {
  const rand = seeded(3)
  for (const mat of Object.values(MATERIALS)) {
    for (let angle = 0; angle <= 90; angle += 10) {
      for (const speed of [2, 7, 11]) {
        const v = [speed * Math.cos(angle * RAD), -speed * Math.sin(angle * RAD)]
        const out = impact(v[0], v[1], 0, 1, mat, rand)
        const flown = out.drops.reduce((a, d) => a + d.share, 0)
        assert.ok(Math.abs(out.absorbed + out.film + flown - 1) < 1e-9)
        assert.ok(out.film >= 0 && out.drops.length <= 4)
        for (const d of out.drops) assert.ok(d.vy > 0 && Math.hypot(d.vx, d.vy) < speed)
      }
    }
  }
})

test('a stage conserves every drop: caught, soaked in and lost add up to what was emitted', () => {
  for (const id of IDS) {
    for (const angle of [33, 45, 56]) {
      const g = empty(game(id, angle))
      assert.ok(g.ended && !g.drops.length && !g.spray.length, id)
      const { absorbed, film, lost } = g.tally
      assert.ok(Math.abs(absorbed + film + lost - TANK) < 1e-6, `${id} ${angle}: ${absorbed + film + lost}`)
      assert.ok(Math.abs(g.hits - (absorbed + film)) < 1e-6, `${id} ${angle}: ${g.hits}`)
    }
  }
})

test('a seeded stage plays out the same twice', () => {
  for (const id of ['trough', 'gargoyle', 'well']) {
    const run = () => {
      const g = empty(game(id, 47))
      return [g.hits, g.tally, g.wetSpots.length, g.time]
    }
    assert.deepEqual(run(), run())
  }
})

test('the guide ends where the live main drop first touches the fixture', () => {
  for (const id of IDS) {
    const level = stage(id)
    const guide = predict(level, 0, 46, 68, 104)
    const d = launch(46, 68, 104, 0, level, 0)
    let hit
    for (let i = 0, t = 0; !hit && i < 540; i++, t += STEP) hit = fly(d, level, t)
    assert.equal(hit.type, guide.type, id)
    assert.ok(Math.hypot(d.x - guide.path.at(-1).x, d.y - guide.path.at(-1).y) < 1e-9, id)
  }
})

test('a fixture stage has no lid and no sliding, and life-size stages keep their own target', () => {
  const index = [...Array(200).keys()].find((i) => levelAt(i).move && !levelAt(i).reality)
  const g = new Game(index, false, null, { fixture: 'trough' })
  assert.equal(g.level.fixture, 'trough')
  assert.equal(g.level.move, undefined)
  assert.equal(g.level.lid, undefined)
  assert.equal(dimsOf(g.level).floor, fixtureOf('trough').sump[1])
  assert.ok(mopLimit({ ...g.level, wall: undefined, scale: 1 }) <= g.level.x + fixtureOf('trough').minX)
  const boss = [...Array(30).keys()].find((i) => levelAt(i).reality)
  assert.equal(new Game(boss, false, null, { fixture: 'trough' }).level.fixture, undefined)
  assert.equal(new Game(0, false, null, { fixture: 'nothing' }).level.fixture, undefined)
})

test('a drop on the outside is a miss and never leaks in', () => {
  const g = game('cauldron', 45, { rand: () => 0 })
  const d = { x: g.level.x - 0.75, y: 0.5, vx: 90, vy: 0, age: 0, id: 1 }
  const hit = fly(d, g.level, 0)
  assert.equal(hit.type, 'rim')
  g.splash(d, hit)
  assert.equal(g.hits, 0)
  assert.equal(g.tally.lost, 1)
})

// The clearability table: best share, the angle window that passes 65% at power 68, and the share kept
// by the squarest tenth of the hits, over the usual distances. The classic toilet is the yardstick.
const SQUARE_HIT = {
  trough: [0.6, 0.68], cauldron: [0.62, 0.7], ice: [0.65, 0.75], tyre: [0.65, 0.75], well: [0.72, 0.8],
  gramophone: [0.72, 0.8], gargoyle: [0.72, 0.82], waterfall: [0.78, 0.86], treetrunk: [0.85, 0.92],
  haybale: [0.95, 1], cornucopia: [0.97, 1], nautilus: [0.97, 1],
}
const DISTANCES = [9, 9.3, 9.5]
function scan(id) {
  let window = 0,
    best = 0
  const hits = []
  for (const x of DISTANCES) {
    const level = stage(id, { x })
    for (let angle = 20; angle <= 70; angle += 0.5) {
      let share = 0,
        theta = 0
      for (let k = 1; k <= 4; k++) {
        const shot = catchShare(level, 0, angle, 68, 104, seeded(k * 7919 + angle * 8))
        share += shot.share / 4
        theta = shot.theta
      }
      if (share >= 0.65) window += 0.5 / DISTANCES.length
      best = Math.max(best, share)
      if (share > 0) hits.push({ theta, share })
    }
  }
  hits.sort((a, b) => b.theta - a.theta)
  const squarest = hits.slice(0, Math.max(6, Math.round(hits.length / 10)))
  return { window, best, square: squarest.reduce((sum, h) => sum + h.share, 0) / squarest.length }
}
function classicWindow() {
  let window = 0
  for (const x of DISTANCES)
    for (let angle = 20; angle <= 70; angle += 0.5)
      if (predict({ x, weather: 'calm' }, 0, angle, 68, 104).type === 'water') window += 0.5 / DISTANCES.length
  return window
}

test('every fixture is as forgiving as the classic toilet, give or take 35%', () => {
  const classic = classicWindow()
  console.log(`# classic toilet window ${classic.toFixed(1)} deg`)
  for (const id of IDS) {
    const { window, best, square } = scan(id)
    console.log(`# ${id.padEnd(11)} best ${(best * 100).toFixed(0)}%  window ${window.toFixed(1)} deg (${((window / classic - 1) * 100).toFixed(0)}%)  square ${(square * 100).toFixed(0)}%`)
    assert.ok(best >= 0.98, id + ' best ' + best)
    assert.ok(Math.abs(window / classic - 1) <= 0.35, `${id} window ${window} vs ${classic}`)
    const [low, high] = SQUARE_HIT[id]
    assert.ok(square >= low && square <= high, `${id} keeps ${square} of a square hit`)
  }
})

const LAYOUTS = [
  ['calm, near', { x: 9 }],
  ['calm, far', { x: 9.5 }],
  ['tail wind', { x: 9.3, weather: 'wind', wind: 2, gust: 0.8, gustRate: 1.4 }],
  ['head wind', { x: 9.3, weather: 'wind', wind: -2, gust: 0.8, gustRate: 1.4 }],
]
for (const id of IDS) {
  test(`the bot clears ${id} at 65% on calm and breezy layouts`, () => {
    for (const [label, layout] of LAYOUTS) {
      const g = new Game(0, false, null, { fixture: id, rand: seeded(11) })
      Object.assign(g.level, { weather: 'calm', wind: 0, gust: 0, bumpers: undefined, wall: undefined, lift: 0 }, layout)
      g.level.goals = [65, 65, 65]
      play(g)
      assert.ok(g.ended && g.accuracy >= 65, `${label}: ${g.accuracy}%`)
    }
  })
}

test('three curved urinals conserve drops, match predict(), are narrower than classic toilet, and stay clearable', () => {
  const classic = classicWindow()
  for (const id of URINAL_IDS) {
    const f = fixtureOf(id)
    assert.ok(f && f.urinal === true && f.material === 'urinal', id)
    // Conservation of mass
    for (const angle of [33, 45, 56]) {
      const g = empty(game(id, angle))
      assert.ok(g.ended && !g.drops.length && !g.spray.length, id)
      const { absorbed, film, lost } = g.tally
      assert.ok(Math.abs(absorbed + film + lost - TANK) < 1e-6, `${id} ${angle}: ${absorbed + film + lost}`)
      assert.ok(Math.abs(g.hits - (absorbed + film)) < 1e-6, `${id} ${angle}: ${g.hits}`)
    }
    // Guide matches live first contact
    const level = stage(id)
    const guide = predict(level, 0, 46, 68, 104)
    const d = launch(46, 68, 104, 0, level, 0)
    let hit
    for (let i = 0, t = 0; !hit && i < 540; i++, t += STEP) hit = fly(d, level, t)
    assert.equal(hit.type, guide.type, id)
    assert.ok(Math.hypot(d.x - guide.path.at(-1).x, d.y - guide.path.at(-1).y) < 1e-9, id)
    // Harder than classic toilet yet fair
    const { window, best, square } = scan(id)
    console.log(`# ${id.padEnd(11)} best ${(best * 100).toFixed(0)}%  window ${window.toFixed(1)} deg (${((window / classic - 1) * 100).toFixed(0)}%)  square ${(square * 100).toFixed(0)}%`)
    assert.ok(best >= 0.9, `${id} best ${best}`)
    assert.ok(window < classic * 0.75, `${id} window ${window} vs ${classic}`)
    assert.ok(square <= 0.7, `${id} square ${square}`)
    // Bot clears calm and breezy layouts >= 65%
    for (const [label, layout] of LAYOUTS) {
      const g = new Game(0, false, null, { fixture: id, rand: seeded(11) })
      Object.assign(g.level, { weather: 'calm', wind: 0, gust: 0, bumpers: undefined, wall: undefined, lift: 0 }, layout)
      g.level.goals = [65, 65, 65]
      play(g)
      assert.ok(g.ended && g.accuracy >= 65, `${id} ${label}: ${g.accuracy}%`)
    }
  }
})

