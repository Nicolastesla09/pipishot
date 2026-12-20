import { ROOM_NAMES, roomName, weatherMeta } from './i18n.js'

/* =================================================================================================
 * LEVEL DATA REFERENCE (everything below is plain JSON; physics is a pure function of (level, time))
 *
 * Common   { room 0-9, weather, x (bowl centre, m), goals:[g1,g2,g3] (generated, see randomGoals),
 *            guide (preview length, m), wind, gust, gustRate, phase, lift, move, rate, wall:[x,top],
 *            bumpers:[...], rope:{...}, space?:true }
 *   Goals: first star >= 50%, g1 ramps 50..62 with stage number, g2 = min(85, g1+15), g3 = min(95, g1+28).
 *
 * Climates  weather: 'calm'|'wind'|'sandstorm'|'fog'|'cold'|'heat'  (existing) and
 *   'rain'      drag 0.128, speed x0.985, hand sway 0.7 deg, +0.9 m/s^2 downward push
 *   'snow'      drag 0.124, speed x0.92, shivering hands (sway 2.2 deg at 13 rad/s)
 *   'storm'     drag 0.138, speed x0.955, push 1.3, steady wind x1.25, gust x1.6 plus a built-in 1.3 m/s
 *               gust train that exists even when level.gust is 0, sway 1.9 deg; lightning every ~7.3 s
 *   'lowgrav'   gravity x0.55, drag 0.104 (floaty jet: much longer range; lower the power)
 *   'humid'     drag 0.124, speed x0.965, stream scatter x3.2, sway 0.9 deg
 *   level.space = true suppresses the low-gravity floating-dust overlay (use it for star-field rooms).
 *
 * Obstacles  level.bumpers[] entries (all collide as swept two-sided segments, 4-bounce cap):
 *   static    { kind:'ceiling'|'backwall'|'cushion', x1,y1,x2,y2, bounce }               (unchanged)
 *   pad       { kind:'pad', x1, x2, y, bounce?=1.05 }   trampoline: mat surface at height y (m, use 0.3-0.5 so the
 *             springs and legs read), width x2-x1 (1.2-2 m). bounce is capped at 1.05 and still counts as
 *             one of the 4 allowed bounces per drop.
 *   pendulum  { kind:'pendulum', px, py, length, amp, rate, phase?, bob?=0.8, bounce?=0.7 }
 *             industrial lamp on a chain. (px,py) = hanging point (m, usually on the ceiling), length (m),
 *             amp = max swing angle (rad, 0.3-0.7), rate (rad/s), angle(t) = amp*sin(rate*t+phase) from
 *             straight down (+ swings toward +x). Colliders form a closed shell: the rod, the lamp rim
 *             (`bob` m wide, perpendicular to the rod), two sloped sides and a cap.
 *   fan       { kind:'fan', cx, cy, r, blades:2|3, rate, phase?, hw?, bounce?=0.7 }
 *             hub (cx,cy) on a down-rod, blade length r (m, 0.8-1.2), rate rad/s (sign = direction, + is
 *             anticlockwise), hw = blade half-width (default min(0.11, 0.12*r)). Each blade is a closed
 *             paddle (two long edges + tip) from radius 0.1 m to r at angle rate*t+phase+i*2pi/blades.
 *   slider    { kind:'slider', x1,y1,x2,y2, dx, dy, rate, phase?, thick?=0.3, bounce?=0.7 }
 *             solid frosted-glass panel, centre line (x1,y1)-(x2,y2) at rest, `thick` m thick, shifted by
 *             (dx,dy)*sin(rate*t+phase) so it travels +-(dx,dy). Best as a vertical pane (x1=x2) with
 *             dx = 0.8-1.4, dy = 0 (rails are drawn along the travel; with dy = 0 the upper rail hangs from
 *             the ceiling). Keep y1 >= 0.1 so the lower rail sits on the floor.
 *   Moving obstacles bounce the stream in their own frame (a swinging bar kicks the water). The preview
 *   (predict) evaluates each obstacle at the time the drop reaches it.
 *
 * Tightrope  level.rope = { y, sway, rate, phase? }
 *   y     stand height of the stickman's feet above the floor (m, use 1.6-2.6)
 *   sway  peak balance wobble in degrees: the launch angle oscillates by +-sway and the launch point
 *         slides up to 0.009*sway m; rate = wobble speed (rad/s). The preview uses the same function,
 *         so it shows the angle the stream has at this very instant.
 *   The camera, self-collision capsules, pose (arms out, body counter-lean), poles, platform and wire
 *   all follow from this one field.
 * ================================================================================================= */

