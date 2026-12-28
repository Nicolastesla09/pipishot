import {
  ADAPTIVE_ORDER, adaptive, directorIndex, ENDLESS_CARD_COUNT, ENDLESS_SPECIAL_CYCLE, ENDLESS_SPECIAL_FIRST,
  campaignLength, endlessCardRule, isEndlessCard, isEndlessSpecial, lastCampaignSpecial,
} from './levels.js'

const STYLE_OF = {
  trick: 'low', plane: 'low',
  bidet: 'sustained', sensor: 'sustained',
  flush: 'timing', bell: 'timing',
  zero: 'precision', drunk: 'precision',
  shake: 'bank', fan: 'bank',
}
const STYLES = ['low', 'sustained', 'timing', 'precision', 'bank']
const CARDS = Array.from({ length: ENDLESS_CARD_COUNT }, (_, card) => card)
const DECAY = 0.8
const REWARD = 0.25
const THRESHOLD = 0.5
const MAX_WEIGHT = REWARD / (1 - DECAY)
const settled = new WeakSet()

function validWeight(weight) {
  return Number.isFinite(weight) ? Math.max(0, Math.min(MAX_WEIGHT, weight)) : 0
}

function options(state, seed) {
  const next = CARDS.filter((card) => !state.played.includes(card)).slice(0, 3)
  if (state.played.length) return next
  const previous = state.deck > 0 ? endlessCardRule(seed, state.deck - 1, state.previous) : lastCampaignSpecial(seed)
  return next.filter((card) => endlessCardRule(seed, state.deck, card) !== previous)
}

function pickCard(choices, state, seed) {
  let card = choices[0]
  let best = THRESHOLD
  for (const choice of choices) {
    const style = STYLE_OF[endlessCardRule(seed, state.deck, choice)]
    const weight = state.weights[style] || 0
    if (weight > best) {
      card = choice
      best = weight
    }
  }
  return card
}

// The expected number of played cards comes from the saved stage number. If the draft order is
// missing or invalid, reconstruct that much of the seeded deck before dealing its next card.
export function readDirector(raw, round, seed) {
  const index = Number.isSafeInteger(round) ? round : 0
  if (index < campaignLength(ADAPTIVE_ORDER)) raw = null
  const ordinal = Math.max(0, Math.ceil((index - ENDLESS_SPECIAL_FIRST) / ENDLESS_SPECIAL_CYCLE))
  const deck = Math.floor(ordinal / ENDLESS_CARD_COUNT)
  const count = ordinal % ENDLESS_CARD_COUNT
  const weights = Object.fromEntries(STYLES.map((style) => [style, validWeight(raw?.weights?.[style])]))
  const previous = deck > 0 && raw?.deck === deck && isEndlessCard(raw.previous) ? raw.previous : ENDLESS_CARD_COUNT - 1
  const state = { deck, previous, played: [], locked: null, weights }
  if (raw?.deck === deck && Array.isArray(raw.played) && raw.played.length === count) {
    for (const card of raw.played) {
      if (!options(state, seed).includes(card)) break
      state.played.push(card)
    }
  }
  if (state.played.length !== count) {
    state.played = []
    while (state.played.length < count) state.played.push(options(state, seed)[0])
  }
  if (raw?.deck === deck && isEndlessSpecial(index) && options(state, seed).includes(raw.locked))
    state.locked = raw.locked
  return state
}

// A preview can ask for a draft without fixing it. Entering the current stage fixes its card in
// the save so its rule, room, and luck survive an interrupted attempt.
export function cardFor(run, seed, index = run?.round) {
  if (!adaptive(run?.orderVersion) || !isEndlessSpecial(directorIndex(index, run.orderVersion))) return undefined
  const state = readDirector(run.director, directorIndex(index, run.orderVersion), seed)
  state.locked ??= pickCard(options(state, seed), state, seed)
  if (index === run.round) run.director = state
  return state.locked
}

function usedStyles(game, supportsUsed) {
  const { shotStats, feats, level } = game
  const parcels = game.parcels || 0
  const volume = shotStats?.volume || game.spent || 0
  return {
    low: parcels >= 10 && shotStats?.low >= 0.6 * parcels,
    sustained: shotStats?.longest >= 45 && shotStats.longest >= 0.5 * parcels,
    timing: feats?.dodges > 0 || feats?.parries > 0 || feats?.chains > 0 ||
      (game.bursts >= 2 && (level?.boss || level?.dog || level?.pest) && !feats?.caught),
    precision: supportsUsed === 0 && volume > 0 && game.hits >= 0.8 * volume,
    bank: game.scoredBankHits > 0,
  }
}

// A retry or interrupted attempt changes the weights but keeps its pending card. A win advances
// the deck before the caller advances run.round.
export function finishTurn(run, seed, game, used = 0) {
  if (!adaptive(run?.orderVersion) || !game || game.index !== run.round ||
      game.index < campaignLength(run.orderVersion) ||
      game.trial || game.silent || game.mop || game.starter !== undefined || settled.has(game)) return
  settled.add(game)
  const index = directorIndex(game.index, run.orderVersion)
  const special = isEndlessSpecial(index)
  const state = readDirector(run.director, index, seed)
  if (special && state.locked === null) {
    const choices = options(state, seed)
    state.locked = choices.includes(game.card) ? game.card : pickCard(choices, state, seed)
  }
  const won = game.ended && game.rating > 0
  const clean = won && game.rating >= 2
  const styles = usedStyles(game, used)
  for (const style of STYLES) {
    const change = styles[style] ? (clean ? REWARD : -REWARD) : 0
    state.weights[style] = validWeight(DECAY * state.weights[style] + change)
  }
  if (special && won) {
    const card = state.locked
    state.played.push(card)
    state.locked = null
    if (state.played.length === ENDLESS_CARD_COUNT) {
      state.deck++
      state.previous = card
      state.played = []
    }
  }
  run.director = state
}
