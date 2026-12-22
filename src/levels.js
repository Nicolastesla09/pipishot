import { ROOM_NAMES, roomName, weatherMeta } from './i18n.js'
import { hasDog, dogOf, drunkOf, DOG_TIME_LIMIT, DOG_ROOMS } from './dog.js'
import { PEST_ROOMS, pestOf, PEST_TIME_LIMIT } from './pests.js'
import { hashUnit } from './hazards.js'
import { realityPick, realityLevel } from './reality.js'
import { ORIGIN, REAL_M } from './physics.js'
import { urinalLevel, bossLayout, URINALS, BOSS_LAYOUTS as URINAL_LAYOUTS } from './urinal.js'

// Boss stages are life size and give 25 s to finish; dog stages have their own (see DOG_TIME_LIMIT).
export const BOSS_TIME_LIMIT = 25

/* =================================================================================================
 * LEVEL DATA REFERENCE (everything below is plain JSON; physics is a pure function of (level, time))
 *
 * Common   { room 0-19, weather, x (bowl centre, m), goals:[g1,g2,g3] (generated, see randomGoals),
 *            guide (preview length, m), wind, gust, gustRate, phase, lift, move, rate, wall:[x,top],
 *            bumpers:[...], rope:{...}, space?:true }
 *   Goals: first star >= 50%, g1 ramps 50..62 with stage number, g2 = min(85, g1+15), g3 = min(95, g1+28).
 *
 * Rooms     0 Tropical Garden, 1 Rainy Tokyo Night, 2 Autumn Maple Dusk, 3 Aquarium Hall,
 *           4 Sandstorm Desert, 5 Misty Alpine Peak, 6 Arctic Ice Chamber, 7 Volcanic Sauna,
 *           8 Gale Rooftop, 9 Underground Pool Hall, 10 Circus Big Top, 11 Rooftop at Night,
 *           12 Subway Station, 13 Spaceship Lab, 14 Ice Cave, 15 Jungle Temple, 16 Ship Deck in a Storm,
 *           17 Neon Arcade, 18 Factory Floor, 19 Moon Base.  Rooms 13 and 19 are star-field rooms:
 *           `space` is set for them automatically (no low-gravity dust, no climate tint).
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
 *
 * Campaign  40 stages. 33 curated layouts in tiers (easy to expert) plus 7 boss stages at fixed stage
 *           numbers (BOSS_STAGES). Legacy orders shuffle inside each tier (stage 0 stays), full-campaign
 *           orders shuffle all 33 curated layouts, except that stages 1-2 are gentle tier-1 layouts and
 *           stages 4-7 are easy or medium; neighbours never share a room or a climate. Beyond
 *           stage 39 the endless generator (rawLevel) mixes rooms, climates and obstacle sets with the
 *           same constraint and brings a boss about every third stage.
 *           RESTROOM_STAGES overlay seven more men's-room stages on the campaign, between the bosses.
 *
 * Boss      level.boss = { variant: 0-2 (glance schedule and outfit), level: 1-5 (glance intensity) }
 * ================================================================================================= */

// Levels are a deterministic function of (stage index, career seed), including on retry.
export const TOTAL_LEVELS = 43
export const FULL_CAMPAIGN_ORDER = 2
export const ROOM_COUNT = ROOM_NAMES.en.length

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
export const WEATHER_KINDS = Object.keys(WEATHER_META)

// Star-field rooms: no floating dust and no climate tint over the sky.
const SPACE_ROOMS = new Set([13, 19, 34, 36])

// ---- Boss stages ---------------------------------------------------------------------------------
// Bosses only visit indoor workplaces: the three office washrooms, plus Factory Floor, Clock Workshop,
// Cold Storage and Turbine Hall. In the campaign these seven rooms are reserved for the seven fixed
// boss slots (stages 3, 8, 14, 20, 26, 32, 38), one each, so every room still appears exactly once.
export const OFFICE_ROOMS = [20, 25, 26]
export const BOSS_ROOMS = new Set([...OFFICE_ROOMS, 18, 33, 35, 38])
export const BOSS_STAGES = [2, 7, 13, 19, 25, 31, 37]
// Extra men's-room visits halfway between the bosses, so about one stage in three is life size there.
// They replace whatever the order had at that stage; every other stage is what it always was.
export const RESTROOM_STAGES = [4, 10, 16, 22, 28, 34, 40]
const BOSS_VARIANTS = 3
export const MAX_BOSS_LEVEL = 5

// Compact builders for obstacle entries (the output is the plain data documented above).
const ceil = (y = 4.15, x1 = 4.6, x2 = 11.1, bounce = 0.85) => ({ kind: 'ceiling', x1, y1: y, x2, y2: y, bounce })
const back = (top = 4.2, x = 11.1, bounce = 0.86) => ({ kind: 'backwall', x1: x, y1: 0.6, x2: x, y2: top, bounce })
const cush = (x1, y1, x2, y2, bounce = 0.85) => ({ kind: 'cushion', x1, y1, x2, y2, bounce })
const pad = (x1, x2, y = 0.42, bounce = 1.05) => ({ kind: 'pad', x1, x2, y, bounce })
const pend = (px, py, length, amp, rate, phase = 0) => ({ kind: 'pendulum', px, py, length, amp, rate, phase })
const fan = (cx, cy, r, blades, rate, phase = 0) => ({ kind: 'fan', cx, cy, r, blades, rate, phase })
const slide = (x, y1, y2, dx, rate, phase = 0) => ({ kind: 'slider', x1: x, y1, x2: x, y2, dx, dy: 0, rate, phase })