// Levels are a deterministic function of (stage index, career seed), including on retry.
export const TOTAL_LEVELS = 20

export const LOCATIONS = ROOM_NAMES.en

export const WEATHER_META = {
  calm: { ...weatherMeta('calm', 'en') },
  wind: { ...weatherMeta('wind', 'en') },
  sandstorm: { ...weatherMeta('sandstorm', 'en') },
  fog: { ...weatherMeta('fog', 'en') },
  cold: { ...weatherMeta('cold', 'en') },
  heat: { ...weatherMeta('heat', 'en') },
  rain: { ...weatherMeta('rain', 'en') },
  snow: { ...weatherMeta('snow', 'en') },
  storm: { ...weatherMeta('storm', 'en') },
  lowgrav: { ...weatherMeta('lowgrav', 'en') },
  humid: { ...weatherMeta('humid', 'en') },
}

// 20 curated, progressively harder stages across all 10 rooms, 5 active weather types,
// moving/elevated bowls, blocking walls, and billiards bank-shot bumpers.
const CAMPAIGN = [
  // 01: Intro - calm tropical garden (no bumpers so first shot is clean)
  { room: 0, weather: 'calm', x: 9.52, goals: [50, 68, 85], guide: 2.9 },
  // 02: Rainy Tokyo with headwind + angled overhead cushion
  {
    room: 1,
    weather: 'wind',
    x: 9.68,
    wind: -3.2,
    gust: 1.0,
    gustRate: 1.4,
    bumpers: [{ x1: 6.2, y1: 3.95, x2: 10.6, y2: 3.6, bounce: 0.85, kind: 'cushion' }],
    goals: [51, 69, 86],
    guide: 2.68,
  },
  // 03: Autumn elevated bowl with tailwind + backwall bumper
  {
    room: 2,
    weather: 'wind',
    x: 9.04,
    lift: 0.65,
    wind: 4.2,
    gust: 1.2,
    gustRate: 1.5,
    bumpers: [{ x1: 11.15, y1: 0.6, x2: 11.15, y2: 4.25, bounce: 0.86, kind: 'backwall' }],
    goals: [52, 70, 86],
    guide: 2.5,
  },
  // 04: Moving aquarium bowl + ceiling bank rail
  {
    room: 3,
    weather: 'calm',
    x: 9.19,
    move: 0.95,
    rate: 1.15,
    wind: -2.0,
    bumpers: [{ x1: 4.6, y1: 4.05, x2: 10.9, y2: 4.05, bounce: 0.85, kind: 'ceiling' }],
    goals: [54, 71, 87],
    guide: 2.34,
  },
  // 05: Pool hall wall + backwall + ceiling corner pocket
  {
    room: 9,
    weather: 'calm',
    x: 9.28,
    wall: [5.95, 2.95],
    wind: -3.2,
    bumpers: [
      { x1: 4.5, y1: 4.25, x2: 11.15, y2: 4.25, bounce: 0.85, kind: 'ceiling' },
      { x1: 11.15, y1: 0.55, x2: 11.15, y2: 4.25, bounce: 0.86, kind: 'backwall' },
    ],
    goals: [55, 72, 87],
    guide: 2.2,
  },
  // 06: Desert sandstorm headwind + angled deflector cushion
  {
    room: 4,
    weather: 'sandstorm',
    x: 9.35,
    wind: -4.2,
    gust: 1.6,
    gustRate: 1.8,
    bumpers: [{ x1: 5.6, y1: 4.1, x2: 9.9, y2: 3.7, bounce: 0.85, kind: 'cushion' }],
    goals: [56, 73, 88],
    guide: 2.08,
  },
  // 07: Misty mountain fog with elevated moving bowl + backwall + angled cushion
  {
    room: 5,
    weather: 'fog',
    x: 9.1,
    lift: 0.52,
    move: 0.72,
    rate: 0.95,
    wind: 2.5,
    bumpers: [
      { x1: 11.1, y1: 0.6, x2: 11.1, y2: 4.15, bounce: 0.86, kind: 'backwall' },
      { x1: 7.4, y1: 4.15, x2: 11.1, y2: 3.7, bounce: 0.85, kind: 'cushion' },
    ],
    goals: [58, 74, 88],
    guide: 1.96,
  },
  // 08: Underground pool hall ceiling + wall + backwall bank shot
  {
    room: 9,
    weather: 'calm',
    x: 9.2,
    wall: [6.05, 2.1],
    bumpers: [
      { x1: 4.3, y1: 3.75, x2: 11.1, y2: 3.75, bounce: 0.84, kind: 'ceiling' },
      { x1: 11.1, y1: 0.6, x2: 11.1, y2: 3.75, bounce: 0.86, kind: 'backwall' },
    ],
    goals: [59, 75, 89],
    guide: 1.86,
  },
  // 09: Arctic cold chamber shivering + angled ice roof bumper
  {
    room: 6,
    weather: 'cold',
    x: 9.45,
    wind: -2.4,
    gust: 0.9,
    gustRate: 1.9,
    lift: 0.38,
    bumpers: [
      { x1: 5.0, y1: 4.15, x2: 9.6, y2: 3.85, bounce: 0.86, kind: 'cushion' },
      { x1: 11.15, y1: 0.7, x2: 11.15, y2: 4.2, bounce: 0.86, kind: 'backwall' },
    ],
    goals: [60, 76, 89],
    guide: 1.76,
  },
  // 10: Volcanic sauna heat updraft + ceiling + backwall
  {
    room: 7,
    weather: 'heat',
    x: 9.32,
    wind: 3.4,
    gust: 1.3,
    gustRate: 1.7,
    move: 0.65,
    rate: 1.05,
    bumpers: [
      { x1: 4.6, y1: 4.2, x2: 11.1, y2: 4.2, bounce: 0.85, kind: 'ceiling' },
      { x1: 11.1, y1: 0.6, x2: 11.1, y2: 4.2, bounce: 0.86, kind: 'backwall' },
    ],
    goals: [61, 77, 90],
    guide: 1.66,
  },
  // 11: Rooftop gale crosswinds + tall wall + high cushion + backwall
  {
    room: 8,
    weather: 'wind',
    x: 9.4,
    wind: -5.4,
    gust: 2.0,
    gustRate: 1.9,
    wall: [5.85, 2.85],
    bumpers: [
      { x1: 7.0, y1: 4.25, x2: 11.1, y2: 3.9, bounce: 0.85, kind: 'cushion' },
      { x1: 11.1, y1: 0.6, x2: 11.1, y2: 4.2, bounce: 0.87, kind: 'backwall' },
    ],
    goals: [62, 78, 90],
    guide: 1.58,
  },
  // 12: Pool hall double angled cushions + wall
  {
    room: 9,
    weather: 'calm',
    x: 9.25,
    wall: [6.1, 2.65],
    bumpers: [
      { x1: 6.45, y1: 3.9, x2: 9.3, y2: 3.45, bounce: 0.85, kind: 'cushion' },
      { x1: 11.1, y1: 0.6, x2: 11.1, y2: 4.2, bounce: 0.87, kind: 'backwall' },
    ],
    goals: [63, 79, 91],
    guide: 1.5,
  },
  // 13: Foggy Tokyo rain moving elevated bowl + ceiling rail
  {
    room: 1,
    weather: 'fog',
    x: 9.15,
    lift: 0.62,
    move: 0.88,
    rate: 1.12,
    wind: -3.2,
    gust: 1.2,
    gustRate: 1.5,
    bumpers: [{ x1: 4.5, y1: 4.15, x2: 10.9, y2: 4.15, bounce: 0.85, kind: 'ceiling' }],
    goals: [64, 80, 91],
    guide: 1.42,
  },
  // 14: Desert sandstorm under ceiling bumper + backwall + corner angled cushion
  {
    room: 4,
    weather: 'sandstorm',
    x: 9.2,
    wind: 4.5,
    gust: 2.1,
    gustRate: 2.0,
    bumpers: [
      { x1: 4.6, y1: 4.1, x2: 11.1, y2: 4.1, bounce: 0.84, kind: 'ceiling' },
      { x1: 11.1, y1: 0.6, x2: 11.1, y2: 4.1, bounce: 0.86, kind: 'backwall' },
      { x1: 9.7, y1: 4.1, x2: 11.1, y2: 3.1, bounce: 0.86, kind: 'cushion' },
    ],
    goals: [65, 80, 92],
    guide: 1.35,
  },
  // 15: Arctic cold + wall + backwall + angled ceiling cushion
  {
    room: 6,
    weather: 'cold',
    x: 9.18,
    wall: [5.9, 2.55],
    wind: -3.0,
    bumpers: [
      { x1: 11.1, y1: 0.6, x2: 11.1, y2: 4.25, bounce: 0.86, kind: 'backwall' },
      { x1: 6.2, y1: 4.2, x2: 10.8, y2: 3.8, bounce: 0.85, kind: 'cushion' },
    ],
    goals: [66, 81, 92],
    guide: 1.28,
  },
  // 16: Volcanic sauna heat + wall + moving bowl + backwall
  {
    room: 7,
    weather: 'heat',
    x: 9.05,
    lift: 0.5,
    move: 0.9,
    rate: 1.25,
    wind: -3.8,
    gust: 1.8,
    gustRate: 2.1,
    wall: [5.75, 2.75],
    bumpers: [
      { x1: 4.8, y1: 4.25, x2: 11.1, y2: 4.25, bounce: 0.85, kind: 'ceiling' },
      { x1: 11.1, y1: 0.6, x2: 11.1, y2: 4.25, bounce: 0.86, kind: 'backwall' },
    ],
    goals: [67, 82, 93],
    guide: 1.21,
  },
  // 17: Rooftop gale enclosed corner (ceiling + backwall + corner angled rail)
  {
    room: 8,
    weather: 'wind',
    x: 9.12,
    wind: -5.8,
    gust: 2.2,
    gustRate: 2.1,
    bumpers: [
      { x1: 4.4, y1: 4.05, x2: 11.15, y2: 4.05, bounce: 0.84, kind: 'ceiling' },
      { x1: 11.15, y1: 0.6, x2: 11.15, y2: 4.05, bounce: 0.86, kind: 'backwall' },
      { x1: 9.8, y1: 4.05, x2: 11.15, y2: 3.0, bounce: 0.86, kind: 'cushion' },
    ],
    goals: [68, 83, 93],
    guide: 1.15,
  },
  // 18: Foggy alpine cold peak with moving bowl + wall + ceiling + backwall
  {
    room: 5,
    weather: 'fog',
    x: 9.02,
    lift: 0.68,
    move: 0.95,
    rate: 1.28,
    wind: 4.2,
    gust: 1.8,
    gustRate: 1.9,
    wall: [5.8, 2.6],
    bumpers: [
      { x1: 4.6, y1: 4.2, x2: 11.1, y2: 4.2, bounce: 0.85, kind: 'ceiling' },
      { x1: 11.1, y1: 0.6, x2: 11.1, y2: 4.2, bounce: 0.86, kind: 'backwall' },
    ],
    goals: [69, 83, 94],
    guide: 1.09,
  },
  // 19: Desert storm billiards angled cushion + moving bowl + backwall
  {
    room: 4,
    weather: 'sandstorm',
    x: 9.05,
    move: 0.82,
    rate: 1.2,
    wind: -4.8,
    gust: 2.0,
    gustRate: 2.2,
    wall: [5.92, 2.7],
    bumpers: [
      { x1: 6.4, y1: 4.05, x2: 9.5, y2: 3.55, bounce: 0.85, kind: 'cushion' },
      { x1: 11.1, y1: 0.6, x2: 11.1, y2: 4.2, bounce: 0.86, kind: 'backwall' },
    ],
    goals: [70, 84, 94],
    guide: 1.03,
  },
  // 20: Grand Finale — Underground Pool Hall + ceiling + backwall + corner bank + gale + moving bowl
  {
    room: 9,
    weather: 'wind',
    x: 9.1,
    lift: 0.55,
    move: 0.85,
    rate: 1.32,
    wind: -6.0,
    gust: 2.1,
    gustRate: 2.2,
    wall: [5.95, 2.65],
    bumpers: [
      { x1: 4.5, y1: 4.2, x2: 11.15, y2: 4.2, bounce: 0.85, kind: 'ceiling' },
      { x1: 11.15, y1: 0.6, x2: 11.15, y2: 4.2, bounce: 0.87, kind: 'backwall' },
      { x1: 9.85, y1: 4.2, x2: 11.15, y2: 3.1, bounce: 0.86, kind: 'cushion' },
    ],
    goals: [72, 85, 95],
    guide: 0.96,
  },
]

