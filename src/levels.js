import { OFFICE_PLACES, SNAKE, gossipOf } from './office.js'
import { CLUB_PLACES, CLUB_AIRS, isClubPlace, clubOf } from './club.js'
import { CASTS, CURLY, SLEEPER, KIND, ELDER, IDEAS } from './boss.js'
import { ROOM_NAMES, roomName, weatherMeta } from './i18n.js'
import { hasDog, hasClubDog, dogOf, drunkOf, DOG_TIME_LIMIT, DOG_ROOMS, PLACE_DOG_ROOMS, CLUB_DOG_ROOMS } from './dog.js'
import { PEST_ROOMS, CLUB_PEST_ROOMS, hasClubPest, pestOf, PEST_TIME_LIMIT } from './pests.js'
import { hashUnit } from './hazards.js'
import { realityPick, realityLevel } from './reality.js'
import { ORIGIN, REAL_M } from './physics.js'
import { urinalLevel, bossLayout, URINALS, BOSS_LAYOUTS as URINAL_LAYOUTS } from './urinal.js'
import { SPACE_ROOMS, PLACES, ERA_PLACES, OLD_PLACES, isOldPlace, ROPE_PLACES, LOOK_COUNT, MOODS, placesFor, roomWeather, roomMoods, lookMoods } from './places.js'
import { TOILETS, toiletPool } from './toilets.js'
import { compactRoom, specialLayout } from './special-levels.js'
import { tt } from './trial-i18n.js'
import { WILD_FIRST, wildLevel } from './wild.js'
import { stageLuck, WILD_ORDER, MOTION_ORDER, STAFF_ORDER, slotsFor, adaptive, directorIndex, ADAPTIVE_ORDER, ENDLESS_CARD_COUNT, ENDLESS_SPECIAL_CYCLE, ENDLESS_SPECIAL_FIRST, isEndlessCard, isEndlessSpecial } from './stage-codes.js'

export { WILD_ORDER, MOTION_ORDER, STAFF_ORDER, slotsFor, adaptive, directorIndex, ADAPTIVE_ORDER, ENDLESS_CARD_COUNT, ENDLESS_SPECIAL_CYCLE, ENDLESS_SPECIAL_FIRST, isEndlessCard, isEndlessSpecial }

// The original clock is part of saved layouts and visitClock. shortBoss sets the live urinal limit.
export const BOSS_TIME_LIMIT = 25

/* =================================================================================================
 * LEVEL DATA REFERENCE (everything below is plain JSON; physics is a pure function of (level, time))
 *
 * Common   { room 0-68, weather, x (bowl centre, m), goals:[g1,g2,g3] (generated, see randomGoals),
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
 *           20-39 are office washrooms and outdoor or working places (see i18n.js), 40 Bamboo Stilt
 *           House, 41 Japanese House, 42 Haunted Restroom. 43-54 are pictures loaded on demand
 *           (scenes.js): 43 Stadium, 44 Airport Gate, 45 Grand Library, 46 Pharaoh's Tomb, 47 Old Cinema,
 *           48 Supermarket Aisle, 49 Barn, 50 Pirate Cave, 51 Bowling Alley, 52 Night Laundromat,
 *           53 Barber Shop, 54 Swimming Pool. 55-68 are the old places (places.js), pictures too: Dinosaur
 *           Swamp to Gaslit Street.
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
 * Dealt     Order version 3 (PLACES_ORDER) plays the layouts of version 2 but deals more per stage:
 *           room (places.js: none twice in a campaign, none from the last 30 stages in endless), mood
 *           ('comic'|'calm'|'sad'|'horror'), layout (its name, for the career's memory), and on arcade
 *           stages either toiletId or fixture (a urinal-type fixture, see FIXTURES). Stages 1-7 play
 *           a variation of the gentle layouts.
 *
 * Groups    Order version 4 (GROUPS_ORDER) is version 3 with two group scenes: once
 *           a campaign each, and now and then in endless, a visit becomes level.boss.group 'devs' (who
 *           8) or 'flatter' (who 2, with plot 0|1). Versions 1-3 are frozen: saved runs continue on them.
 *           It also adds the office cast (see officeCast): who 11 the sleep leader (urinal only), 12-14
 *           the kind manager, the senior colleague and the ideas man (visitors only).
 *
 * Eras      Order version 5 (ERAS_ORDER), dealt to new runs, is version 4 with the old places among the
 *           rooms: five to nine a campaign, one in stages 2-6, never two stages running. Their toilets,
 *           fixtures and furnishings are those of their time.
 *
 * Boss      level.boss = { variant: 0-2 (glance schedule), level: 1-5 (glance intensity) }, and in
 *           version 3 also look: 0-13 (which men's room), who (which man; otherwise the variant stands
 *           for both) and, now and then, kind: 'visit' (he only comes to talk; who 0-7, else 0-3;
 *           6 is Mr. Idead, 7 the IT man).
 * ================================================================================================= */

// A stage is determined by its index, career seed, and any saved Endless card.
export const TOTAL_LEVELS = 43
export const FULL_CAMPAIGN_ORDER = 2
export const PLACES_ORDER = 3
export const GROUPS_ORDER = 4
export const ERAS_ORDER = 5
export const OFFICE_ORDER = 6
export const CLUB_ORDER = 7
export const SPECIAL_ORDER = 8
const CAMPAIGN_SPECIALS = [
  ['drunk', 'shake', 'fan', 'bell'],
  ['slip', 'flush', 'sensor', 'bidet'],
  ['plane', 'trick', 'zero'],
]
const ENDLESS_SPECIALS = CAMPAIGN_SPECIALS.flat()
// Display stages 10, 14, ... are inserted into the original 43-stage order.
const SPECIAL_SLOTS = ENDLESS_SPECIALS.map((_, i) => 9 + 4 * i)
const hasSpecials = (orderVersion) => orderVersion === SPECIAL_ORDER || adaptive(orderVersion)
export const campaignLength = (orderVersion) => TOTAL_LEVELS + (hasSpecials(orderVersion) ? SPECIAL_SLOTS.length : 0) +
  (slotsFor(orderVersion)?.length || 0)

function expedition(index, seed, orderVersion) {
  const slots = slotsFor(orderVersion)
  // Endless already has frequent office visits. Only landscapes rotate in its expedition slot.
  const landscapes = orderVersion === STAFF_ORDER ? slotsFor(MOTION_ORDER).length : slots.length
  const offset = index - campaignLength(orderVersion)
  // Rotate the introductory five so a new run can avoid the previous opening.
  // Keep the harder encounters later, and maintain the spacing across the Endless boundary.
  const position = offset < 0 ? slots.indexOf(index)
    : offset % ENDLESS_SPECIAL_CYCLE === 2 ? Math.floor(offset / ENDLESS_SPECIAL_CYCLE) % landscapes : -1
  return position >= 0 && position < 5 ? (position + (seed >>> 2)) % 5 : position
}
const priorIndex = (index, version) => index - slotsFor(version).filter(slot => slot < index).length
// The index in the original order, or undefined for an inserted stage.
export function baseStage(index, orderVersion) {
  if (slotsFor(orderVersion))
    return expedition(index, 0, orderVersion) >= 0 ? undefined : baseStage(priorIndex(index, orderVersion), ADAPTIVE_ORDER)
  if (!hasSpecials(orderVersion)) return index
  const offset = index - campaignLength(orderVersion)
  if (offset < 0) {
    if (SPECIAL_SLOTS.includes(index)) return undefined
    return index - SPECIAL_SLOTS.filter((slot) => slot < index).length
  }
  if (isEndlessSpecial(index)) return undefined
  return TOTAL_LEVELS + offset - Math.floor(offset / ENDLESS_SPECIAL_CYCLE)
}
export function endlessCardAt(index, orderVersion, card) {
  index = directorIndex(index, orderVersion)
  if (!adaptive(orderVersion) || !isEndlessSpecial(index)) return undefined
  return isEndlessCard(card) ? card : ((index - ENDLESS_SPECIAL_FIRST) / ENDLESS_SPECIAL_CYCLE) % ENDLESS_CARD_COUNT
}
export const URINAL_FIXTURES = ['eggurinal', 'tallurinal', 'hoodurinal']
// What version 4 added to the deal, and every order after it keeps.
const hasClubs = (orderVersion) => orderVersion === CLUB_ORDER || hasSpecials(orderVersion)
const hasOffices = (orderVersion) => orderVersion === OFFICE_ORDER || hasClubs(orderVersion)
const hasEras = (orderVersion) => orderVersion === ERAS_ORDER || hasOffices(orderVersion)
const isCurrent = (orderVersion) => orderVersion === GROUPS_ORDER || hasEras(orderVersion)
export const isDealt = (orderVersion) => orderVersion === PLACES_ORDER || isCurrent(orderVersion)
// Versions that shuffle the whole campaign together.
export const isFullCampaign = (orderVersion) => orderVersion === FULL_CAMPAIGN_ORDER || isDealt(orderVersion)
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
const NERVES_FULL = 17 // stages after the first men's room until the nerves are at full strength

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
  return getOrder(seed, isDealt(orderVersion) ? FULL_CAMPAIGN_ORDER : orderVersion)[baseStage(index, orderVersion)]
}