// 40 curated stages. Index 0 is the calm tutorial; each following tier of ten ramps from friendly
// single-obstacle layouts to full gauntlets. Every stage differs in (room, climate, obstacle set).
const CAMPAIGN = [
  // 00: tutorial: calm tropical garden, nothing in the way
  { room: 0, weather: 'calm', x: 9.52 },

  // ---- Tier 1 (1-10): easy -------------------------------------------------------------------
  { room: 1, weather: 'rain', x: 9.3, wind: -1.5, gust: 0.6, gustRate: 1.3 },
  { room: 3, weather: 'lowgrav', x: 9.4, bumpers: [ceil(4.1)] },
  { room: 2, weather: 'wind', x: 9.04, lift: 0.6, wind: 3.0, gust: 0.8, gustRate: 1.4, bumpers: [back(4.25, 11.15)] },
  { room: 4, weather: 'sandstorm', x: 9.35, wind: -2.4, gust: 1.0, gustRate: 1.6, bumpers: [cush(5.6, 4.1, 9.9, 3.7)] },
  { room: 12, weather: 'calm', x: 9.3, wall: [6.0, 2.3] },
  { room: 17, weather: 'heat', x: 9.3, wind: 1.5, bumpers: [slide(6.6, 0.14, 2.5, 1.0, 1.5)] },
  { room: 15, weather: 'humid', x: 9.3, wind: 1.0, lift: 0.4 },
  { room: 11, weather: 'wind', x: 9.3, wind: -3.0, gust: 1.0, gustRate: 1.5, bumpers: [ceil(4.2), back(4.2)] },
  { room: 5, weather: 'fog', x: 9.1, move: 0.7, rate: 0.95, wind: 2.0 },
  { room: 19, weather: 'lowgrav', x: 9.5, wall: [5.9, 2.4] },

  // ---- Tier 2 (11-20): medium ----------------------------------------------------------------
  { room: 9, weather: 'calm', x: 9.28, wall: [5.95, 2.65], wind: -2.5, bumpers: [ceil(4.25, 4.5, 11.15), back(4.25, 11.15)] },
  {
    room: 6,
    weather: 'cold',
    x: 9.45,
    wind: -2.4,
    gust: 0.9,
    gustRate: 1.9,
    lift: 0.38,
    bumpers: [cush(5.0, 4.15, 9.6, 3.85), back(4.2, 11.15)],
  },
  {
    room: 7,
    weather: 'heat',
    x: 9.32,
    wind: 3.4,
    gust: 1.3,
    gustRate: 1.7,
    move: 0.65,
    rate: 1.05,
    bumpers: [ceil(4.2), back(4.2)],
  },
  { room: 14, weather: 'snow', x: 9.3, wind: 1.2, bumpers: [cush(6.2, 4.05, 9.9, 3.7), pad(5.9, 7.5)] },
  { room: 13, weather: 'lowgrav', x: 9.4, bumpers: [ceil(4.2), fan(6.7, 3.0, 0.9, 3, 2.4)] },
  {
    room: 16,
    weather: 'storm',
    x: 9.2,
    wind: -2.5,
    gust: 1.2,
    gustRate: 1.9,
    bumpers: [back(4.2, 11.15), cush(6.4, 4.0, 9.6, 3.6)],
  },
  { room: 18, weather: 'heat', x: 9.3, wind: -2.0, bumpers: [ceil(4.3, 4.5, 11.1), pend(6.9, 4.3, 2.15, 0.5, 1.6, 0.4)] },
  { room: 10, weather: 'calm', x: 9.3, rope: { y: 1.8, sway: 3, rate: 1.2 } },
  {
    room: 8,
    weather: 'wind',
    x: 9.4,
    wind: -5.0,
    gust: 1.8,
    gustRate: 1.9,
    wall: [5.85, 2.85],
    bumpers: [cush(7.0, 4.25, 11.1, 3.9), back(4.2, 11.1)],
  },
  { room: 0, weather: 'heat', x: 9.2, wind: 2.5, gust: 1.0, gustRate: 1.6, move: 0.7, rate: 1.1, bumpers: [pad(5.9, 7.5)] },

  // ---- Tier 3 (21-30): hard ------------------------------------------------------------------
  {
    room: 1,
    weather: 'wind',
    x: 9.15,
    wind: -5.4,
    gust: 2.0,
    gustRate: 1.9,
    wall: [5.9, 2.7],
    bumpers: [cush(6.45, 3.9, 9.3, 3.45), back(4.2, 11.1)],
  },
  {
    room: 4,
    weather: 'sandstorm',
    x: 9.2,
    wind: 4.5,
    gust: 2.1,
    gustRate: 2.0,
    wall: [5.85, 2.6],
    bumpers: [ceil(4.1), back(4.1, 11.1), cush(9.7, 4.1, 11.1, 3.1)],
  },
  {
    room: 3,
    weather: 'fog',
    x: 9.1,
    lift: 0.55,
    move: 0.8,
    rate: 1.15,
    wind: 2.5,
    bumpers: [fan(6.9, 3.1, 1.0, 3, -2.8)],
  },
  {
    room: 5,
    weather: 'snow',
    x: 9.0,
    lift: 0.5,
    wind: 2.0,
    bumpers: [ceil(4.2), back(4.2, 11.1), slide(6.4, 0.14, 2.6, 1.1, 1.5, 1.0)],
  },
  { room: 12, weather: 'cold', x: 9.2, wind: -3.0, bumpers: [ceil(4.3, 4.5, 11.1), fan(6.6, 3.05, 0.95, 2, 3.0)] },
  {
    room: 17,
    weather: 'humid',
    x: 9.3,
    wind: 1.5,
    bumpers: [ceil(4.2), slide(6.0, 0.14, 2.4, 0.9, 1.3), pad(7.3, 8.7, 0.4)],
  },
  { room: 10, weather: 'heat', x: 9.3, wind: -1.5, gust: 0.8, gustRate: 1.5, rope: { y: 2.2, sway: 4, rate: 1.35 } },
  { room: 11, weather: 'wind', x: 9.3, wind: -3.0, gust: 1.2, gustRate: 1.6, rope: { y: 2.0, sway: 4.5, rate: 1.4, phase: 1.0 } },
  { room: 15, weather: 'rain', x: 9.2, wind: -1.5, gust: 0.7, gustRate: 1.4, rope: { y: 1.9, sway: 3.5, rate: 1.25, phase: 2.0 } },
  {
    room: 8,
    weather: 'wind',
    x: 9.1,
    wind: -5.2,
    gust: 1.8,
    gustRate: 2.0,
    bumpers: [ceil(4.3), back(4.3, 11.1), pend(7.1, 4.3, 2.1, 0.5, 1.8, 1.2)],
  },

  // ---- Tier 4 (31-39): expert ----------------------------------------------------------------
  {
    room: 16,
    weather: 'storm',
    x: 9.2,
    wind: -2.5,
    gust: 1.4,
    gustRate: 2.0,
    wall: [5.7, 2.1],
    bumpers: [fan(7.7, 3.4, 0.85, 3, 2.5), ceil(4.45), back(4.45, 11.15)],
  },
  // Moved from the circus to Autumn Maple Dusk so every room hosts exactly two stages (a wooden wire post there).
  { room: 2, weather: 'wind', x: 9.3, wind: -2.0, gust: 1.0, gustRate: 1.7, rope: { y: 2.4, sway: 5.5, rate: 1.55, phase: 0.6 } },
  {
    room: 18,
    weather: 'fog',
    x: 9.0,
    move: 0.8,
    rate: 1.2,
    wind: 3.0,
    bumpers: [ceil(4.3), back(4.3, 11.1), pend(5.7, 4.3, 2.1, 0.5, 1.7, 0.2), fan(8.2, 3.1, 0.85, 3, 2.8)],
  },
  {
    room: 13,
    weather: 'lowgrav',
    x: 9.1,
    move: 0.8,
    rate: 1.25,
    bumpers: [ceil(4.3), pend(6.8, 4.3, 2.2, 0.55, 1.9, 0.8)],
  },
  {
    room: 14,
    weather: 'cold',
    x: 9.1,
    move: 0.75,
    rate: 1.2,
    wind: -3.0,
    gust: 1.2,
    gustRate: 1.8,
    wall: [5.8, 2.6],
    bumpers: [back(4.2, 11.1), slide(7.2, 0.14, 2.5, 0.8, 1.6, 2.0)],
  },
  {
    room: 19,
    weather: 'lowgrav',
    x: 9.3,
    bumpers: [fan(6.8, 3.0, 0.95, 3, -2.7), cush(8.0, 4.15, 11.1, 3.4), pad(5.0, 6.4, 0.4)],
  },
  {
    room: 7,
    weather: 'humid',
    x: 9.0,
    lift: 0.55,
    move: 0.85,
    rate: 1.3,
    wind: -2.0,
    wall: [5.7, 2.1],
    bumpers: [ceil(4.45), fan(7.5, 3.35, 0.85, 2, 3.0)],
  },
  {
    room: 9,
    weather: 'wind',
    x: 9.1,
    lift: 0.45,
    move: 0.8,
    rate: 1.32,
    wind: -5.6,
    gust: 2.0,
    gustRate: 2.2,
    bumpers: [ceil(4.3), back(4.3, 11.15), pend(7.7, 4.3, 2.1, 0.5, 1.9, 0.5)],
  },
  {
    room: 6,
    weather: 'snow',
    x: 9.0,
    move: 0.9,
    rate: 1.35,
    wind: 4.0,
    gust: 2.0,
    gustRate: 2.0,
    wall: [5.8, 2.5],
    bumpers: [ceil(4.3), back(4.3, 11.15), cush(9.6, 4.3, 11.15, 3.3), pend(7.9, 4.3, 1.6, 0.5, 2.0)],
  },
  // ---- Classic homes and the haunted restroom (40-42) ----------------------------------------
  { room: 40, weather: 'wind', x: 9.3, wind: -2.2, gust: 0.8, gustRate: 1.5, bumpers: [cush(6.2, 4.0, 9.6, 3.7)] },
  { room: 41, weather: 'calm', x: 9.3, wall: [6.0, 2.2] },
  { room: 42, weather: 'calm', x: 9.25, wall: [6.0, 2.0] },
]