const WEATHER_CYCLE = ['wind', 'sandstorm', 'fog', 'cold', 'heat']

function makeRng(seed) {
  let s = seed | 0
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) | 0
    return (s >>> 0) / 4294967296
  }
}

function shuffleOrder(seed) {
  const rng = makeRng((seed ^ 0x9e3779b9) | 0)
  const order = [0]
  const tiers = [
    [1, 2, 3, 4, 5, 6],
    [7, 8, 9, 10, 11, 12, 13],
    [14, 15, 16, 17, 18, 19],
  ]
  for (const tier of tiers) {
    const arr = [...tier]
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1))
      ;[arr[i], arr[j]] = [arr[j], arr[i]]
    }
    order.push(...arr)
  }
  return order
}

const orderCache = new Map()
function getOrder(seed) {
  if (!orderCache.has(seed)) {
    if (orderCache.size > 32) orderCache.clear()
    orderCache.set(seed, shuffleOrder(seed))
  }
  return orderCache.get(seed)
}

function cloneLevel(def, lang = 'en') {
  return {
    ...def,
    name: roomName(def.room, lang),
    goals: [...def.goals],
    bumpers: def.bumpers ? def.bumpers.map((b) => ({ ...b })) : undefined,
    wall: def.wall ? [...def.wall] : undefined,
    rope: def.rope ? { ...def.rope } : undefined,
  }
}

