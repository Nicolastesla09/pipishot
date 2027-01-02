// Phase 05: Physarum-inspired Adaptive Comedy Director.
// Adapts humor style mix, enforces anti-repeat & idea cooldowns, regional slang cap,
// loss-streak protection, roast spacing, dialogue threads, and short-term stage memory.
// Never records audio, never guesses player laughter, never mutates during replay/demo.

import { newLinesFor } from './dialogue-new/index.js'

export const COMEDY_KEY = 'pipi-comedy-1'
export const HUMOR_STYLES = ['author', 'deadpan', 'absurd', 'self']
export const INITIAL_WEIGHTS = { author: 0.60, deadpan: 0.15, absurd: 0.10, self: 0.15 }
export const DECAY = 0.80
export const REWARD = 0.25
export const MAX_WEIGHT = 1.25
export const EXPLORE_RATE = 0.10
export const SLANG_TARGET = 0.25
export const MAX_SLANG_STREAK = 2
export const IDEA_WINDOW = 5
export const ROAST_GAP_SEC = 6.0

export const REGIONS_BY_LANG = {
  en: ['STD', 'US', 'UK', 'AU'],
  es: ['STD', 'ES', 'MX', 'AR'],
  zh: ['STD', 'NORTH', 'NET'],
  ja: ['STD', 'KANSAI', 'YOUTH'],
  pt: ['STD', 'SP', 'RJ', 'NE'],
  id: ['STD', 'JKT', 'JV', 'NET'],
}

const clamp = (v, lo = 0, hi = MAX_WEIGHT) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0)

export function detectRegion(lang, locales) {
  const list = Array.isArray(locales) ? locales : (typeof navigator !== 'undefined' ? (navigator.languages || [navigator.language]) : [])
  const raw = list.map((s) => String(s || '').toLowerCase())
  if (lang === 'en') {
    for (const l of raw) {
      if (l.startsWith('en-au') || l.startsWith('en-nz')) return 'AU'
      if (l.startsWith('en-gb') || l.startsWith('en-ie')) return 'UK'
      if (l.startsWith('en-us') || l.startsWith('en-ca')) return 'US'
    }
  } else if (lang === 'es') {
    for (const l of raw) {
      if (l.startsWith('es-ar') || l.startsWith('es-uy')) return 'AR'
      if (l.startsWith('es-mx')) return 'MX'
      if (l.startsWith('es-es')) return 'ES'
    }
  } else if (lang === 'pt') {
    for (const l of raw) {
      if (l.includes('br')) return 'SP'
    }
  } else if (lang === 'id') {
    for (const l of raw) {
      if (l.startsWith('id') || l.startsWith('in')) return 'JKT'
    }
  } else if (lang === 'ja') {
    for (const l of raw) {
      if (l.startsWith('ja')) return 'KANSAI'
    }
  } else if (lang === 'zh') {
    for (const l of raw) {
      if (l.startsWith('zh-cn') || l.startsWith('zh-hans')) return 'NORTH'
    }
  }
  return 'STD'
}

export function freshState() {
  return {
    v: 1,
    weights: { ...INITIAL_WEIGHTS },
    used: {},          // bag key -> array of used IDs
    lastIdeas: [],     // up to IDEA_WINDOW most recent ideas
    lastLineId: null,
    slangStreak: 0,
    lossStreak: 0,
    lastRoastAt: -Infinity,
    pendingReply: null, // active thread target ID to prioritize next
    memory: null,       // { kind, at } from previous stage
    regionOverride: {}, // lang -> region code
  }
}

export function normalizeWeights(weights = INITIAL_WEIGHTS) {
  const safe = {}
  let sum = 0
  for (const s of HUMOR_STYLES) {
    const w = clamp(weights[s] ?? INITIAL_WEIGHTS[s])
    safe[s] = w
    sum += w
  }
  if (sum <= 0) return { ...INITIAL_WEIGHTS }
  return Object.fromEntries(HUMOR_STYLES.map((s) => [s, safe[s] / sum]))
}

// Exact Physarum update rule from spec:
// weight = clamp(0.80 * previousWeight + 0.25 * contextReward, 0, 1.25)
export function updateWeights(previous = INITIAL_WEIGHTS, rewardedStyle = 'author') {
  const next = {}
  for (const style of HUMOR_STYLES) {
    const prev = clamp(previous[style] ?? INITIAL_WEIGHTS[style])
    const r = style === rewardedStyle ? 1 : 0
    next[style] = clamp(DECAY * prev + REWARD * r, 0, MAX_WEIGHT)
  }
  return next
}