// Keep the original twenty room IDs and the layout/physics of every campaign slot.
for (let slot = 20; slot < CAMPAIGN.length; slot++) CAMPAIGN[slot].room = slot

// Hazard stages, by campaign slot. All are slots above 20, which the shuffle never deals to stages
// 1-7, none is a boss room, and no slot gets both.
const QUAKES = {
  21: { period: 6.2, duration: 1.1, amp: 3.6, phase: 1.0 },
  22: { period: 5.4, duration: 1.2, amp: 4.2, phase: 0.4 },
  30: { period: 4.8, duration: 0.9, amp: 4.6, phase: 0.2 },
  39: { period: 6.8, duration: 1.4, amp: 3.6, phase: 1.6 },
  41: { period: 5.5, duration: 1.3, amp: 4.4, phase: 1.2 },
}
const LIDS = { 24: { seed: 23 }, 31: { seed: 37 }, 34: { seed: 11 }, 40: { seed: 41 }, 42: { seed: 7 } }
for (const [slot, quake] of Object.entries(QUAKES)) CAMPAIGN[slot].quake = quake
for (const [slot, lid] of Object.entries(LIDS)) CAMPAIGN[slot].lid = lid
export const HAUNTED_ROOM = 42
const GHOST_SEED = 13

// Layouts of the boss stages, gentlest first: the n-th boss of a campaign plays the n-th layout in
// whichever boss room the seed picks. The curated CAMPAIGN entries of the boss rooms are not played in
// the campaign (their slot only supplies the room); some of them still feed the endless generator.
const BOSS_LAYOUTS = [
  { weather: 'calm', x: 9.3 }, // the first meeting: nothing in the way
  { weather: 'heat', x: 9.3, wind: 1.5, bumpers: [ceil(4.2), back(4.2)] },
  { weather: 'humid', x: 9.3, bumpers: [ceil(4.2), fan(6.7, 3.0, 0.9, 3, 2.2)] },
  { weather: 'cold', x: 9.3, bumpers: [slide(6.6, 0.14, 2.4, 0.9, 1.4)] },
  { weather: 'wind', x: 9.3, wind: -2.5, gust: 0.8, gustRate: 1.5, bumpers: [ceil(4.3, 4.5, 11.1), pend(6.9, 4.3, 2.1, 0.45, 1.6, 0.4)] },
  { weather: 'humid', x: 9.3, wind: 1.5, wall: [5.9, 2.4], bumpers: [ceil(4.25), back(4.25)] },
  { weather: 'heat', x: 9.2, wind: -2.0, move: 0.6, rate: 1.1, bumpers: [ceil(4.2), back(4.2), pad(5.9, 7.4)] },
]
const bossOf = (ordinal) => ({ variant: ordinal % BOSS_VARIANTS, level: Math.min(MAX_BOSS_LEVEL, ordinal + 1) })
const restroomBoss = (k) => ({ variant: (k + 1) % BOSS_VARIANTS, level: bossOf(k).level })
// An office that neither neighbour is in.
function restroomLevel(index, seed, orderVersion, goals) {
  const taken = [index - 1, index + 1].map((i) => CAMPAIGN[campaignSlot(i, seed, orderVersion)]?.room)
  const rooms = OFFICE_ROOMS.filter((room) => !taken.includes(room))
  const room = rooms[Math.floor(hashUnit(index, seed) * rooms.length)]
  return { weather: 'calm', x: 9.3, room, boss: restroomBoss(RESTROOM_STAGES.indexOf(index)), goals, guide: guideFor(index) }
}
// The urinal a men's-room stage is played at, with its [distance, hole]. The extra visits borrow a later
// urinal from its own distance but keep the hole of the boss just met, so difficulty never spikes.
function bossSpot(index, seed) {
  const k = RESTROOM_STAGES.indexOf(index)
  if (k !== -1) {
    const n = (k + 3) % URINALS.length
    return [URINALS[n].id, [URINAL_LAYOUTS[n][0], URINAL_LAYOUTS[k][1]]]
  }
  const ordinal = index < TOTAL_LEVELS ? BOSS_STAGES.indexOf(index) : endlessBoss(index, seed)
  return [URINALS[ordinal % URINALS.length].id, bossLayout(ordinal)]
}
const BOSS_SLOTS = CAMPAIGN.map((_, slot) => slot).filter((slot) => BOSS_ROOMS.has(CAMPAIGN[slot].room))

