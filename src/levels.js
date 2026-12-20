import { ROOM_NAMES, roomName, weatherMeta } from './i18n.js'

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
  }
}

function randomGoals(index, seed = 0) {
  const rng = makeRng(((Math.imul(index + 17, 2654435761) ^ Math.imul(seed | 0, 1597334677)) ^ 0x517cc1b7) | 0)
  const g1 = 25 + Math.floor(rng() * 26) // Random integer in [25, 50]
  const g2 = Math.min(78, g1 + 18)
  const g3 = Math.min(92, g1 + 34)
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