// Star goals (% of the 200-drop tank that must land in the bowl). The first star is never
// below 50% and ramps up with the stage number: ~50-54 early, 58-62 from stage 40 on.
export function randomGoals(index, seed = 0) {
  const rng = makeRng(((Math.imul(index + 17, 2654435761) ^ Math.imul(seed | 0, 1597334677)) ^ 0x517cc1b7) | 0)
  const ramp = Math.min(1, Math.max(0, index) / 40)
  const g1 = 50 + Math.round(8 * ramp) + Math.floor(rng() * 5)
  const g2 = Math.min(85, g1 + 15)
  const g3 = Math.min(95, g1 + 28)
  return [g1, g2, g3]
}

function rawLevel(index, seed = 0) {
  const goals = randomGoals(index, seed)
  if (index < CAMPAIGN.length) {
    if (!seed || index === 0) return { ...CAMPAIGN[index], goals }
    const order = getOrder(seed)
    const picked = CAMPAIGN[order[index]]
    const slot = CAMPAIGN[index]
    const prevRoom = rawLevel(index - 1, seed).room
    const room = picked.room === prevRoom ? (picked.room + 1) % LOCATIONS.length : picked.room
    return {
      ...picked,
      room,
      goals,
      guide: slot.guide,
    }
  }
  const random = makeRng(((index + 73) ^ 0xc43b92 ^ Math.imul(seed | 0, 2654435761)) | 0)
  const prevRoom =
    index === CAMPAIGN.length
      ? rawLevel(CAMPAIGN.length - 1, seed).room
      : rawLevel(index - 1, seed).room
  let room = Math.floor(random() * LOCATIONS.length)
  if (!seed) room = index % LOCATIONS.length
  if (room === prevRoom) room = (room + 1) % LOCATIONS.length
  const scale = index / (index + 24)
  const extra = index - CAMPAIGN.length + 1
  const weather = WEATHER_CYCLE[Math.floor((seed ? random() * WEATHER_CYCLE.length : index) % WEATHER_CYCLE.length)]
  const wall = index % 3 !== 1
  const wind = Math.round(3 + 3.5 * scale + 2 * random()) * (random() > 0.5 ? -1 : 1)
  const bumpers = []
  const ceilY = 4.05 + random() * 0.3
  if (index % 2 === 0 || index % 3 === 0) {
    bumpers.push({ x1: 4.5, y1: ceilY, x2: 11.15, y2: ceilY, bounce: 0.85, kind: 'ceiling' })
  }
  if (index % 2 === 1 || index % 3 === 0) {
    bumpers.push({ x1: 11.15, y1: 0.6, x2: 11.15, y2: ceilY, bounce: 0.86, kind: 'backwall' })
  }
  if (index % 3 === 1 || index % 5 === 0) {
    bumpers.push({ x1: 6.2 + random() * 1.4, y1: ceilY - 0.05, x2: 9.8 + random() * 1.2, y2: ceilY - 0.45, bounce: 0.85, kind: 'cushion' })
  }
  return {
    room,
    weather,
    goals,
    guide: Math.max(0.86, 0.96 - 0.09 * (extra / (extra + 30))),
    x: 8.95 + random() * 0.52,
    wind,
    gust: 1.2 + random() * 1.4,
    gustRate: 1.6 + random() * 0.9,
    lift: 0.22 + random() * (wall ? 0.38 : 0.68),
    move: 0.65 + 0.65 * scale + 0.2 * random(),
    rate: 0.9 + scale * 0.65,
    phase: random() * 2 * Math.PI,
    wall: wall ? [5.65 + random() * 0.45, 2.45 + 0.55 * scale] : undefined,
    bumpers: bumpers.length ? bumpers : undefined,
  }
}