const WEATHER_CYCLE = ['wind', 'sandstorm', 'fog', 'cold', 'heat', 'rain', 'snow', 'storm', 'lowgrav', 'humid']

function makeRng(seed) {
  let s = seed | 0
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) | 0
    return (s >>> 0) / 4294967296
  }
}

// ---- Shuffle ------------------------------------------------------------------------------------
// An order is a permutation of the 40 campaign slots. The boss stages hold the boss-room slots; the
// other 33 stages hold the remaining slots. Legacy (version 1) orders keep stage 0 fixed and permute
// inside each tier of ten; full-campaign (version 2) orders permute all 33 together. A randomized
// depth-first search makes sure no two neighbours (boss stages included) share a room or a climate.
// The result only depends on the seed, so a retry always meets the same stage.
const TIERS = [
  [1, 10],
  [11, 20],
  [21, 30],
  [31, 42],
]
const FILL_STAGES = CAMPAIGN.map((_, i) => i).filter((i) => !BOSS_STAGES.includes(i))

function shuffled(list, rng) {
  const pool = [...list]
  if (!rng) return pool
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool
}

// The stages before the first boss are a warm-up on the gentlest tier-1 layouts (nothing that moves,
// no storm or sandstorm; levelAt also keeps dogs, pests and drunks away), and the four stages after it
// stay within the easy and medium tiers, in every order version.
const movingBumper = (b) => b.kind === 'pendulum' || b.kind === 'fan' || b.kind === 'slider'
export const GENTLE_SLOTS = new Set(
  CAMPAIGN.map((_, slot) => slot).filter((slot) => {
    const l = CAMPAIGN[slot]
    return slot <= TIERS[0][1] && !BOSS_ROOMS.has(l.room) && !l.rope && !l.move &&
      !l.bumpers?.some(movingBumper) && l.weather !== 'storm' && l.weather !== 'sandstorm'
  }),
)
export const EARLY_STAGES = 7 // stages 1-7 never draw from the hard or expert tiers

