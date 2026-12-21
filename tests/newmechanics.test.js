import test from 'node:test'
import assert from 'node:assert/strict'
import { levelAt, demoLevel, DEMO_LEVELS, randomGoals, WEATHER_META } from '../src/levels.js'
import { Game } from '../src/game.js'
import { bodyCollider } from '../src/rig.js'
import { weatherMeta } from '../src/i18n.js'
import {
  G,
  STEP,
  ORIGIN,
  WEATHER,
  launch,
  fly,
  predict,
  effectiveShot,
  acceleration,
  windAt,
  bumperSegments,
  ropeBalance,
  originOf,
  standY,
} from '../src/physics.js'

const near = (a, b, tol, msg = '') => assert.ok(Math.abs(a - b) < tol, `${msg} ${a} vs ${b} (tol ${tol})`)
const base = (weather, extra = {}) => ({ x: 40, wind: 0, weather, ...extra })
const landing = (level, angle = 45, power = 70) => {
  const p = predict(level, 0, angle, power, 100)
  return { ...p.path.at(-1), type: p.type, age: p.age }
}

test('goals: first star >= 56% ramping to 66%, g2/g3 capped, same on retry', () => {
  const early = [],
    late = []
  for (let i = 0; i < 400; i++) {
    for (const seed of [0, 7, 99]) {
      const [a, b, c] = randomGoals(i, seed)
      assert.ok(a >= 56 && a <= 66, `g1 ${a} at ${i}`)
      assert.equal(b, Math.min(88, a + 14))
      assert.equal(c, Math.min(96, a + 24))
      assert.deepEqual(randomGoals(i, seed), [a, b, c])
      if (i < 10) early.push(a)
      if (i >= 40) late.push(a)
    }
  }
  const avg = (l) => l.reduce((x, y) => x + y, 0) / l.length
  assert.ok(Math.max(...early) <= 64 && avg(early) < avg(late) - 3, `${avg(early)} vs ${avg(late)}`)
  assert.equal(Math.max(...late), 66)
})

test('every new climate has labels, effects and an icon in EN and ES', () => {
  for (const w of ['rain', 'snow', 'storm', 'lowgrav', 'humid']) {
    assert.ok(WEATHER[w], w)
    assert.ok(WEATHER_META[w].label)
    for (const lang of ['en', 'es']) {
      const m = weatherMeta(w, lang)
      assert.ok(m.label && m.effect && m.icon === w, `${w}/${lang}`)
    }
    assert.notEqual(weatherMeta(w, 'en').label, weatherMeta(w, 'es').label)
  }
})

test('rain: more drag and a downward push shorten and lower the jet', () => {
  const calm = landing(base('calm')),
    rain = landing(base('rain'))
  assert.ok(rain.x < calm.x - 0.1, `${rain.x} < ${calm.x}`)
  const a0 = acceleration({ vx: 0, vy: 0 }, base('calm')).ay,
    a1 = acceleration({ vx: 0, vy: 0 }, base('rain')).ay
  assert.ok(a1 < a0 - 0.5)
  // The same drop is lower after one second of flight.
  const at1 = (l) => {
    const d = launch(45, 70, 100, 0, l, 0)
    for (let i = 0; i < 120; i++) fly(d, l, i * STEP)
    return d
  }
  assert.ok(at1(base('rain')).y < at1(base('calm')).y - 0.1)
})

test('snow: slower jet and a fast shiver on the aim', () => {
  const v = (l) => {
    const d = launch(45, 70, 100, 0, l, 0)
    return Math.hypot(d.vx, d.vy)
  }
  assert.ok(v(base('snow')) < v(base('calm')) * 0.95)
  assert.ok(landing(base('snow')).x < landing(base('calm')).x)
  let max = 0,
    flips = 0,
    prev = 0
  for (let i = 0; i < 600; i++) {
    const s = effectiveShot(45, 70, 100, base('snow'), i / 120).sway
    max = Math.max(max, Math.abs(s))
    if (Math.sign(s) !== Math.sign(prev)) flips++
    prev = s
  }
  assert.ok(max > 1.8, `sway ${max}`)
  assert.ok(flips > 15, 'shivers quickly')
})

