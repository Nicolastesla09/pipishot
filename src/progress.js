// What this browser remembers of the special stages: the best score on each, and the gauntlet under way.
// Kept apart from the career, so neither can harm the other.
import { RUN_LENGTH, trialOf } from './trial.js'

export const MODES_KEY = 'pipishot-modes-1'
export const HEARTS = 3
const whole = (n, from, to) => Number.isSafeInteger(n) && n >= from && n <= to

export function readProgress(raw) {
  const p = { best: {}, run: null, furthest: 0 }
  if (!raw || typeof raw !== 'object') return p
  for (const [code, score] of Object.entries(raw.best || {})) if (/^t-[a-z]+$/.test(code) && trialOf(code) && whole(score, 0, 5000)) p.best[code] = score
  if (whole(raw.furthest, 0, RUN_LENGTH)) p.furthest = raw.furthest
  const run = raw.run
  if (run && whole(run.stage, 1, RUN_LENGTH) && whole(run.hearts, 1, HEARTS)) p.run = { stage: run.stage, hearts: run.hearts, open: run.open === true }
  return p
}
export function keepBest(p, code, score) {
  if (!/^t-[a-z]+$/.test(code) || !(score > (p.best[code] ?? -1))) return false
  p.best[code] = score
  return true
}

// ---- The gauntlet: a stage is open from its first drop until it is settled ---------------------------
export const startRun = (p) => (p.run = { stage: 1, hearts: HEARTS, open: false })
export const openStage = (p) => {
  if (p.run) p.run.open = true
}
// 'next', 'again', 'over' or 'won'; null when there is nothing to settle.
export function settleStage(p, won) {
  const { run } = p
  if (!run?.open) return null
  run.open = false
  if (won) {
    p.furthest = Math.max(p.furthest, run.stage)
    if (run.stage < RUN_LENGTH) return run.stage++, 'next'
    p.run = null
    return 'won'
  }
  if (--run.hearts > 0) return 'again'
  p.run = null
  return 'over'
}

export function loadProgress(storage) {
  try {
    return readProgress(JSON.parse((storage || localStorage).getItem(MODES_KEY)))
  } catch {
    return readProgress(null)
  }
}
export function saveProgress(p, storage) {
  try {
    ;(storage || localStorage).setItem(MODES_KEY, JSON.stringify(p))
    return true
  } catch {
    return false
  }
}