// Whether slot `id` may be served at stage `index`, given the stages already placed before it.
function fits(order, index, id) {
  if (index < BOSS_STAGES[0] && !GENTLE_SLOTS.has(id)) return false
  if (index < EARLY_STAGES && id > TIERS[1][1]) return false
  const { room, weather } = CAMPAIGN[id]
  const next = BOSS_STAGES.indexOf(index + 1)
  if (next !== -1 && BOSS_LAYOUTS[next].weather === weather) return false
  if (!index) return true
  const prevBoss = BOSS_STAGES.indexOf(index - 1)
  if (prevBoss !== -1) return BOSS_LAYOUTS[prevBoss].weather !== weather
  const prev = CAMPAIGN[order[index - 1]]
  return prev.room !== room && prev.weather !== weather
}

// Fill the stages `at` (ascending) of `order` with the slots `ids`. A search that runs out of budget
// starts over from another shuffle of the same seeded stream.
function arrange(order, at, ids, rng, tries = 8) {
  const pool = shuffled(ids, rng)
  const used = new Array(pool.length).fill(false)
  let budget = 20000
  const dfs = (n) => {
    if (n === at.length) return true
    for (let i = 0; i < pool.length; i++) {
      if (used[i] || !fits(order, at[n], pool[i]) || --budget < 0) continue
      used[i] = true
      order[at[n]] = pool[i]
      if (dfs(n + 1)) return true
      used[i] = false
    }
    return false
  }
  if (dfs(0)) return
  if (rng && tries > 1) return arrange(order, at, ids, rng, tries - 1)
  at.forEach((index, n) => (order[index] = pool[n]))
}

// Boss rooms in boss order: always an office first, the other six in any order.
function bossSlots(rng) {
  const offices = BOSS_SLOTS.filter((slot) => OFFICE_ROOMS.includes(CAMPAIGN[slot].room))
  const first = shuffled(offices, rng)[0]
  return [first, ...shuffled(BOSS_SLOTS.filter((slot) => slot !== first), rng)]
}

function buildOrder(seed, orderVersion) {
  const full = orderVersion === FULL_CAMPAIGN_ORDER
  // Version 1 with seed 0 is the plain, unshuffled order.
  const rng = full ? makeRng(seed ^ 0x531bd34f) : seed ? makeRng((seed ^ 0x9e3779b9) | 0) : null
  const order = new Array(TOTAL_LEVELS)
  // The room pick hashes the seed: neighbouring seeds give the LCG nearly identical first draws.
  bossSlots(rng && makeRng(Math.imul((seed | 0) + orderVersion, 2654435761) ^ 0x2b05517)).forEach((slot, k) => (order[BOSS_STAGES[k]] = slot))
  const fill = CAMPAIGN.map((_, slot) => slot).filter((slot) => !BOSS_SLOTS.includes(slot))
  if (full) {
    arrange(order, FILL_STAGES, fill, rng)
    return order
  }
  order[0] = 0
  let done = 1
  for (const [a, b] of TIERS) {
    const ids = fill.filter((slot) => slot >= a && slot <= b)
    arrange(order, FILL_STAGES.slice(done, done + ids.length), ids, rng)
    done += ids.length
  }
  return order
}

const orderCache = new Map()
function getOrder(seed, orderVersion) {
  const key = `${orderVersion}:${seed}`
  if (!orderCache.has(key)) {
    if (orderCache.size > 32) orderCache.clear()
    orderCache.set(key, buildOrder(seed, orderVersion))
  }
  return orderCache.get(key)
}
export const shuffleOrder = (seed) => [...getOrder(seed, 1)]
// Which campaign slot (0-39) the career `seed` serves at stage `index`.
export function campaignSlot(index, seed = 0, orderVersion = 1) {
  return getOrder(seed, orderVersion)[index]
}

function cloneLevel(def, lang = 'en') {
  return {
    ...def,
    name: roomName(def.room, lang),
    goals: [...def.goals],
    bumpers: def.bumpers ? def.bumpers.map((b) => ({ ...b })) : undefined,
    wall: def.wall ? [...def.wall] : undefined,
    rope: def.rope ? { ...def.rope } : undefined,
    space: SPACE_ROOMS.has(def.room) || def.space ? true : undefined,
    ...(def.quake && { quake: { ...def.quake } }),
    ...(def.lid && { lid: { ...def.lid, ...(def.room === HAUNTED_ROOM && { ghost: GHOST_SEED }) } }),
    ...(def.room === HAUNTED_ROOM && { ghost: { seed: GHOST_SEED } }),
  }
}