export function styleForOutcome({ won = false, lossStreak = 0, bossCaught = false, misses = 0, selfHit = false, chaotic = false } = {}) {
  if (lossStreak >= 3) return 'self'
  if (selfHit || chaotic) return 'absurd'
  if (bossCaught || misses >= 16) return 'deadpan'
  if (!won && lossStreak >= 2) return 'self'
  return 'author'
}

export function createComedyDirector(storage = () => {
  try { return globalThis.localStorage || null } catch { return null }
}) {
  let state = null
  const store = () => (typeof storage === 'function' ? storage() : storage)

  function load() {
    if (state) return state
    try {
      const parsed = JSON.parse(store()?.getItem(COMEDY_KEY))
      if (parsed && parsed.v === 1 && parsed.weights) {
        state = {
          ...freshState(),
          ...parsed,
          weights: Object.fromEntries(HUMOR_STYLES.map((s) => [s, clamp(parsed.weights[s] ?? INITIAL_WEIGHTS[s])])),
          used: parsed.used && typeof parsed.used === 'object' ? parsed.used : {},
          lastIdeas: Array.isArray(parsed.lastIdeas) ? parsed.lastIdeas.slice(-IDEA_WINDOW) : [],
          regionOverride: parsed.regionOverride && typeof parsed.regionOverride === 'object' ? parsed.regionOverride : {},
          lastRoastAt: -Infinity,
        }
        return state
      }
    } catch {}
    state = freshState()
    return state
  }

  function save(readonly = false) {
    if (readonly || !state) return
    try {
      const { lastRoastAt: _ignored, ...persisted } = state
      store()?.setItem(COMEDY_KEY, JSON.stringify(persisted))
    } catch {}
  }

  function regionOf(lang, locales) {
    const s = load()
    const picked = s.regionOverride[lang]
    if (picked && (REGIONS_BY_LANG[lang] || []).includes(picked)) return picked
    return detectRegion(lang, locales)
  }

  function setRegion(lang, region) {
    const s = load()
    if (!region || region === 'AUTO') delete s.regionOverride[lang]
    else if ((REGIONS_BY_LANG[lang] || []).includes(region)) s.regionOverride[lang] = region
    save()
  }

  function chooseStyle(rand = Math.random, { lossStreak = 0 } = {}) {
    const s = load()
    const effectiveLoss = Math.max(s.lossStreak, lossStreak)
    // After 3+ consecutive losses, strongly prioritize self-deprecation.
    if (effectiveLoss >= 3 && rand() < 0.72) return 'self'
    const probs = rand() < EXPLORE_RATE ? INITIAL_WEIGHTS : normalizeWeights(s.weights)
    let r = rand()
    for (const style of HUMOR_STYLES) {
      r -= probs[style]
      if (r <= 0) return style
    }
    return 'author'
  }

  function recordOutcome(outcome = {}, { readonly = false } = {}) {
    if (readonly) return load().weights
    const s = load()
    if (outcome.won) s.lossStreak = 0
    else if (outcome.won === false) s.lossStreak = (s.lossStreak || 0) + 1
    const rewarded = styleForOutcome({ ...outcome, lossStreak: s.lossStreak })
    s.weights = updateWeights(s.weights, rewarded)
    if (outcome.memory) s.memory = { kind: outcome.memory, at: Date.now() }
    save()
    return s.weights
  }

  function canRoast(nowSec = 0) {
    const s = load()
    if (s.lossStreak >= 3) return false
    return nowSec - s.lastRoastAt >= ROAST_GAP_SEC
  }

  function markRoast(nowSec = 0, { readonly = false } = {}) {
    if (readonly) return
    load().lastRoastAt = nowSec
  }

  function getMemory() {
    return load().memory
  }

  function clearMemory({ readonly = false } = {}) {
    if (readonly) return
    load().memory = null
    save()
  }

  // Pick a structured line from the 900-line new library (or return null if none match).
  function pickLine(event, lang = 'en', {
    speaker = null,
    emotion = null,
    maxIntensity = 3,
    isRoast = false,
    nowSec = 0,
    rand = Math.random,
    readonly = false,
    locales,
  } = {}) {
    const s = load()
    if (isRoast && !canRoast(nowSec)) return null

    const poolAll = newLinesFor(lang, event)
    if (!poolAll.length) return null

    // 1. Prioritize an active dialogue thread reply if one matches this event/speaker.
    if (s.pendingReply) {
      const reply = poolAll.find((r) => r.replyTo === s.pendingReply && (!speaker || r.speaker === speaker))
      if (reply) {
        if (!readonly) {
          s.pendingReply = null
          s.lastLineId = reply.id
          s.lastIdeas = [...s.lastIdeas.filter((x) => x !== reply.idea), reply.idea].slice(-IDEA_WINDOW)
          s.slangStreak = reply.slang ? s.slangStreak + 1 : 0
          save()
        }
        return reply
      }
    }

    // 2. Filter by speaker, emotion (if strict pool exists), and intensity.
    let candidates = poolAll.filter((r) => r.intensity <= maxIntensity && (!speaker || r.speaker === speaker))
    if (!candidates.length) candidates = poolAll
    if (emotion) {
      const emoMatch = candidates.filter((r) => r.emotion === emotion)
      if (emoMatch.length) candidates = emoMatch
    }

    // 3. Enforce max 2 consecutive slang lines & ~25% regional slang preference.
    const targetRegion = regionOf(lang, locales)
    const allowSlang = s.slangStreak < MAX_SLANG_STREAK
    const wantSlang = allowSlang && rand() < SLANG_TARGET
    let regionalPool = candidates
    if (!allowSlang) {
      const nonSlang = candidates.filter((r) => !r.slang)
      if (nonSlang.length) regionalPool = nonSlang
    } else if (wantSlang) {
      const exact = candidates.filter((r) => r.slang && r.region === targetRegion)
      const anySlang = candidates.filter((r) => r.slang)
      if (exact.length) regionalPool = exact
      else if (anySlang.length) regionalPool = anySlang
    } else {
      const std = candidates.filter((r) => !r.slang)
      if (std.length) regionalPool = std
    }

    // 4. Anti-repeat shuffle bag.
    const bagKey = `${lang}:${event}:${speaker || 'any'}`
    const usedSet = new Set(Array.isArray(s.used[bagKey]) ? s.used[bagKey] : [])
    const hardCapPool = !allowSlang && candidates.some((r) => !r.slang)
      ? candidates.filter((r) => !r.slang)
      : candidates
    let fresh = regionalPool.filter((r) => !usedSet.has(r.id))
    if (!fresh.length) {
      fresh = hardCapPool.filter((r) => !usedSet.has(r.id))
      if (!fresh.length) {
        usedSet.clear()
        fresh = regionalPool.length ? regionalPool : hardCapPool
      }
    }

    // 5. Avoid repeating same idea within the last IDEA_WINDOW (5) selections.
    const recentIdeas = new Set(s.lastIdeas.slice(-IDEA_WINDOW))
    const newIdeaPool = fresh.filter((r) => !recentIdeas.has(r.idea))
    if (newIdeaPool.length) fresh = newIdeaPool

    // 6. Avoid repeating the immediate previous line.
    if (fresh.length > 1 && s.lastLineId) {
      fresh = fresh.filter((r) => r.id !== s.lastLineId)
    }

    // 7. Physarum chooses the humor style.
    const style = chooseStyle(rand)
    const stylePool = fresh.filter((r) => r.humor === style)
    const chosenFrom = stylePool.length ? stylePool : fresh
    const picked = chosenFrom[Math.floor(rand() * chosenFrom.length) % chosenFrom.length]

    if (!readonly && picked) {
      usedSet.add(picked.id)
      s.used[bagKey] = [...usedSet]
      s.lastLineId = picked.id
      s.lastIdeas = [...s.lastIdeas.filter((x) => x !== picked.idea), picked.idea].slice(-IDEA_WINDOW)
      s.slangStreak = picked.slang ? s.slangStreak + 1 : 0
      if (isRoast) s.lastRoastAt = nowSec
      // If another line in the library replies to this one, queue it as active thread.
      if (poolAll.some((r) => r.replyTo === picked.id) || newLinesFor(lang).some((r) => r.replyTo === picked.id)) {
        s.pendingReply = picked.id
      }
      save()
    }
    return picked
  }

  function snapshot() {
    const s = load()
    return {
      v: s.v,
      weights: { ...s.weights },
      normalized: normalizeWeights(s.weights),
      lossStreak: s.lossStreak,
      slangStreak: s.slangStreak,
      lastIdeas: [...s.lastIdeas],
      memory: s.memory,
      regionOverride: { ...s.regionOverride },
    }
  }

  function reset() {
    state = freshState()
    save()
  }

  return {
    pickLine,
    chooseStyle,
    recordOutcome,
    canRoast,
    markRoast,
    getMemory,
    clearMemory,
    regionOf,
    setRegion,
    snapshot,
    reset,
  }
}

export const director = createComedyDirector()