test('storm: violent gusts even without level.gust, heavy push and drag', () => {
  const l = base('storm')
  let lo = 1e9,
    hi = -1e9
  for (let i = 0; i < 1200; i++) {
    const w = windAt(l, i / 120)
    lo = Math.min(lo, w)
    hi = Math.max(hi, w)
  }
  assert.ok(hi - lo > 2.2, `gust swing ${hi - lo}`)
  const calmSwing = (() => {
    let a = 1e9,
      b = -1e9
    for (let i = 0; i < 1200; i++) {
      const w = windAt(base('calm'), i / 120)
      a = Math.min(a, w)
      b = Math.max(b, w)
    }
    return b - a
  })()
  assert.equal(calmSwing, 0)
  assert.ok(acceleration({ vx: 0, vy: 0 }, l).ay < acceleration({ vx: 0, vy: 0 }, base('rain')).ay)
  // Steady wind is amplified relative to calm for the same level.wind / gust.
  const mean = (lv) => {
    let sum = 0
    for (let i = 0; i < 6000; i++) sum += windAt(lv, i / 120)
    return sum / 6000
  }
  const strong = { x: 40, wind: -3, gust: 1, weather: 'storm' }
  assert.ok(Math.abs(mean(strong)) > Math.abs(mean({ ...strong, weather: 'wind' })) + 0.5)
  assert.ok(landing(strong).x < landing({ ...strong, weather: 'calm', gust: 0 }).x)
})

test('low gravity: g x 0.55, much longer floaty arcs', () => {
  near(acceleration({ vx: 0, vy: 0 }, base('lowgrav')).ay, -G * 0.55, 1e-9)
  near(launch(45, 70, 100, 0, base('lowgrav'), 0).ay, -G * 0.55, 1e-9)
  const calm = landing(base('calm'), 45, 35),
    lg = landing(base('lowgrav'), 45, 35)
  assert.ok(lg.x - ORIGIN.x > (calm.x - ORIGIN.x) * 1.4, `${lg.x} vs ${calm.x}`)
  assert.ok(lg.age > calm.age * 1.2)
})

test('humid: stream scatter is amplified and the jet is slower', () => {
  const calmA = effectiveShot(45, 70, 100, base('calm'), 0, 1)
  const humA = effectiveShot(45, 70, 100, base('humid'), 0, 1)
  assert.ok(Math.abs(humA.angle - 45) > Math.abs(calmA.angle - 45) * 2.5)
  assert.ok(humA.speed < calmA.speed)
  assert.ok(landing(base('humid')).x < landing(base('calm')).x)
})

test('existing climates are unchanged', () => {
  const d = launch(48, 70)
  near(d.vx, Math.cos((48 * Math.PI) / 180) * (3.34 + 70 * 0.079), 1e-9)
  assert.equal(WEATHER.calm.drag, 0.115)
  assert.equal(windAt({ wind: -3, gust: 2, gustRate: 2, phase: 0 }, 0.3), -3 + 2 * Math.sin(0.6))
  assert.equal(launch(45, 70).y, ORIGIN.y)
})

// ------------------------------------------------------------------------------------------
function contactDistance(bm, time, x, y) {
  let best = Infinity
  for (const s of bumperSegments(bm, time)) {
    const ex = s.x2 - s.x1,
      ey = s.y2 - s.y1
    const t = Math.max(0, Math.min(1, ((x - s.x1) * ex + (y - s.y1) * ey) / (ex * ex + ey * ey || 1)))
    best = Math.min(best, Math.hypot(x - (s.x1 + ex * t), y - (s.y1 + ey * t)))
  }
  return best
}
function shootAt(bm, t0, from, v) {
  const level = { x: 40, wind: 0, bumpers: [bm] }
  const d = { x: from[0], y: from[1], vx: v[0], vy: v[1], age: 0, bounces: 0 }
  let hit
  for (let i = 0; i < 600 && !hit; i++) {
    hit = fly(d, level, t0 + i * STEP)
    if (hit && hit.type !== 'bumper') hit = null
    if (d.x > 14 || d.y < 0) break
  }
  return { hit, d }
}