// Star goals (% of the 200-drop tank that must land in the bowl). Higher baseline difficulty:
// ~56-59 early, ~63-66 from stage 40 on; calm/low-effect stages from stage 7 add calmGoalBonus()
// (phased in by calmBonusShare, full from stage 16) up to 80%.
export function randomGoals(index, seed = 0) {
  const rng = makeRng(((Math.imul(index + 17, 2654435761) ^ Math.imul(seed | 0, 1597334677)) ^ 0x517cc1b7) | 0)
  const ramp = Math.min(1, Math.max(0, index) / 40)
  const g1 = 56 + Math.round(7 * ramp) + Math.floor(rng() * 4)
  const g2 = Math.min(88, g1 + 14)
  const g3 = Math.min(96, g1 + 24)
  return [g1, g2, g3]
}

// How much of the calm bonus stage `index` asks for: none on stages 1-6, then a linear ramp to all of
// it from stage 16, so early calm stages do not stall ordinary players.
export const calmBonusShare = (index) => Math.min(1, Math.max(0, (index - 5) / 10))

// Extra clear % required when a stage has no major moving hazard, timer, or heavy weather.
export function calmGoalBonus(level) {
  if (!level) return 0
  const moving = (level.bumpers || []).some(movingBumper)
  if (level.quake || level.lid) return 0
  if (level.dog || level.boss || level.pest || level.drunk || level.rope || level.move || moving) return 0
  const wind = Math.abs(level.wind || 0)
  if ((!level.weather || level.weather === 'calm') && wind < 1.0) return 16
  if (!['storm', 'sandstorm', 'snow', 'cold'].includes(level.weather) && wind <= 2.0) return 10
  return 0
}

// Tighter preview length shrinks every stage: 1.75 m on the tutorial down to 0.72 m at stage 39,
// then slowly toward 0.62 m in the endless run.
function guideFor(index) {
  const last = CAMPAIGN.length - 1
  if (index <= last) return Math.round((0.72 + 1.03 * Math.pow(1 - index / last, 1.5)) * 1000) / 1000
  const extra = index - last
  return 0.72 - 0.1 * (extra / (extra + 30))
}

// ---- Endless generator (stage 40+) -------------------------------------------------------------
// Each endless stage starts from the obstacle set of a curated hard/expert stage (so it is known to
// be solvable), then re-rolls the room, climate, wind, bowl motion and the phases of everything that
// moves. Climates are biased to the room's theme. Consecutive stages never share a room or climate.
// Climates a curated layout can be re-rolled into without changing how hard it is to clear, and the
// rooms each climate looks right in.
const COMPAT = {
  calm: ['calm', 'wind', 'rain', 'fog', 'humid'],
  wind: ['wind', 'calm', 'rain', 'fog', 'heat'],
  rain: ['rain', 'wind', 'fog', 'calm', 'humid'],
  fog: ['fog', 'rain', 'calm', 'wind', 'humid'],
  heat: ['heat', 'calm', 'wind', 'humid'],
  cold: ['cold', 'snow', 'fog', 'calm'],
  snow: ['snow', 'cold', 'fog', 'rain'],
  sandstorm: ['sandstorm', 'wind', 'heat'],
  storm: ['storm', 'wind', 'rain', 'sandstorm'],
  humid: ['humid', 'rain', 'fog', 'calm', 'heat'],
  lowgrav: ['lowgrav'],
}
const ROOMS_FOR = {
  calm: [0, 3, 9, 10, 11, 12, 17, 18, 41, 42],
  wind: [2, 4, 5, 8, 11, 12, 16, 9, 40],
  rain: [1, 2, 15, 16, 11, 3, 40, 41],
  fog: [1, 3, 5, 6, 14, 18, 15, 42],
  heat: [0, 4, 7, 10, 17, 18, 40],
  cold: [6, 14, 5, 12],
  snow: [5, 6, 14, 1, 41],
  sandstorm: [4, 18, 7],
  storm: [8, 16, 1, 11],
  humid: [7, 15, 3, 0, 17, 40, 42],
  lowgrav: [13, 19, 3, 14],
}
const ENDLESS_BASES = []
// Layouts the bot clears with a comfortable margin under any re-rolled climate (checked over hundreds
// of endless stages); the tightest curated gauntlets stay campaign-only.
const CAMPAIGN_ONLY = new Set([23, 35, 36, 37, 38])
for (let i = 11; i < CAMPAIGN.length; i++) if (!CAMPAIGN[i].rope && !CAMPAIGN_ONLY.has(i)) ENDLESS_BASES.push(i)
const ROPE_BASES = [18, 27, 28, 29, 32]
const ROPE_ROOMS = [10, 11, 15, 8]

const chains = new Map()
function endlessChain(seed, index) {
  let chain = chains.get(seed)
  if (!chain) {
    if (chains.size > 8) chains.clear()
    chains.set(seed, (chain = []))
  }
  const first = CAMPAIGN.length
  while (chain.length <= index - first) {
    const prev = chain.length ? chain[chain.length - 1] : rawLevel(first - 1, seed)
    chain.push(makeEndless(first + chain.length, seed, prev))
  }
  return chain[index - first]
}