// ---- The deal (version 3) ------------------------------------------------------------------------
// Which urinal-type fixtures fit which places (drawn and simulated by fixtures.js). The first four fit
// anywhere, so every place has at least four.
export const ANYWHERE_FIXTURES = ['cornucopia', 'nautilus', 'gramophone', 'waterfall']
const FIXTURE_PLACES = {
  trough: [2, 9, 10, 12, 18, 31, 38, 43, 44, 48, 49, 51],
  ice: [5, 6, 14, 24, 35, 39, 48, 54],
  tyre: [8, 12, 18, 21, 28, 31, 33, 38, 44, 52],
  haybale: [0, 4, 10, 22, 27, 32, 40, 43, 49],
  gargoyle: [11, 14, 15, 22, 42, 45, 46, 47, 50],
  well: [0, 1, 2, 4, 5, 8, 11, 15, 16, 22, 29, 30, 32, 37, 40, 41, 43, 49],
  treetrunk: [0, 1, 2, 5, 15, 24, 29, 30, 37, 39, 40, 41, 50],
  cauldron: [7, 14, 15, 17, 23, 27, 33, 42, 46, 50, 53],
}
export const FIXTURES = [...ANYWHERE_FIXTURES, ...Object.keys(FIXTURE_PLACES)]
// An old place shows the seat of its time; only those whose seat is an older drawing now and then take
// a fixture instead, one of their time.
const OLD_FIXTURES = {
  ...Object.fromEntries(OLD_PLACES.map((room) => [room, []])),
  60: ['cornucopia', 'nautilus', 'well'],
  61: ['treetrunk', 'cauldron', 'haybale', 'well'],
  62: ['gargoyle', 'well', 'cauldron', 'haybale'],
}
// No urinal of a fairground or a farm in an office.
for (const room of OFFICE_PLACES) OLD_FIXTURES[room] = []
export const fixtureSuits = (id, room) => OLD_FIXTURES[room]
  ? OLD_FIXTURES[room].includes(id)
  : ANYWHERE_FIXTURES.includes(id) || !!FIXTURE_PLACES[id]?.includes(room)
export const FIXTURE_GAP = 10 // no fixture twice within this many fixture stages
export const TOILET_GAP = 6 // nor a toilet within this many toilet stages
const RECENT_STAGES = 30 // endless shows no place again within this many stages
export const CAMPAIGN_VISITS = 6 // men's-room stages of a campaign where the man only talks
export const IDEAD = 6 // Mr. Idead: two of those visits, and about every third one in endless
export const IT_MAN = 7 // one of them, and about every fifth one in endless; never next to Mr. Idead

// Gentle layouts for stages 1-7, varied so two careers do not open alike: the climate of the slot
// they replace, one still obstacle or none, and a little wind, lift and distance.
export const EARLY_VARIANTS = 24
export function earlyLayout(weather, n) {
  const shape = [
    {},
    // A floating jet cannot clear a wall under low gravity, so it gets a ceiling to bank off.
    weather === 'lowgrav' ? { bumpers: [ceil(4.1)] } : { wall: [6, 2.1] },
    { bumpers: [ceil(4.2)] },
    { bumpers: [back(4.2)] },
    { bumpers: [cush(6.2, 4.1, 9.6, 3.8)] },
    { bumpers: [cush(7, 4.25, 11.1, 3.9)] },
  ][n % 6]
  const row = Math.floor(n / 6)
  const strength = weather === 'wind' ? 2 + 0.2 * (n % 4) : weather === 'calm' || weather === 'lowgrav' ? 0 : 0.8 + 0.2 * (n % 4)
  return {
    weather,
    x: [9.15, 9.3, 9.45, 9.38][row],
    ...shape,
    ...(strength && { wind: Math.round((row % 2 ? strength : -strength) * 10) / 10 }),
    ...(weather === 'wind' && { gust: 0.6, gustRate: 1.4 }),
    ...(n % 4 === 3 && n % 6 !== 5 && { lift: 0.35 }),
  }
}

const pickOf = (list, random) => list[Math.floor(random() * list.length)]
// One of `list` not among the last `span` of `history`; if all are, the one used longest ago.
function freshPick(list, history, span, random) {
  const last = list.map((id) => history.lastIndexOf(id))
  const fresh = list.filter((_, i) => last[i] === -1 || last[i] < history.length - span)
  return fresh.length ? pickOf(fresh, random) : list[last.indexOf(Math.min(...last))]
}
const comboKey = (place, target, layout) => `${place}|${target}|${layout}`
// Whether a stage may not take `mood` after `moods`: never one mood three times running.
const repeats = (moods, mood) => moods.length > 1 && moods.at(-1) === mood && moods.at(-2) === mood
// The moods the last four stages went without, the longest missing first: the next stage should bring
// one, so that every eight stages in a row have all four.
const overdue = (moods) =>
  MOODS.filter((m) => !moods.slice(-4).includes(m)).sort((a, b) => moods.lastIndexOf(a) - moods.lastIndexOf(b))

// A toilet or a fixture for an arcade stage in `room`.
function dealTarget(history, stage, random) {
  const { room, place, layout, wantFixture, canFixture } = stage
  const unseen = (target) => !history.combos.has(comboKey(place, target, layout))
  const recent = history.toilets.slice(-TOILET_GAP)
  const free = (id) => !recent.includes(id) && unseen(id)
  let pool = toiletPool(room).filter(free)
  // A room whose toilets were all just used takes a fixture, if it may.
  // A narrow basin behind the ceiling and fan of layout 15 is all but out of reach; older orders keep it.
  const barred = history.eras && layout === '15'
  if (!barred && (wantFixture || (canFixture && !pool.length))) {
    const recent = history.fixtures.slice(-(FIXTURE_GAP - 1))
    const fit = FIXTURES.filter((id) => fixtureSuits(id, room) && !recent.includes(id) && unseen(id))
    if (fit.length) {
      // The fixtures made for few places go first, so the ones that fit anywhere are left for later.
      const special = fit.filter((id) => !ANYWHERE_FIXTURES.includes(id))
      const fixture = pickOf(special.length && random() < 0.75 ? special : fit, random)
      history.fixtures.push(fixture)
      return { fixture }
    }
  }
  // An old place never borrows a seat of another time.
  if (!pool.length && isOldPlace(room)) {
    const own = toiletPool(room)
    pool = own.filter(unseen).length ? own.filter(unseen) : own
  }
  if (!pool.length) pool = TOILETS.map((t) => t.id).filter(free)
  const toiletId = pickOf(pool, random)
  history.toilets.push(toiletId)
  return { toiletId }
}

// Order version 4's endless deals from these: the office cast has joined.
const OFFICE_VISITORS = [0, 1, 2, 3, 4, 5, KIND, ELDER, IDEAS]
const OFFICE_GLANCERS = [0, 1, 2, 3, SLEEPER]
// Which man: never the one met last. Visitors are 0-7, the others 0-3 (version 4 has its own lists);
// `special` names Mr. Idead or the IT man, the rest are picked.
function nextWho(history, visit, special, random) {
  // Right after the flatterers, neither of the two comes back alone.
  const met = history.lastGroup === 'flatter' ? CASTS.flatter : []
  history.lastGroup = undefined
  const pool = history.groups ? (visit ? OFFICE_VISITORS : OFFICE_GLANCERS) : [...Array(visit ? IDEAD : 4).keys()]
  const others = pool.filter((who) => who !== history.who && !met.includes(who))
  history.visits.push(visit)
  if (visit) {
    history.sinceIdead = special === IDEAD ? 0 : history.sinceIdead + 1
    history.sinceIt = special === IT_MAN ? 0 : history.sinceIt + 1
  }
  return (history.who = special ?? pickOf(others, random))
}
const remember = (history, place, target, layout, mood) => {
  history.places.push(place)
  history.combos.add(comboKey(place, target, layout))
  history.moods.push(mood)
}