export function levelAt(index, seed = 0, lang = 'en') {
  return cloneLevel(rawLevel(index, seed), lang)
}

// Reference stages showing every new mechanic (not part of the campaign). Used by the tests and for
// screenshots; the 40-stage campaign should copy these shapes.
export const DEMO_LEVELS = {
  rain: { room: 1, weather: 'rain', x: 9.3, wind: -1.5, gust: 0.6, goals: [50, 65, 78], guide: 2.4 },
  snow: { room: 6, weather: 'snow', x: 9.3, wind: 1.2, goals: [50, 65, 78], guide: 2.4 },
  storm: {
    room: 8,
    weather: 'storm',
    x: 9.2,
    wind: -2.5,
    gust: 1.2,
    gustRate: 1.9,
    goals: [50, 65, 78],
    guide: 2.0,
  },
  lowgrav: { room: 3, weather: 'lowgrav', x: 9.4, goals: [50, 65, 78], guide: 2.4 },
  humid: { room: 7, weather: 'humid', x: 9.3, wind: 1.0, goals: [50, 65, 78], guide: 2.4 },
  pendulum: {
    room: 9,
    weather: 'calm',
    x: 9.3,
    bumpers: [
      { x1: 4.5, y1: 4.3, x2: 11.1, y2: 4.3, bounce: 0.85, kind: 'ceiling' },
      { kind: 'pendulum', px: 6.9, py: 4.3, length: 2.15, amp: 0.55, rate: 1.7, phase: 0.4 },
    ],
    goals: [50, 65, 78],
    guide: 2.2,
  },
  fan: {
    room: 3,
    weather: 'calm',
    x: 9.3,
    bumpers: [{ kind: 'fan', cx: 6.7, cy: 3.15, r: 0.95, blades: 3, rate: 2.6 }],
    goals: [50, 65, 78],
    guide: 2.2,
  },
  slider: {
    room: 2,
    weather: 'calm',
    x: 9.3,
    bumpers: [{ kind: 'slider', x1: 6.6, y1: 0.14, x2: 6.6, y2: 2.5, dx: 1.0, dy: 0, rate: 1.5 }],
    goals: [50, 65, 78],
    guide: 2.2,
  },
  pad: {
    room: 0,
    weather: 'calm',
    x: 9.5,
    bumpers: [{ kind: 'pad', x1: 5.9, x2: 7.6, y: 0.42, bounce: 1.05 }],
    goals: [50, 65, 78],
    guide: 2.2,
  },
  rope: {
    room: 0,
    weather: 'calm',
    x: 9.3,
    rope: { y: 2.0, sway: 4, rate: 1.3 },
    goals: [50, 65, 78],
    guide: 2.2,
  },
  stormfan: {
    room: 8,
    weather: 'storm',
    x: 9.2,
    wind: -2.5,
    gust: 1.2,
    gustRate: 1.9,
    bumpers: [
      { kind: 'fan', cx: 6.7, cy: 3.15, r: 0.95, blades: 3, rate: 2.6 },
      { x1: 4.5, y1: 4.3, x2: 11.1, y2: 4.3, bounce: 0.85, kind: 'ceiling' },
    ],
    goals: [50, 65, 78],
    guide: 2.0,
  },
}
export function demoLevel(name, lang = 'en') {
  return cloneLevel(DEMO_LEVELS[name], lang)
}