// Endless bosses come about every third stage (gaps of 2 to 4), counted on from the campaign's last one.
const ENDLESS_BOSS_FIRST = TOTAL_LEVELS + 3
const ENDLESS_BOSS_EVERY = 3
// The boss number (0 = first of the career) met at endless stage `index`, or -1.
function endlessBoss(index, seed) {
  const k = Math.round((index - ENDLESS_BOSS_FIRST) / ENDLESS_BOSS_EVERY)
  if (k < 0) return -1
  const jitter = Math.floor(makeRng(Math.imul(k + 11, 2246822519) ^ Math.imul(seed | 0, 3266489917))() * 2)
  return index === ENDLESS_BOSS_FIRST + k * ENDLESS_BOSS_EVERY + jitter ? BOSS_STAGES.length + k : -1
}

// A boss stage re-uses a boss layout (never the previous climate), mostly in an office.
function makeEndlessBoss(index, seed, prev, ordinal, random) {
  let at = ordinal % BOSS_LAYOUTS.length
  while (BOSS_LAYOUTS[at].weather === prev.weather) at = (at + 1) % BOSS_LAYOUTS.length
  const rooms = (random() < 0.75 ? OFFICE_ROOMS : [...BOSS_ROOMS]).filter((r) => r !== prev.room)
  const layout = BOSS_LAYOUTS[at]
  return {
    ...layout,
    room: rooms[Math.floor(random() * rooms.length)],
    bumpers: layout.bumpers?.map((b) => ({ ...b })),
    boss: bossOf(ordinal),
    guide: guideFor(index),
    goals: randomGoals(index, seed),
  }
}

function makeEndless(index, seed, prev) {
  const random = makeRng(((index + 73) ^ 0xc43b92 ^ Math.imul(seed | 0, 2654435761)) | 0)
  const ordinal = endlessBoss(index, seed)
  if (ordinal !== -1) return makeEndlessBoss(index, seed, prev, ordinal, random)
  const roped = random() < 0.12
  const pickFrom = (list) => list[Math.floor(random() * list.length)]
  // A low-gravity layout cannot be re-rolled into another climate: if the previous stage was
  // already low gravity, take another layout.
  let from
  do from = pickFrom(roped ? ROPE_BASES : ENDLESS_BASES)
  while (COMPAT[CAMPAIGN[from].weather].every((w) => w === prev.weather))
  const base = CAMPAIGN[from]
  // Climate from the layout's family, then a room that suits it; never the previous room or climate.
  const weather = pickFrom(COMPAT[base.weather].filter((w) => w !== prev.weather))
  const allRooms = [...Array(20).keys(), 40, 41, 42]
  const roomPool = roped ? ROPE_ROOMS : random() < 0.75 ? ROOMS_FOR[weather] : allRooms
  const room = pickFrom(roomPool.filter((r) => r !== prev.room))
  const jitter = (v, k) => Math.round((v + (random() - 0.5) * 2 * k) * 100) / 100
  // The curated wind direction stays: a layout balanced for a headwind is not the same stage as a tailwind.
  const scale = index / (index + 24)
  const windSign = base.wind ? Math.sign(base.wind) : random() > 0.5 ? -1 : 1
  const windBase = Math.abs(base.wind || (roped ? 1.5 : 2.5))
  const def = {
    from, // curated stage whose obstacle layout this stage re-rolls
    room,
    weather,
    x: jitter(base.x, 0.1),
    wind: Math.round(Math.min(6, windBase * (0.8 + 0.4 * random()) * (0.95 + 0.1 * scale)) * windSign * 10) / 10,
    gust: base.gust ? Math.round(base.gust * (0.8 + 0.4 * random()) * 100) / 100 : 0,
    gustRate: base.gustRate || 1.7,
    phase: Math.round(random() * 2 * Math.PI * 100) / 100,
  }
  if (base.lift) def.lift = base.lift
  if (base.move) {
    def.move = jitter(base.move, 0.08)
    def.rate = jitter(base.rate, 0.1)
  }
  if (base.wall) def.wall = [jitter(base.wall[0], 0.06), base.wall[1]]
  if (base.rope) {
    def.rope = {
      ...base.rope,
      phase: Math.round(random() * 6.28 * 100) / 100,
      sway: Math.round(Math.min(5.5, base.rope.sway + (random() - 0.5)) * 100) / 100,
    }
  }
  if (base.bumpers) {
    def.bumpers = base.bumpers.map((bm) => {
      const copy = { ...bm }
      if (copy.kind === 'pendulum' || copy.kind === 'fan' || copy.kind === 'slider') {
        copy.phase = Math.round(random() * 2 * Math.PI * 100) / 100
        if (copy.rate) copy.rate = jitter(copy.rate, Math.abs(copy.rate) * 0.1)
      }
      return copy
    })
  }
  // Now and then the ground shakes or the lid misbehaves (never both, never in space).
  const hazard = hashUnit(index, seed)
  if (hazard < 0.09 && !SPACE_ROOMS.has(room)) {
    def.quake = {
      period: Math.round((4.8 + 2 * random()) * 10) / 10,
      duration: Math.round((0.8 + 0.6 * random()) * 10) / 10,
      amp: Math.round((3 + 1.4 * random()) * 10) / 10,
      phase: Math.round(2 * random() * 10) / 10,
    }
  } else if (hazard >= 0.09 && hazard < 0.18) def.lid = { seed: 1 + Math.floor(random() * 1e6) }
  def.guide = guideFor(index)
  def.goals = randomGoals(index, seed)
  return def
}