const MENS_STAGES = [...BOSS_STAGES, ...RESTROOM_STAGES].sort((a, b) => a - b)

// Which men's-room stages (numbered in order) are only visits: never the first, never three running.
// Two of them are Mr. Idead's: the first by stage 17, the second at least eight stages after it. One is
// the IT man's, not right before or after one of those.
function campaignVisits(random) {
  const later = shuffled([...MENS_STAGES.keys()].slice(1), random)
  const first = later.find((k) => MENS_STAGES[k] <= 16)
  const second = later.find((k) => MENS_STAGES[k] - MENS_STAGES[first] >= 8)
  const visits = new Set([first, second])
  const room = (k) => {
    const run = (step) => (visits.has(k + step) ? (visits.has(k + 2 * step) ? 2 : 1) : 0)
    return !visits.has(k) && run(-1) + run(1) < 2
  }
  const it = later.find((k) => room(k) && Math.abs(k - first) > 1 && Math.abs(k - second) > 1)
  visits.add(it)
  for (const k of later) if (visits.size < CAMPAIGN_VISITS && room(k)) visits.add(k)
  return { visits, special: new Map([[first, IDEAD], [second, IDEAD], [it, IT_MAN]]) }
}

// Moods for the campaign, from what each place can carry. A search, because the rules look back; an
// overdue mood is tried first. Null when these places cannot satisfy them.
function campaignMoods(carried, random) {
  const moods = []
  let budget = 2000
  const dfs = (i) => {
    if (i === carried.length) return true
    const due = overdue(moods)
    const order = carried[i]
      .map((mood) => [mood, due.includes(mood) ? random() - 2 : random()])
      .sort((a, b) => a[1] - b[1])
    for (const [mood] of order) {
      if ((!i && mood === 'horror') || repeats(moods, mood) || --budget < 0) continue
      moods.push(mood)
      // All four in every eight stages from stage 4 on.
      if ((i < 10 || MOODS.every((m) => moods.lastIndexOf(m) > i - 8)) && dfs(i + 1)) return true
      moods.pop()
    }
    return false
  }
  return dfs(0) ? moods : null
}

const dealCache = new Map()
export const OLD_MIN = 5
export const OLD_MAX = 9
// Which stages of a version 5 campaign are in old places, and in which: one of them in stages 2-6, none
// next to another, as far apart as their number lets the air allow.
function oldRooms(open, bag, random) {
  const fits = new Map(open)
  const stages = [...fits.keys()].sort((a, b) => a - b)
  const chosen = new Map()
  const want = OLD_MIN + Math.floor(random() * (OLD_MAX - OLD_MIN + 1))
  const take = (index) => {
    const taken = new Set(chosen.values())
    const room = bag.find((r) => isOldPlace(r) && !taken.has(r) && fits.get(index).includes(r))
    if (room !== undefined) chosen.set(index, room)
  }
  for (const index of shuffled(stages.filter((i) => i >= 1 && i <= 5), random)) if (!chosen.size) take(index)
  for (let gap = Math.floor(TOTAL_LEVELS / want); gap >= 2 && chosen.size < want; gap--)
    for (const index of shuffled(stages, random))
      if (chosen.size < want && [...chosen.keys()].every((other) => Math.abs(other - index) >= gap)) take(index)
  return chosen
}
// Version 4's office cast, laid over the men's rooms with a stream of its own, so earlier picks stay.
// The ideas man has Mr. Idead's second visit; the kind manager and the senior colleague share the one
// ordinary visit and one glance stage made into a visit; the sleep leader takes a glance stage; and the
// curly man is met at the urinal at least once. The first men's room stays as it was.
function officeCast(men, seed) {
  const random = makeRng(Math.imul(seed | 0, 2654435761) ^ 0xbb67ae85)
  // The first of `list` that passes each wish in turn; a wish nothing meets is dropped.
  const choose = (list, ...wishes) =>
    pickOf(wishes.reduce((from, wish) => (from.some(wish) ? from.filter(wish) : from), list), random)
  const stages = [...men.keys()]
  men[stages.filter((k) => men[k].who === IDEAD).at(-1)].who = IDEAS
  const [one, other] = shuffled([KIND, ELDER], random)
  let ordinary = men.findIndex((d) => d.visit && !d.group && ![IDEAD, IT_MAN, IDEAS].includes(d.who))
  // Whether a visit at k would make three in a row.
  const crowded = (k) => [k - 2, k - 1, k].some((s) => [s, s + 1, s + 2].every((j) => j === k || men[j]?.visit))
  const room = () => {
    const first = men.findIndex((d) => d.visit)
    return stages.filter((k) => k > first && !men[k].visit && !crowded(k))
  }
  if (!room().length) {
    // Every other men's room would make three visits running: the ordinary visit moves to open one.
    const from = ordinary,
      beside = [men[from - 1], men[from + 1]]
    for (const to of shuffled(stages.filter((k) => k > 0 && !men[k].visit), random)) {
      men[from].visit = false
      const fits = !crowded(to)
      men[to].visit = true
      if (fits && !men.find((d) => d.visit).group && room().length) {
        ordinary = to
        break
      }
      men[to].visit = false
      men[from].visit = true
    }
    if (ordinary !== from)
      men[from].who = choose(OFFICE_GLANCERS.filter((who) => who !== SLEEPER && beside.every((d) => d?.who !== who) &&
        !(beside.some((d) => d?.group === 'flatter') && CASTS.flatter.includes(who))))
  }
  men[ordinary].who = one
  const added = choose(room(),
    (k) => !men[k - 1]?.group && !men[k + 1]?.group,
    (k) => k >= 2) // boss level 2 or more
  Object.assign(men[added], { visit: true, who: other })
  const glances = () => stages.filter((k) => k > 0 && !men[k].visit)
  men[choose(glances(), (k) => k < men.length / 2)].who = SLEEPER
  if (!men.some((d) => !d.visit && d.who === CURLY))
    men[choose(glances().filter((k) => men[k].who !== SLEEPER && men[k - 1].who !== CURLY && men[k + 1]?.who !== CURLY))].who = CURLY
}
// Version 4's two group scenes, laid over a version 3 campaign: only who drops in changes. They take
// two of the visits that are neither Mr. Idead's nor the IT man's, never the first visit and never
// next to each other; where no two such visits exist, one visit moves to another men's room first.
function groupDeal(seed, orderVersion = GROUPS_ORDER) {
  const key = `${orderVersion}:${seed}`
  if (groupCache.has(key)) return groupCache.get(key)
  if (groupCache.size > 32) groupCache.clear()
  const base = campaignDeal(seed, hasEras(orderVersion) ? ERAS_ORDER : PLACES_ORDER)
  const random = makeRng(Math.imul(seed | 0, 2654435761) ^ 0x6a09e667)
  const men = MENS_STAGES.map((index) => ({ ...base.deals[index] }))
  const first = men.findIndex((d) => d.visit)
  const special = (d) => d.who === IDEAD || d.who === IT_MAN
  const pairs = () => {
    const open = [...men.keys()].filter((k) => k > first && men[k].visit && !special(men[k]))
    return open.flatMap((a) => open.filter((b) => Math.abs(a - b) > 1).map((b) => [a, b]))
  }
  // The man of stage k as an ordinary deal would pick him: unlike both his neighbours and `not`.
  const another = (k, not = []) =>
    pickOf([...Array(men[k].visit ? IDEAD : 4).keys()].filter((who) =>
      who !== men[k - 1]?.who && who !== men[k + 1]?.who && !not.includes(who)), random)
  if (!pairs().length) {
    const spare = [...men.keys()].filter((k) => k > first && men[k].visit && !special(men[k]))
    const run = () => men.some((d, k) => d.visit && men[k + 1]?.visit && men[k + 2]?.visit)
    const moves = shuffled(spare.flatMap((from) => [...men.keys()].filter((to) => to > first && !men[to].visit).map((to) => [from, to])), random)
    for (const [from, to] of moves) {
      men[from].visit = false
      men[to].visit = true
      if (!run() && pairs().length) {
        men[from].who = another(from)
        men[to].who = another(to)
        break
      }
      men[from].visit = true
      men[to].visit = false
    }
  }
  const all = pairs()
  const [flat, devs] = all[Math.floor(random() * all.length)]
  Object.assign(men[devs], { who: CASTS.devs[0], group: 'devs' })
  Object.assign(men[flat], { who: CASTS.flatter[1], group: 'flatter', plot: (seed >>> 0) % 2 })
  for (const k of [flat - 1, flat + 1])
    if (men[k] && CASTS.flatter.includes(men[k].who)) men[k].who = another(k, CASTS.flatter)
  officeCast(men, seed)
  const deals = [...base.deals]
  MENS_STAGES.forEach((index, k) => (deals[index] = men[k]))
  // Endless goes on from here.
  const last = men.at(-1)
  const visitors = men.filter((d) => d.visit).map((d) => d.who)
  const history = {
    ...base.history,
    who: last.who,
    visits: men.map((d) => d.visit),
    sinceIdead: visitors.length - 1 - visitors.lastIndexOf(IDEAD),
    sinceIt: visitors.length - 1 - visitors.lastIndexOf(IT_MAN),
    lastGroup: last.group,
    groups: true,
    plots: (seed >>> 0) % 2 + 1,
    sinceDevs: men.length - 1 - devs,
    sinceFlat: men.length - 1 - flat,
  }
  const dealt = { deals, history }
  groupCache.set(key, dealt)
  return dealt
}
const groupCache = new Map()