test('moving obstacles collide at their time-correct position', () => {
  const kinds = {
    pendulum: { kind: 'pendulum', px: 6, py: 4.2, length: 2.2, amp: 0.6, rate: 2.1, phase: 0.3, bounce: 0 },
    fan: { kind: 'fan', cx: 6.5, cy: 2.8, r: 1, blades: 3, rate: 3.1, bounce: 0 },
    slider: { kind: 'slider', x1: 6.6, y1: 0.3, x2: 6.6, y2: 2.7, dx: 1.1, dy: 0, rate: 1.6, phase: 0.2, bounce: 0 },
  }
  for (const [name, bm] of Object.entries(kinds)) {
    let hits = 0
    for (const t0 of [0, 0.37, 0.81, 1.3, 1.77, 2.4]) {
      // Fire a flat, fast drop at mid-height of the obstacle from the left.
      const y = name === 'pendulum' ? 3.3 : name === 'fan' ? 2.9 : 1.5
      const { hit, d } = shootAt(bm, t0, [3, y], [26, 0])
      if (!hit) continue
      hits++
      // Contact point: it must lie on the obstacle geometry at that very instant ...
      const time = t0 + d.age - STEP + hit.t * STEP
      const onTrue = contactDistance(bm, time, d.x, d.y)
      assert.ok(onTrue < 0.012, `${name} t0=${t0}: contact ${onTrue.toFixed(4)} m from the part`)
    }
    assert.ok(hits >= 3, `${name} blocks a flat shot at several start times (${hits})`)
  }
  // Different times give different geometry (so the preview must sample time).
  for (const bm of Object.values(kinds)) {
    const a = bumperSegments(bm, 0)[0],
      b = bumperSegments(bm, 0.5)[0]
    assert.ok(Math.hypot(a.x2 - b.x2, a.y2 - b.y2) > 0.2)
  }
})

test('a swinging bar blocks or lets a shot through depending on the launch time', () => {
  const bm = { kind: 'pendulum', px: 6, py: 4.4, length: 2.6, amp: 0.7, rate: 2, phase: 0 }
  const blocked = []
  for (let k = 0; k < 40; k++) {
    const { hit } = shootAt(bm, k * 0.05, [3, 2.2], [14, 0.3])
    blocked.push(!!hit)
  }
  assert.ok(blocked.some(Boolean) && blocked.some((b) => !b), 'timing matters')
})

test('swept moving contact never tunnels through a fast thin blade', () => {
  const bm = { kind: 'fan', cx: 6.5, cy: 2.0, r: 1.1, blades: 2, rate: 9 }
  let hits = 0
  for (let k = 0; k < 40; k++) {
    // Drop through the disc centre line; with rate 9 rad/s the blade moves ~10 cm per step at its tip.
    const { hit } = shootAt(bm, k * 0.013, [5.2, 2.0 + (k % 5) * 0.05], [20, 0])
    if (hit) hits++
  }
  assert.ok(hits >= 20, `hits ${hits}`)
})

test('trampoline pad bounces above 1 but is capped at 1.05 and 4 bounces', () => {
  const level = { x: 40, wind: 0, weather: 'calm', bumpers: [{ kind: 'pad', x1: 5, x2: 8, y: 0.4, bounce: 5 }] }
  const d = { x: 6.5, y: 0.95, vx: 0, vy: -2, age: 0, bounces: 0 }
  let before,
    after,
    t = 0
  let n = 0
  for (let i = 0; i < 4000; i++) {
    const vy0 = d.vy
    const hit = fly(d, level, t)
    t += STEP
    if (hit?.bounced) {
      n++
      before = Math.abs(vy0)
      after = Math.abs(d.vy)
      assert.ok(after / before <= 1.05 + 0.03, `ratio ${after / before}`)
      assert.ok(after / before > 1.0, `pad should add energy ${after / before}`)
      continue
    }
    if (hit) {
      assert.equal(hit.type, 'bumper')
      break
    }
  }
  assert.equal(n, 4, 'bounce count capped at 4')
  assert.equal(d.bounces, 4)
  // The pad collides at the right height only inside its span.
  const miss = { x: 9, y: 3, vx: 0, vy: -4, age: 0, bounces: 0 }
  let end
  for (let i = 0; i < 600 && !end; i++) end = fly(miss, level, i * STEP)
  assert.equal(end.type, 'floor')
})