function rawLevel(index, seed = 0, orderVersion = 1) {
  const goals = randomGoals(index, seed)
  if (index < CAMPAIGN.length) {
    if (RESTROOM_STAGES.includes(index)) return restroomLevel(index, seed, orderVersion, goals)
    let picked = CAMPAIGN[campaignSlot(index, seed, orderVersion)]
    const ordinal = BOSS_STAGES.indexOf(index)
    if (ordinal !== -1) picked = { ...BOSS_LAYOUTS[ordinal], room: picked.room, boss: bossOf(ordinal) }
    return { ...picked, goals, guide: guideFor(index) }
  }
  return endlessChain(seed, index)
}

// The full permutation and the challenges are both seeded. Legacy campaigns and endless keep
// their original scheduling rules.
// Boss stages are always life size (urinal.js). With `day` (a UTC date) that day's Reality Check stages
// are served life size too.
export function levelAt(index, seed = 0, lang = 'en', orderVersion = 1, day = null) {
  const level = arcadeLevel(index, seed, lang, orderVersion)
  if (level.boss) return urinalLevel(level, index, ...bossSpot(index, seed), seed, REAL_M, ORIGIN.x)
  return realityPick(day, index) ? realityLevel(level, index, REAL_M, ORIGIN.x) : level
}
function arcadeLevel(index, seed, lang, orderVersion) {
  const level = cloneLevel(rawLevel(index, seed, orderVersion), lang)
  const fullCampaign = index < TOTAL_LEVELS && orderVersion === FULL_CAMPAIGN_ORDER
  if (level.boss) {
    level.boss = { ...level.boss }
    level.timeLimit = BOSS_TIME_LIMIT
    return level
  }
  const warmUp = index < BOSS_STAGES[0]
  if (warmUp) {
    // No dog, pest or drunk before the first boss.
  } else if (index < TOTAL_LEVELS ? campaignDogs(seed, orderVersion).has(index) : DOG_ROOMS.has(level.room) && hasDog(index, seed)) {
    level.dog = dogOf(index, seed)
    level.timeLimit = DOG_TIME_LIMIT
  } else if (PEST_ROOMS[level.room]) {
    level.pest = pestOf(index, seed)
    level.timeLimit = PEST_TIME_LIMIT
  }
  // Timed dog/boss/pest stages already have the clock against you: they never stack with a drunk stickman.
  const drunk = warmUp || level.dog || level.pest ? 0 : drunkOf(index, seed, fullCampaign ? 0 : undefined)
  if (drunk) level.drunk = drunk
  const bonus = Math.round(calmGoalBonus(level) * calmBonusShare(index))
  if (bonus > 0) {
    const g1 = Math.min(80, level.goals[0] + bonus)
    level.goals = [g1, Math.min(90, g1 + 10), Math.min(97, g1 + 17)]
  }
  return level
}

// Reference stages showing every new mechanic (not part of the campaign). Used by the tests and for
// screenshots; the 40-stage campaign copies these shapes.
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

const dogOrders = new Map()
function campaignDogs(seed, orderVersion) {
  const key = `${orderVersion}:${seed}`
  if (dogOrders.has(key)) return dogOrders.get(key)
  if (dogOrders.size > 32) dogOrders.clear()
  const fullCampaign = orderVersion === FULL_CAMPAIGN_ORDER
  const eligible = []
  for (let index = fullCampaign ? BOSS_STAGES[0] : 14; index < TOTAL_LEVELS; index++) {
    if (DOG_ROOMS.has(CAMPAIGN[campaignSlot(index, seed, orderVersion)].room)) eligible.push(index)
  }
  const dogs = new Set(eligible.filter((index) => hasDog(index, seed, fullCampaign ? 0 : undefined)))
  // Reserve a dog before the last slot so the endless boundary stays unchanged.
  const reserve = (indexes) => {
    const pool = fullCampaign ? indexes : indexes.filter((index) => index < TOTAL_LEVELS - 1)
    dogs.add(pool[Math.floor(makeRng(seed ^ 0x362972af)() * pool.length)])
  }
  if (!dogs.size) reserve(eligible)
  // The men's-room visits take no dog. Dropping them afterwards leaves saved campaigns' dogs where they
  // were; only a campaign left without one that can be seen gets another.
  for (const index of RESTROOM_STAGES) dogs.delete(index)
  const open = (index) => !BOSS_STAGES.includes(index) && !RESTROOM_STAGES.includes(index)
  if (![...dogs].some(open)) {
    const inRooms = eligible.filter((index) => open(index) && (fullCampaign || index < TOTAL_LEVELS - 1))
    if (inRooms.length) reserve(inRooms)
    else {
      // A few legacy orders have every late dog room under a visit: the latest earlier one takes the dog.
      for (let index = 13; index >= BOSS_STAGES[0]; index--)
        if (open(index) && DOG_ROOMS.has(CAMPAIGN[campaignSlot(index, seed, orderVersion)].room)) {
          dogs.add(index)
          break
        }
    }
  }
  dogOrders.set(key, dogs)
  return dogs
}