// ---- Version 6: office places --------------------------------------------------------------------------
// Six of the fourteen men's-room stages of version 5 are played in office places instead: arcade stages with
// colleagues whispering (office.js). Stage 5 is always one, and no two of the six follow each other among the
// men's rooms. The eight that are left keep the first men's room, Mr. Idead, the IT man and both groups, have
// the snake boss once or twice, one of those who help or have ideas unless he comes twice, and one man asleep
// or curly at the urinal. At most three visits run on.
export const OFFICE_STAGES = 6
const AIR_FOR = { calm: 'calm', heat: 'heat', cold: 'cold', humid: 'humid', rain: 'calm', wind: 'calm', fog: 'calm',
  snow: 'cold', sandstorm: 'heat', storm: 'humid' }
const DRAFT = 0.4 // what is left of an outdoor wind indoors
const OFFICE_TOILETS = ['classic', 'smart', 'squat', 'gold']

// The layouts no stage of the campaign shows: those the men's-room stages cover.
function officeLevel({ slot, variant, air }, { goals, guide }) {
  if (variant !== undefined) return { ...earlyLayout(air, variant), goals, guide }
  const def = CAMPAIGN[slot]
  return { ...def, weather: AIR_FOR[def.weather], ...(def.wind && { wind: Math.round(def.wind * DRAFT * 10) / 10 }),
    ...(def.gust && { gust: Math.round(def.gust * DRAFT * 100) / 100 }), goals, guide }
}

function officeStages(random) {
  const first = MENS_STAGES.indexOf(4)
  for (;;) {
    const at = [first]
    for (const k of shuffled([...MENS_STAGES.keys()].slice(1), random))
      if (at.length < OFFICE_STAGES && at.every((o) => Math.abs(o - k) > 1)) at.push(k)
    if (at.length === OFFICE_STAGES) return at.sort((a, b) => a - b)
  }
}

// Who is in the eight men's rooms that are left: `men` are version 5's, the first stays.
function officeMen(men, kept, random) {
  const of = (test) => men.find(test)
  const visitor = (who) => ({ who, visit: true })
  const first = men[0]
  const free = pickOf([KIND, ELDER, IDEAS, SNAKE], random)
  const glance = first.who === CURLY || random() < 0.5 ? SLEEPER : CURLY
  const cast = [of((d) => d.who === IDEAD), of((d) => d.who === IT_MAN), of((d) => d.group === 'devs'),
    of((d) => d.group === 'flatter'), visitor(SNAKE), visitor(free), { who: glance, visit: false }]
  const flat = (d) => d?.group === 'flatter'
  const fits = (order) => {
    const row = [first, ...order]
    let run = 0
    for (let n = 1; n < row.length; n++) {
      const a = row[n - 1], b = row[n]
      run = b.visit ? run + 1 : 0
      if (run > 3 || a.who === b.who) return false
      if ((a.group && b.group) || [a.who, b.who].sort().join() === `${IDEAD},${IT_MAN}`) return false
      if ((flat(a) && CASTS.flatter.includes(b.who)) || (flat(b) && CASTS.flatter.includes(a.who))) return false
    }
    return MENS_STAGES[kept[1 + order.findIndex((d) => d.who === IDEAD)]] <= 16
  }
  for (let tries = 0; tries < 2000; tries++) {
    const order = shuffled(cast, random)
    if (fits(order)) return [first, ...order]
  }
  return [first, ...cast]
}

const officeCache = new Map()
function officeDeal(seed) {
  if (officeCache.has(seed)) return officeCache.get(seed)
  if (officeCache.size > 32) officeCache.clear()
  const base = groupDeal(seed, ERAS_ORDER)
  const random = makeRng(Math.imul(seed | 0, 2654435761) ^ 0x1f83d9ab)
  const deals = base.deals.map((d) => ({ ...d }))
  const men = MENS_STAGES.map((index) => base.deals[index])
  const offices = officeStages(random)
  const kept = [...men.keys()].filter((k) => !offices.includes(k))
  const left = officeMen(men, kept, random)
  kept.forEach((k, n) => {
    const { who, visit, group, plot } = left[n]
    const { room, look, layout } = men[k]
    deals[MENS_STAGES[k]] = { room, look, layout, who, visit, ...(group && { group }), ...(plot !== undefined && { plot }) }
  })
  const rooms = shuffled(OFFICE_PLACES, random)
  const spare = MENS_STAGES.map((index) => campaignSlot(index, seed, PLACES_ORDER))
    .filter((slot) => !CAMPAIGN[slot].rope && CAMPAIGN[slot].weather !== 'lowgrav')
  const variants = [...Array(EARLY_VARIANTS).keys()].filter((v) => !base.deals.some((d) => d.variant === v))
  const snake = 1 + Math.floor(random() * (OFFICE_STAGES - 1))
  offices.forEach((k, n) => {
    const index = MENS_STAGES[k]
    const deal = (deals[index] = { office: true, room: rooms[n], gossip: 1 + Math.floor(random() * 0x7ffffffe),
      ...(n === snake && { snake: true }) })
    if (index < EARLY_STAGES) {
      Object.assign(deal, { variant: pickOf(variants, random), air: pickOf(['calm', 'cold', 'humid'], random) })
      deal.layout = `e-${deal.air}-${deal.variant}`
      deal.move = false
    } else {
      // The one nearest to this point of the run.
      const near = (slot) => Math.abs(slot - (index * (CAMPAIGN.length - 1)) / (TOTAL_LEVELS - 1))
      const slot = spare.splice(spare.indexOf([...spare].sort((a, b) => near(a) - near(b))[0]), 1)[0]
      Object.assign(deal, { slot, layout: String(slot), move: !!CAMPAIGN[slot].move })
    }
    const around = deals.slice(Math.max(0, index - 3), index + 4).map((d) => d.toiletId)
    const fresh = OFFICE_TOILETS.filter((id) => toiletPool(deal.room).includes(id) && !around.includes(id))
    deal.toiletId = pickOf(fresh.length ? fresh : toiletPool(deal.room), random)
  })
  const carried = deals.map((d) => (d.look === undefined ? roomMoods(d.room) : lookMoods(d.look)))
  let moods = null
  for (let tries = 0; !moods && tries < 30; tries++) moods = campaignMoods(carried, random)
  deals.forEach((d, i) => (d.mood = moods?.[i] ?? (carried[i].includes(d.mood) ? d.mood : carried[i][0])))
  const history = { ...base.history, places: deals.map((d) => (d.look === undefined ? 'r' + d.room : 'w' + d.look)),
    moods: deals.map((d) => d.mood), toilets: [...base.history.toilets], combos: new Set(base.history.combos) }
  const row = left
  const visitors = row.filter((d) => d.visit).map((d) => d.who)
  const since = (who) => visitors.length - 1 - visitors.lastIndexOf(who)
  Object.assign(history, { who: row.at(-1).who, lastGroup: row.at(-1).group, visits: row.map((d) => d.visit),
    sinceIdead: since(IDEAD), sinceIt: since(IT_MAN),
    sinceDevs: row.length - 1 - row.findIndex((d) => d.group === 'devs'),
    sinceFlat: row.length - 1 - row.findIndex((d) => d.group === 'flatter') })
  const dealt = { deals, history }
  officeCache.set(seed, dealt)
  return dealt
}