test('tightrope raises the origin, the sway swings the launch angle over time', () => {
  const level = { x: 9.3, rope: { y: 2.1, sway: 5, rate: 1.3 } }
  const o = originOf(level, 0.7)
  near(o.y, ORIGIN.y + 2.1, 1e-12)
  near(standY(level), 2.1, 1e-12)
  assert.equal(launch(45, 70, 100, 0, level, 0.7).y, ORIGIN.y + 2.1)
  assert.equal(standY({ x: 1 }), 0)
  let lo = 1e9,
    hi = -1e9
  for (let i = 0; i < 1000; i++) {
    const a = effectiveShot(45, 70, 100, level, i * 0.01).angle - 45
    lo = Math.min(lo, a)
    hi = Math.max(hi, a)
  }
  assert.ok(hi > 3.5 && lo < -3.5 && hi <= 5.0001 && lo >= -5.0001, `${lo}..${hi}`)
  // The launch point slides slightly too, and the landing point moves with the wobble.
  assert.ok(Math.abs(ropeBalance(level, 0.2).dx) < 0.05 && Math.abs(ropeBalance(level, 0.2).dx) > 0)
  const land = (t) => predict(level, t, 45, 70, 100).path.at(-1).x
  const xs = Array.from({ length: 40 }, (_, i) => land(i * 0.12))
  assert.ok(Math.max(...xs) - Math.min(...xs) > 0.4, 'preview follows the wobble')
  // No rope: nothing changes.
  const flat = { x: 9.3 }
  assert.equal(effectiveShot(45, 70, 100, flat, 1.234).angle, 45)
})

test('self-collision capsules rise with the tightrope walker', () => {
  const g = new Game(0, false)
  g.aspect = 1
  const test = (level) => {
    g.level = { ...level, windShift: 0, xShift: 0 }
    const player = bodyCollider(g)
    const o = originOf(g.level, g.time)
    const stand = standY(g.level)
    const body = player(o.x - 0.12, stand + 1.0, 0, -0.1)
    const lowDown = player(o.x - 0.12, 1.0, 0, -0.1)
    return { body, lowDown }
  }
  const floor = test(levelAt(0))
  assert.equal(floor.body.type, 'self')
  const rope = test({ ...levelAt(0), rope: { y: 2.2, sway: 4, rate: 1 } })
  assert.equal(rope.body.type, 'self', 'torso is at the raised height')
  assert.equal(rope.lowDown, undefined, 'nothing is left at floor height')
})

// ---- predict() == live simulation --------------------------------------------------------
function liveVersusPredict(name, idle = 0.9) {
  const level = { ...demoLevel(name), windShift: 0, xShift: 0 }
  const g = new Game(0, false)
  g.level = level
  g.aspect = 1
  // Spread index with ~zero scatter so the preview (spread 0) matches live emit() at reduced bladder pressure.
  g.spent = 117
  for (let i = 0; i < idle * 120; i++) g.step()
  let found = null
  const wantBank = !!level.bumpers && !level.weather?.match(/storm|rain|lowgrav/)
  for (const angle of [30, 36, 42, 48, 54, 60, 66, 72]) {
    for (const power of [46, 52, 58, 64, 70, 76, 82, 88]) {
      const p = predict(level, g.time, angle, power, g.stamina, bodyCollider(g))
      if (p.type === 'self') continue
      if (wantBank ? p.bounces > 0 : p.type === 'water' || p.type === 'floor') {
        found = { angle, power, p }
        break
      }
    }
    if (found) break
  }
  assert.ok(found, name + ': a shot that exercises the feature exists')
  g.angle = found.angle
  g.power = found.power
  g.emit()
  let last
  const original = g.splash.bind(g)
  g.splash = (d, hit) => {
    last = { x: d.x, y: d.y, type: hit.type }
    original(d, hit)
  }
  for (let i = 0; i < 1200 && g.drops.length; i++) g.step()
  assert.ok(last, name + ': drop ended')
  const end = found.p.path.at(-1)
  return { name, found, last, end }
}
for (const name of ['pendulum', 'fan', 'slider', 'pad', 'rope', 'storm', 'lowgrav', 'humid', 'snow', 'rain']) {
  test(`preview matches the live stream on the ${name} demo stage`, () => {
    const { found, last, end } = liveVersusPredict(name)
    assert.equal(last.type, found.p.type, `${name}: ${last.type} vs ${found.p.type}`)
    near(last.x, end.x, 0.06, name + ' x')
    near(last.y, end.y, 0.06, name + ' y')
  })
}

test('demo stages are deterministic and do not change the campaign length', () => {
  assert.equal(Object.keys(DEMO_LEVELS).length >= 10, true)
  for (const k of Object.keys(DEMO_LEVELS)) assert.deepEqual(demoLevel(k), demoLevel(k))
  assert.equal(levelAt(20).room >= 0, true)
})
