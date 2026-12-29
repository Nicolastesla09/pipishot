import { isDayKey } from './reality.js'
import { WILD_SLOTS, MOTION_SLOTS } from './wild.js'

export const ADAPTIVE_ORDER = 9
export const WILD_ORDER = 10
export const MOTION_ORDER = 11
export const slotsFor = version => version === MOTION_ORDER ? MOTION_SLOTS : version === WILD_ORDER ? WILD_SLOTS : null
export const adaptive = version => version === ADAPTIVE_ORDER || !!slotsFor(version)
export const directorIndex = (index, version) => index - (slotsFor(version)?.length || 0)
export const ENDLESS_SPECIAL_FIRST = 60
export const ENDLESS_SPECIAL_CYCLE = 7
export const ENDLESS_CARD_COUNT = 11
export const isEndlessSpecial = (index) => Number.isInteger(index) && index >= ENDLESS_SPECIAL_FIRST && (index - ENDLESS_SPECIAL_FIRST) % ENDLESS_SPECIAL_CYCLE === 0
export const isEndlessCard = (card) => Number.isInteger(card) && card >= 0 && card < ENDLESS_CARD_COUNT

export const isRealDay = (s) => isDayKey(s) && Number.isFinite(Date.parse(s)) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s
export const isStageCode = (code) => /^s-/.test(code || '')

export const stageLuck = (seed, index, orderVersion) => 1 + ((Math.imul(seed ^ Math.imul(index + 1, 2654435761), 2246822519) ^ Math.imul(orderVersion, 374761393)) >>> 0) % 0x7ffffffe

// s-<orderVersion>-<index36>-<seed36> with a UTC date for Reality Check or a card for v9+ endless specials.
export function stageCode(src) {
  if (!src || typeof src !== 'object') return ''
  const orderVersion = src.orderVersion ?? src.tape?.setup?.orderVersion ?? 1
  const { index, seed } = src
  if (!Number.isInteger(orderVersion) || orderVersion < 1 || orderVersion > MOTION_ORDER) return ''
  if (!Number.isInteger(index) || index < 0 || index > 9999) return ''
  if (!Number.isInteger(seed) || seed < 0 || seed > 0x7fffffff) return ''
  const base = 's-' + orderVersion + '-' + index.toString(36) + '-' + seed.toString(36)
  if (adaptive(orderVersion) && isEndlessSpecial(directorIndex(index, orderVersion))) {
    const card = src.card ?? src.tape?.setup?.card
    return isEndlessCard(card) ? base + '-r' + card.toString(36) : ''
  }
  const day = src.day ?? src.tape?.setup?.day
  const reality = src.level?.reality ?? src.reality
  return reality && isRealDay(day) ? base + '-' + day.replace(/-/g, '') : base
}

export function parseStageCode(code) {
  if (typeof code !== 'string') return null
  const m = /^s-([1-9]\d?)-([a-z0-9]{1,4})-([a-z0-9]{1,7})(?:-(\d{8}))?(?:-r([0-9a]))?$/.exec(code)
  if (!m) return null
  const orderVersion = Number(m[1])
  const index = parseInt(m[2], 36)
  const seed = parseInt(m[3], 36)
  const day = m[4] ? m[4].slice(0, 4) + '-' + m[4].slice(4, 6) + '-' + m[4].slice(6, 8) : undefined
  const card = m[5] === undefined ? undefined : parseInt(m[5], 36)
  if (stageCode({ orderVersion, index, seed, day, reality: !!day, card }) !== code) return null
  return { orderVersion, index, seed, day, ...(card !== undefined && { card }) }
}