// ---- Version 7: bar/club, curved urinals, horror trembling, boosted dogs/bugs, guaranteed Mr. Sleep ----
const clubCache = new Map()
function clubDeal(seed) {
  if (clubCache.has(seed)) return clubCache.get(seed)
  if (clubCache.size > 32) clubCache.clear()
  const base = officeDeal(seed)
  const random = makeRng(Math.imul(seed | 0, 2654435761) ^ 0x9e3779b9)
  const deals = base.deals.map((d) => ({ ...d, ...(d.club && { club: { ...d.club } }) }))

  // 1. Guarantee Mr. Sleep (SLEEPER = 11) in 100% of campaigns.
  const menIdx = MENS_STAGES.filter((idx) => deals[idx].look !== undefined)
  if (!menIdx.some((idx) => deals[idx].who === SLEEPER)) {
    const pick = menIdx.find((idx, k) => k > 0 && !deals[idx].visit &&
      deals[menIdx[k - 1]]?.who !== SLEEPER && deals[menIdx[k + 1]]?.who !== SLEEPER)
      ?? menIdx.find((idx, k) => k > 0 && !deals[idx].visit)
    if (pick !== undefined) deals[pick].who = SLEEPER
  }

  // 2. Place all 3 Bar/Club rooms (79, 80, 81) into spaced stationary non-special arcade stages.
  const bands = [[5, 14], [15, 28], [29, TOTAL_LEVELS - 1]]
  const clubSlots = []
  const okClub = (i) => {
    const d = deals[i]
    return d && d.look === undefined && !d.office && !d.move && !isOldPlace(d.room) &&
      d.room !== HAUNTED_ROOM && !SPACE_ROOMS.has(d.room) &&
      !CAMPAIGN[campaignSlot(i, seed, PLACES_ORDER)]?.rope &&
      clubSlots.every((o) => Math.abs(o - i) >= 2)
  }
  for (const [lo, hi] of bands) {
    const pool = []
    for (let i = lo; i <= hi; i++) if (okClub(i)) pool.push(i)
    if (pool.length) clubSlots.push(pickOf(pool, random))
  }
  if (clubSlots.length < CLUB_PLACES.length) {
    for (let i = 5; i < TOTAL_LEVELS && clubSlots.length < CLUB_PLACES.length; i++)
      if (!clubSlots.includes(i) && deals[i].look === undefined && !deals[i].office && !deals[i].move &&
        !isOldPlace(deals[i].room) && deals[i].room !== HAUNTED_ROOM && !SPACE_ROOMS.has(deals[i].room))
        clubSlots.push(i)
  }
  clubSlots.sort((a, b) => a - b)
  const clubRooms = shuffled(CLUB_PLACES, random)
  const clubUrinal = { 79: 'hoodurinal', 80: 'eggurinal', 81: 'tallurinal' }
  clubSlots.forEach((idx, n) => {
    const room = clubRooms[n]
    const d = deals[idx]
    const prevAir = deals[idx - 1]?.air || deals[idx - 1]?.weather
    const nextAir = deals[idx + 1]?.air || deals[idx + 1]?.weather
    const airs = CLUB_AIRS.filter((a) => a !== prevAir && a !== nextAir)
    d.room = room
    d.club = clubOf(seed + idx + 1, room)
    d.air = pickOf(airs.length ? airs : CLUB_AIRS, random)
    d.fixture = clubUrinal[room]
    delete d.toiletId
    d.move = false
    d.mood = random() < 0.65 ? 'comic' : 'calm'
  })

  // 3. Replace many easy toilets with curved men's urinals:
  //    - 3 of the 6 office stages (stationary) -> eggurinal / tallurinal
  const officeIdx = shuffled(
    deals.map((d, i) => (d.office && !d.move ? i : -1)).filter((i) => i >= 0),
    random,
  )
  let lastUrinal = ''
  for (const idx of officeIdx.slice(0, 3)) {
    const choices = ['eggurinal', 'tallurinal'].filter((id) => id !== lastUrinal)
    deals[idx].fixture = lastUrinal = pickOf(choices.length ? choices : ['eggurinal', 'tallurinal'], random)
    delete deals[idx].toiletId
  }
  //    - ~55% of remaining stationary non-warmUp, non-old, non-haunted, non-layout-15 toilet stages -> URINAL_FIXTURES
  for (let i = 2; i < TOTAL_LEVELS; i++) {
    const d = deals[i]
    if (d.look !== undefined || d.club || d.office || d.fixture || d.move || isOldPlace(d.room) ||
      d.room === HAUNTED_ROOM || d.layout === '15') continue
    if (random() < 0.55) {
      const choices = URINAL_FIXTURES.filter((id) => id !== lastUrinal)
      d.fixture = lastUrinal = pickOf(choices.length ? choices : URINAL_FIXTURES, random)
      delete d.toiletId
    }
  }

  // Re-solve moods if a club room forced a neighbour rule issue.
  const carried = deals.map((d) => (d.look === undefined ? roomMoods(d.room) : lookMoods(d.look)))
  let moods = null
  for (let tries = 0; !moods && tries < 30; tries++) moods = campaignMoods(carried, random)
  if (moods) deals.forEach((d, i) => (d.mood = moods[i]))

  const places = deals.map((d) => (d.look === undefined ? 'r' + d.room : 'w' + d.look))
  const fixtures = deals.filter((d) => d.fixture).map((d) => d.fixture)
  const toilets = deals.filter((d) => d.toiletId).map((d) => d.toiletId)
  const combos = new Set(deals.map((d, i) => comboKey(places[i], d.urinal || d.fixture || d.toiletId || '', d.layout)))
  const history = {
    ...base.history,
    clubs: true,
    places,
    moods: deals.map((d) => d.mood),
    fixtures,
    toilets,
    combos,
  }
  const dealt = { deals, history }
  clubCache.set(seed, dealt)
  return dealt
}

const dealOf = (seed, orderVersion) => hasClubs(orderVersion) ? clubDeal(seed)
  : orderVersion === OFFICE_ORDER ? officeDeal(seed)
  : isCurrent(orderVersion) ? groupDeal(seed, orderVersion) : campaignDeal(seed)

function campaignDraw(seed) {
  const random = makeRng(Math.imul(seed | 0, 2654435761) ^ 0x3c6ef372)
  const looks = shuffled([...Array(LOOK_COUNT).keys()], random)
  return { random, looks }
}

// Everything version 3 decides for the campaign, stage by stage; and version 5, with its old places.
function campaignDeal(seed, orderVersion = PLACES_ORDER) {
  const key = `${orderVersion}:${seed}`
  const eras = orderVersion === ERAS_ORDER
  if (dealCache.has(key)) return dealCache.get(key)
  if (dealCache.size > 32) dealCache.clear()
  const { random, looks } = campaignDraw(seed)
  const variants = shuffled([...Array(EARLY_VARIANTS).keys()], random)
  const { visits, special } = campaignVisits(random)
  const history = { eras, places: [], moods: [], fixtures: [], toilets: [], combos: new Set(), visits: [], sinceIdead: 0, sinceIt: 0 }
  const deals = Array.from({ length: TOTAL_LEVELS }, () => null)
  MENS_STAGES.forEach((index, k) => {
    const visit = visits.has(k)
    deals[index] = { room: OFFICE_ROOMS[looks[k] % 3], look: looks[k], who: nextWho(history, visit, special.get(k), random), visit, layout: 'b' + k }
  })
  const open = []
  for (let index = 0; index < TOTAL_LEVELS; index++) {
    if (deals[index]) continue
    const slot = campaignSlot(index, seed, PLACES_ORDER)
    const def = CAMPAIGN[slot]
    const deal = (deals[index] = { layout: String(slot), move: !!def.move })
    if (index < EARLY_STAGES && def.weather !== 'storm' && def.weather !== 'sandstorm') {
      deal.variant = variants.pop()
      deal.layout = `e-${def.weather}-${deal.variant}`
      deal.move = false
    }
    open.push([index, placesFor(def.weather, deal.variant === undefined && !!def.rope, eras)])
  }
  // No old place has weak gravity: where every one of stages 2-6 has it, one of them is calm instead.
  const early = open.filter(([index]) => index >= 1 && index <= 5)
  if (eras && !early.some(([, fit]) => fit.some(isOldPlace))) {
    const calm = early.find(([index]) => deals[index].variant !== undefined)
    deals[calm[0]].air = 'calm'
    deals[calm[0]].layout = `e-calm-${deals[calm[0]].variant}`
    calm[1] = placesFor('calm', false, true)
  }
  // The layouts that suit the fewest rooms choose first, so none is left without one.
  open.sort((a, b) => a[1].length - b[1].length)
  let moods = null
  // Now and then the rooms drawn cannot carry the moods in turn: draw them again.
  for (let tries = 0; !moods && tries < 30; tries++) {
    const bag = shuffled(eras ? ERA_PLACES : PLACES, random)
    const old = eras ? oldRooms(open, bag, random) : new Map()
    const used = new Set(old.values())
    for (const [index, fit] of open) {
      const room = old.get(index) ?? bag.find((r) => !isOldPlace(r) && !used.has(r) && fit.includes(r)) ?? fit[0]
      used.add(room)
      deals[index].room = room
    }
    moods = campaignMoods(deals.map((d) => (d.look === undefined ? roomMoods(d.room) : lookMoods(d.look))), random)
  }
  // Half of the arcade stages from stage 3 get a fixture, never one with a moving bowl.
  const arcade = [...deals.keys()].filter((index) => index >= BOSS_STAGES[0] && deals[index].look === undefined)
  let wanted = Math.round(arcade.length / 2)
  let able = arcade.filter((index) => !deals[index].move).length
  deals.forEach((deal, index) => {
    deal.mood = moods[index]
    if (deal.look !== undefined)
      return remember(history, 'w' + deal.look, bossSpot(index, 0)[0], deal.layout, deal.mood)
    const place = 'r' + deal.room
    const stage = { room: deal.room, place, layout: deal.layout }
    if (index < BOSS_STAGES[0]) {
      // The warm-up is on a toilet, now and then on the easy horn.
      if (random() < 0.2 && !history.fixtures.length && fixtureSuits('cornucopia', deal.room))
        history.fixtures.push((deal.fixture = 'cornucopia'))
      else Object.assign(deal, dealTarget(history, stage, random))
    } else {
      const wantFixture = !deal.move && random() * able < wanted
      if (!deal.move) able--
      Object.assign(deal, dealTarget(history, { ...stage, wantFixture, canFixture: !deal.move }, random))
      if (deal.fixture && wanted > 0) wanted--
    }
    remember(history, place, deal.fixture || deal.toiletId, deal.layout, deal.mood)
  })
  const dealt = { deals, history }
  dealCache.set(key, dealt)
  return dealt
}
const openingKey = (d, index, seed) => d.look === undefined
  ? `c:r${d.room}|${d.fixture || d.toiletId}|${d.layout}`
  : `c:w${d.look}|${d.urinal || bossSpot(index, seed)[0]}|${d.layout}`

// The two opening washrooms and first landscape come from small pools. Check
// their keys before spending the new-run budget dealing the whole campaign.
export function staffOpeningKeys(seed) {
  const { looks } = campaignDraw(seed)
  const washroom = k => openingKey({ look: looks[k], layout: 'b' + k }, MENS_STAGES[k], seed)
  return [washroom(0), openingKey(levelAt(4, seed, 'en', STAFF_ORDER)), washroom(1)]
}

// What a new career shows in its first `count` stages, for the memory kept across runs.
export function openingDeal(seed, count = 8, orderVersion = CLUB_ORDER) {
  const original = clubDeal(seed).deals
  const deals = Array.from({ length: campaignLength(orderVersion) }, (_, i) => i).slice(0, count).map((index) => {
    const base = baseStage(index, orderVersion)
    if (base !== undefined) return original[base]
    const level = levelAt(index, seed, 'en', orderVersion)
    return level.boss ? { ...level, look: level.boss.look } : level
  })
  const arcade = deals.filter((d) => d.look === undefined)
  return {
    places: deals.map((d) => (d.look === undefined ? 'r' + d.room : 'w' + d.look)),
    layouts: arcade.map((d) => 'l:' + d.layout),
    targets: arcade.map((d) => (d.fixture ? 'f:' + d.fixture : 't:' + d.toiletId)),
    stages: deals.map((d, i) => openingKey(d, baseStage(i, orderVersion), seed)),
  }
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
  if (level.quake || level.lid || level.fright || level.gossip) return 0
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
// `dealt` is the version 3 chain: the same layouts, with the rest dealt from the career so far.
function endlessChain(seed, index, dealt = 0) {
  const key = `${dealt}:${seed}`
  let chain = chains.get(key)
  if (!chain) {
    if (chains.size > 8) chains.clear()
    let history = null
    if (dealt) {
      const h = dealOf(seed, dealt).history
      history = { ...h, eras: hasEras(dealt), places: [...h.places], moods: [...h.moods], fixtures: [...h.fixtures], toilets: [...h.toilets], combos: new Set(h.combos), visits: [...h.visits] }
    }
    chains.set(key, (chain = { levels: [], history }))
  }
  const first = CAMPAIGN.length
  const { levels, history } = chain
  while (levels.length <= index - first) {
    const at = first + levels.length
    const prev = levels.length ? levels[levels.length - 1] : rawLevel(first - 1, seed)
    levels.push(makeEndless(at, seed, prev, history))
  }
  return levels[index - first]
}
// The stream that deals is its own, so the layouts are those of version 2.
const dealRng = (index, seed) => makeRng(Math.imul(index + 1009, 2246822519) ^ Math.imul(seed | 0, 3266489917))

// Whether an old place has a toilet or fixture it has not shown with this layout.
const unshown = (history, room, layout) =>
  [...toiletPool(room), ...FIXTURES.filter((id) => fixtureSuits(id, room))].some(
    (id) => !history.combos.has(comboKey('r' + room, id, layout)))
// A room for an endless stage: one the climate suits, not shown lately and, when a mood is overdue,
// one that can carry it.
function dealRoom(history, weather, roped, random, layout) {
  let keys = placesFor(weather, roped, history.eras).map((r) => 'r' + r)
  if (history.eras) {
    // Never two old places running.
    const after = history.places.at(-1)?.[0] === 'r' && isOldPlace(+history.places.at(-1).slice(1))
    const can = keys.filter((k) => !isOldPlace(+k.slice(1)) || (!after && unshown(history, +k.slice(1), layout)))
    if (can.length) keys = can
  }
  const recent = history.places.slice(-RECENT_STAGES)
  const due = overdue(history.moods)[0]
  // The few places a tightrope or low gravity can use are left to them while others are to be had.
  const scarce = (r) => (!roped && ROPE_PLACES.has(r)) || (weather !== 'lowgrav' && (r === 3 || r === 14))
  let list = keys.filter((k) => !recent.includes(k))
  const carrying = list.filter((k) => roomMoods(+k.slice(1)).includes(due))
  if (carrying.length) list = carrying
  const spare = list.filter((k) => !scarce(+k.slice(1)))
  if (spare.length) list = spare
  return +freshPick(list.length ? list : keys, history.places, RECENT_STAGES, random).slice(1)
}
function dealMood(history, carried, random) {
  const due = overdue(history.moods).find((m) => carried.includes(m))
  if (due) return due
  const free = carried.filter((m) => !repeats(history.moods, m))
  return pickOf(free.length ? free : carried, random)
}
// An endless men's room: not among the last visited, and not one that had this urinal and layout.
function dealBoss(history, level, ordinal, random) {
  const layout = 'b' + (ordinal % BOSS_LAYOUTS.length)
  const urinal = URINALS[ordinal % URINALS.length].id
  const all = [...Array(LOOK_COUNT).keys()].map((n) => 'w' + n)
  const unseen = all.filter((k) => !history.combos.has(comboKey(k, urinal, layout)))
  const due = overdue(history.moods)[0]
  const recent = history.places.slice(-RECENT_STAGES)
  const carrying = unseen.filter((k) => !recent.includes(k) && lookMoods(+k.slice(1)).includes(due))
  const place = freshPick(carrying.length ? carrying : unseen.length ? unseen : all, history.places, RECENT_STAGES, random)
  const look = +place.slice(1)
  const visit = !(history.visits.at(-1) && history.visits.at(-2)) && random() < 0.5
  level.room = OFFICE_ROOMS[look % 3]
  level.layout = layout
  level.mood = dealMood(history, lookMoods(look), random)
  const special =
    !visit ? undefined
    : history.sinceIdead >= 2 && history.who !== IT_MAN ? IDEAD
    : history.sinceIt >= 4 && history.who !== IDEAD ? IT_MAN
    : undefined
  // Version 4: now and then a group, where an ordinary visitor would have come.
  let group
  if (history.groups) {
    if (visit && !special && !history.lastGroup) {
      if (history.sinceDevs >= 14) group = 'devs'
      else if (history.sinceFlat >= 14 && !CASTS.flatter.includes(history.who)) group = 'flatter'
    }
    history.sinceDevs = group === 'devs' ? 0 : history.sinceDevs + 1
    history.sinceFlat = group === 'flatter' ? 0 : history.sinceFlat + 1
  }
  const who = nextWho(history, visit, group ? CASTS[group].at(group === 'devs' ? 0 : 1) : special, random)
  history.lastGroup = group
  level.boss = { ...level.boss, look, who, ...(visit && { kind: 'visit' }), ...(group && { group }),
    ...(group === 'flatter' && { plot: history.plots++ % 2 }) }
  remember(history, place, urinal, layout, level.mood)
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

function makeEndless(index, seed, prev, history) {
  const random = makeRng(((index + 73) ^ 0xc43b92 ^ Math.imul(seed | 0, 2654435761)) | 0)
  const ordinal = endlessBoss(index, seed)
  if (ordinal !== -1) {
    const level = makeEndlessBoss(index, seed, prev, ordinal, random)
    if (history) dealBoss(history, level, ordinal, dealRng(index, seed))
    return level
  }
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
  let room = pickFrom(roomPool.filter((r) => r !== prev.room))
  const own = history && dealRng(index, seed)
  if (history) room = dealRoom(history, weather, !!base.rope, own, String(from))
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
  if (history) {
    def.layout = String(from)
    if (history.clubs && !def.move && !base.rope && !SPACE_ROOMS.has(room) &&
      !history.places.slice(-10).some((p) => p[0] === 'r' && isClubPlace(+p.slice(1))) && own() < 0.24) {
      const pickClub = pickOf(CLUB_PLACES, own)
      def.room = room = pickClub
      const clubAirs = CLUB_AIRS.filter((a) => a !== prev.weather)
      def.weather = pickOf(clubAirs.length ? clubAirs : CLUB_AIRS, own)
      def.club = clubOf(seed + index + 1, pickClub)
      def.fixture = ['hoodurinal', 'eggurinal', 'tallurinal'][pickClub - 79]
      def.mood = own() < 0.65 ? 'comic' : 'calm'
      delete def.quake
      delete def.lid
      def.drunk = Math.round((0.78 + 0.18 * hashUnit(index, seed + 91)) * 100) / 100
      if (def.wind) def.wind = Math.round(def.wind * DRAFT * 10) / 10
      if (def.gust) def.gust = Math.round(def.gust * DRAFT * 100) / 100
    } else {
      def.mood = dealMood(history, roomMoods(room), own)
      const place = 'r' + room
      if (history.clubs && !def.move && !isOldPlace(room) && room !== HAUNTED_ROOM && own() < 0.52) {
        const lastFix = history.fixtures.at(-1)
        const pool = URINAL_FIXTURES.filter((id) => id !== lastFix)
        def.fixture = pickOf(pool.length ? pool : URINAL_FIXTURES, own)
        history.fixtures.push(def.fixture)
      } else {
        Object.assign(def, dealTarget(history, { room, place, layout: def.layout, wantFixture: !def.move && own() < 0.8, canFixture: !def.move }, own))
      }
    }
    remember(history, 'r' + room, def.fixture || def.toiletId, def.layout, def.mood)
  }
  return def
}

// A campaign stage as version 3-7 deals it.
function dealtLevel(index, seed, orderVersion) {
  const deal = dealOf(seed, orderVersion).deals[index]
  const { room, look, who, visit, mood, layout, variant, air, fixture, toiletId, group, plot } = deal
  let level = rawLevel(index, seed, FULL_CAMPAIGN_ORDER)
  if (deal.office) level = officeLevel(deal, level)
  else if (deal.club) {
    level = { ...level, weather: deal.air || AIR_FOR[level.weather] || 'calm',
      ...(level.wind && { wind: Math.round(level.wind * DRAFT * 10) / 10 }),
      ...(level.gust && { gust: Math.round(level.gust * DRAFT * 100) / 100 }) }
    delete level.rope
    delete level.quake
    delete level.lid
    delete level.move
  } else if (variant !== undefined) level = { ...earlyLayout(air || level.weather, variant), goals: level.goals, guide: level.guide }
  level = { ...level, room, mood, layout, ...(fixture && { fixture }), ...(toiletId && { toiletId }) }
  if (level.boss)
    level.boss = { ...level.boss, look, who, ...(visit && { kind: 'visit' }), ...(group && { group }), ...(plot !== undefined && { plot }) }
  if (SPACE_ROOMS.has(room)) delete level.quake
  if (deal.office) {
    level.gossip = gossipOf(deal.gossip)
    if (deal.snake) level.snake = { seed: deal.gossip }
  }
  if (deal.club) level.club = { ...deal.club }
  return level
}

function rawLevel(index, seed = 0, orderVersion = 1) {
  if (isDealt(orderVersion))
    return index < CAMPAIGN.length ? dealtLevel(index, seed, orderVersion) : endlessChain(seed, index, orderVersion)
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

function specialDeck(rules, seed, group) {
  const rng = makeRng(Math.imul(seed | 0, 1597334677) ^ Math.imul(group + 1, 2654435761))
  return shuffled(rules, rng)
}

function campaignSpecial(ordinal, seed) {
  for (const [group, rules] of CAMPAIGN_SPECIALS.entries()) {
    if (ordinal < rules.length) return specialDeck(rules, seed, group)[ordinal]
    ordinal -= rules.length
  }
}

export const lastCampaignSpecial = (seed) => campaignSpecial(SPECIAL_SLOTS.length - 1, seed)

export function endlessCardRule(seed, deckNumber, card) {
  const group = deckNumber + CAMPAIGN_SPECIALS.length
  const deck = specialDeck(ENDLESS_SPECIALS, seed, group)
  // A boundary swap leaves the last card of a deck alone, so any deck can be dealt directly.
  if (card < 2) {
    const previous = deckNumber === 0
      ? lastCampaignSpecial(seed)
      : specialDeck(ENDLESS_SPECIALS, seed, group - 1).at(-1)
    if (deck[0] === previous) return deck[1 - card]
  }
  return deck[card]
}

function specialLevel(rule, index, seed, lang) {
  const layoutSeed = Math.imul(seed | 0, 3266489917) ^ Math.imul(index + 1, 2246822519)
  const { x, toilet, parts, luck } = specialLayout(rule, layoutSeed)
  const level = compactRoom(x, parts)
  const [goal] = level.goals
  return {
    ...level, name: tt(lang, 'name_' + rule), layout: 'special-' + rule, specialRule: rule, specialLuck: luck, toiletId: toilet,
    goals: [goal, Math.min(88, goal + 14), Math.min(96, goal + 24)],
  }
}

// Reuse four washrooms that the office deal replaced with gossip scenes.
// Their looks and layouts are unused in this run. Keep the gossip scenes too.
function staffLevel(n, seed, lang) {
  const { deals } = clubDeal(seed)
  const spare = MENS_STAGES.filter(i => deals[i].office)
  const source = spare[[0, 1, 3, 4][n]]
  const level = levelAt(source, seed, lang, ERAS_ORDER)
  const { variant, look, level: difficulty } = level.boss
  const colleague = 4
  const manager = (deals[BOSS_STAGES[0]].who + 1) % 4
  // If IT already visits by old stage 20, save his return for the middle.
  // Otherwise introduce him early, avoiding two interruptions by the same person.
  const earlyIT = MENS_STAGES.some(i => i <= 13 && deals[i].who === IT_MAN)
  const cast = earlyIT ? [colleague, manager, IT_MAN, IDEAD]
    : deals[BOSS_STAGES[1]].who === IDEAD ? [colleague, IT_MAN, manager, IDEAD]
    : [IT_MAN, colleague, manager, IDEAD]
  const who = cast[n]
  level.boss = { variant, look, level: difficulty, who, ...(who !== manager && { kind: 'visit' }) }
  return level
}

// Version 8 inserts stages before the original stage generator sees the index.
// Boss stages are always life size (urinal.js). With `day` (a UTC date) that day's Reality Check stages
// are served life size too.
export function levelAt(index, seed = 0, lang = 'en', orderVersion = 1, day = null, card) {
  if (slotsFor(orderVersion)) {
    const n = expedition(index, seed, orderVersion)
    if (orderVersion === STAFF_ORDER && n >= slotsFor(MOTION_ORDER).length)
      return staffLevel(n - slotsFor(MOTION_ORDER).length, seed, lang)
    if (n >= 0) return { ...wildLevel(n, roomName(WILD_FIRST + n, lang), seed), specialLuck: stageLuck(seed, index, orderVersion) }
    const level = levelAt(priorIndex(index, orderVersion), seed, lang, ADAPTIVE_ORDER, day, card)
    if (level.weather === 'rain' || level.weather === 'storm') {
      level.wetGround = true
      level.outfit = 'rain'
    }
    return level
  }
  if (hasSpecials(orderVersion)) {
    const base = baseStage(index, orderVersion)
    if (base === undefined) {
      if (index < campaignLength(orderVersion))
        return specialLevel(campaignSpecial(SPECIAL_SLOTS.indexOf(index), seed), index, seed, lang)
      const ordinal = (index - ENDLESS_SPECIAL_FIRST) / ENDLESS_SPECIAL_CYCLE
      const deck = Math.floor(ordinal / ENDLESS_CARD_COUNT)
      const position = endlessCardAt(index, orderVersion, card) ?? ordinal % ENDLESS_CARD_COUNT
      const originalIndex = ENDLESS_SPECIAL_FIRST + (deck * ENDLESS_CARD_COUNT + position) * ENDLESS_SPECIAL_CYCLE
      return specialLevel(endlessCardRule(seed, deck, position), originalIndex, seed, lang)
    }
    index = base
    orderVersion = CLUB_ORDER
  }
  const level = arcadeLevel(index, seed, lang, orderVersion)
  // The life-size stages are built anew: they keep what version 3 dealt, bar the fixture.
  const dealt = level.mood && { mood: level.mood, layout: level.layout }
  if (level.boss) return { ...urinalLevel(level, index, ...bossSpot(index, seed), seed, REAL_M, ORIGIN.x), ...dealt }
  if (!realityPick(day, index)) return level
  return { ...realityLevel(level, index, REAL_M, ORIGIN.x), ...dealt, ...(level.toiletId && { toiletId: level.toiletId }),
    ...(level.fright && (level.ghost ? { haunted: true, fright: true } : { fright: level.fright })) }
}
function arcadeLevel(index, seed, lang, orderVersion) {
  const level = cloneLevel(rawLevel(index, seed, orderVersion), lang)
  const fullCampaign = index < TOTAL_LEVELS && isFullCampaign(orderVersion)
  const clubs = hasClubs(orderVersion)
  const dogRooms = clubs ? CLUB_DOG_ROOMS : isDealt(orderVersion) ? PLACE_DOG_ROOMS : DOG_ROOMS
  if (level.boss) {
    level.boss = { ...level.boss }
    level.timeLimit = BOSS_TIME_LIMIT
    // Current order: the nerves tell on the shot, gentlest in a career's first men's rooms.
    if (isCurrent(orderVersion)) level.nerves = 0.7 + 0.3 * Math.min(1, (index - BOSS_STAGES[0]) / NERVES_FULL)
    return level
  }
  // Orders 1–3 are archived runs. Resolve the current deal before difficulty, HUD and physics.
  if (isCurrent(orderVersion)) {
    level.weather = roomWeather(level.room, level.weather)
    if (level.ghost) level.fright = true
    if (clubs && !level.fright && level.mood === 'horror') level.fright = 'horror'
  }
  if (level.club) {
    delete level.dog
    delete level.pest
    level.drunk = Math.round((0.78 + 0.18 * hashUnit(index, seed + 91)) * 100) / 100
  } else {
    const warmUp = clubs ? index < 3 : index < BOSS_STAGES[0]
    if (warmUp) {
      // No dog, pest or drunk during the opening warm-up.
    } else if (clubs) {
      const dogs = index < TOTAL_LEVELS ? campaignDogs(seed, orderVersion) : null
      const pests = index < TOTAL_LEVELS ? campaignPests(seed, dogs) : null
      if (index < TOTAL_LEVELS ? dogs.has(index) : !level.gossip && dogRooms.has(level.room) && hasClubDog(index, seed)) {
        level.dog = dogOf(index, seed)
        level.timeLimit = DOG_TIME_LIMIT
      } else if (index < TOTAL_LEVELS ? pests.has(index) : !level.gossip && CLUB_PEST_ROOMS[level.room] && hasClubPest(index, seed)) {
        level.pest = { ...pestOf(index, seed), slow: true }
        level.timeLimit = PEST_TIME_LIMIT
      }
    } else if (index < TOTAL_LEVELS ? campaignDogs(seed, orderVersion).has(index) : dogRooms.has(level.room) && hasDog(index, seed)) {
      level.dog = dogOf(index, seed)
      level.timeLimit = DOG_TIME_LIMIT
    } else if (PEST_ROOMS[level.room]) {
      level.pest = isCurrent(orderVersion) ? { ...pestOf(index, seed), slow: true } : pestOf(index, seed)
      level.timeLimit = PEST_TIME_LIMIT
    }
    // Timed dog/boss/pest stages already have the clock against you: they never stack with a drunk stickman.
    const drunk = warmUp || level.dog || level.pest ? 0 : drunkOf(index, seed, fullCampaign ? 0 : undefined)
    if (drunk) level.drunk = drunk
  }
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
  lowgrav: { room: 13, weather: 'lowgrav', x: 9.4, goals: [50, 65, 78], guide: 2.4 },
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
const pestOrders = new Map()
function campaignDogs(seed, orderVersion) {
  const key = `${orderVersion}:${seed}`
  if (dogOrders.has(key)) return dogOrders.get(key)
  if (dogOrders.size > 32) dogOrders.clear()
  if (hasClubs(orderVersion)) {
    const deals = clubDeal(seed).deals
    const eligible = []
    for (let index = 3; index < TOTAL_LEVELS; index++) {
      const d = deals[index]
      if (d.look === undefined && !d.office && !d.club && d.room !== HAUNTED_ROOM && CLUB_DOG_ROOMS.has(d.room))
        eligible.push(index)
    }
    const rand = makeRng(Math.imul(seed | 0, 2654435761) ^ 0x4b1d5a93)
    const target = Math.min(eligible.length, 4 + Math.floor(rand() * 3)) // 4..6 dogs
    const dogs = new Set()
    for (const index of shuffled(eligible, rand)) {
      if (dogs.size >= target) break
      if (!dogs.has(index - 1) && !dogs.has(index + 1)) dogs.add(index)
    }
    for (const index of eligible) {
      if (dogs.size >= Math.min(4, eligible.length)) break
      dogs.add(index)
    }
    dogOrders.set(key, dogs)
    return dogs
  }
  const fullCampaign = isFullCampaign(orderVersion)
  const dogRoom = isDealt(orderVersion)
    ? (index) => PLACE_DOG_ROOMS.has(campaignDeal(seed, hasEras(orderVersion) ? ERAS_ORDER : PLACES_ORDER).deals[index].room)
    : (index) => DOG_ROOMS.has(CAMPAIGN[campaignSlot(index, seed, orderVersion)].room)
  const eligible = []
  for (let index = fullCampaign ? BOSS_STAGES[0] : 14; index < TOTAL_LEVELS; index++) if (dogRoom(index)) eligible.push(index)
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
        if (open(index) && dogRoom(index)) {
          dogs.add(index)
          break
        }
    }
  }
  dogOrders.set(key, dogs)
  return dogs
}
function campaignPests(seed, dogs) {
  if (pestOrders.has(seed)) return pestOrders.get(seed)
  if (pestOrders.size > 32) pestOrders.clear()
  const deals = clubDeal(seed).deals
  const eligible = []
  for (let index = 3; index < TOTAL_LEVELS; index++) {
    const d = deals[index]
    if (d.look === undefined && !d.office && !d.club && d.room !== HAUNTED_ROOM && !dogs.has(index) && CLUB_PEST_ROOMS[d.room])
      eligible.push(index)
  }
  const rand = makeRng(Math.imul(seed | 0, 2654435761) ^ 0x7a2c91e5)
  const target = Math.min(eligible.length, 5 + Math.floor(rand() * 3)) // 5..7 pest stages
  const pests = new Set()
  for (const index of shuffled(eligible, rand)) {
    if (pests.size >= target) break
    if (!pests.has(index - 1) && !pests.has(index + 1)) pests.add(index)
  }
  for (const index of eligible) {
    if (pests.size >= Math.min(5, eligible.length)) break
    pests.add(index)
  }
  pestOrders.set(seed, pests)
  return pests
}
