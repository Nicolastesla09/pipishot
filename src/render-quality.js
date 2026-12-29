// Only the animated scene uses these pixel budgets. The DOM and the replay set have
// their own resolution, and the static room can afford a larger backing store.
export const RENDER_QUALITY = [
  { particles: 1, dpr: 2, pixels: 1_700_000, projectedShadows: true, reflections: true, blurredShadows: true },
  { particles: 0.75, dpr: 1.5, pixels: 1_150_000, projectedShadows: true, reflections: false, blurredShadows: false },
  { particles: 0.5, dpr: 1.25, pixels: 800_000, projectedShadows: false, reflections: false, blurredShadows: false },
]

export function renderDpr(width, height, deviceDpr, cap, pixels) {
  return Math.min(deviceDpr, cap, Math.sqrt(pixels / (width * height)))
}

const WINDOW_MS = 2000
const RECOVERY_MS = 10000
const WARM_UP_MS = 1000

export function renderGovernor() {
  // One reused histogram, in milliseconds. The short end of each window estimates
  // the display cadence, so a steady 30Hz and a 60Hz display missing frames differ.
  const intervals = new Uint16Array(251)
  let tier = 0, from = null, count = 0, sum = 0
  let last, recentDt = 0, regularFor = 0, warmUntil = 0, stable = 0, recovery = RECOVERY_MS, retryTier = -1
  function clearWindow() {
    intervals.fill(0)
    from = null
    count = sum = 0
  }
  return {
    sample(now, previous, blocked = false) {
      const dt = now - previous
      if (blocked || previous !== last || dt <= 0 || dt > 250) {
        clearWindow()
        stable = regularFor = recentDt = 0
        warmUntil = now + WARM_UP_MS
        last = now
        return
      }
      last = now
      if (now < warmUntil) return
      regularFor = Math.abs(dt - recentDt) <= 2 ? regularFor + dt : dt
      recentDt = dt
      if (from === null) from = previous
      intervals[Math.round(dt)]++
      count++
      sum += dt
      if (now - from < WINDOW_MS) return

      const elapsed = now - from
      let low = 0, seen = intervals[0]
      while (seen < count * 0.15) seen += intervals[++low]
      const cadence = Math.max(6, Math.min(35, low))
      let late = 0
      for (let ms = Math.ceil(cadence * 1.45); ms < intervals.length; ms++) late += intervals[ms]
      // A switch between regular refresh rates can put two cadences in one window.
      const regular = regularFor >= 500 && recentDt <= 36
      const overloaded = !regular && sum / count > cadence * 1.16 && late >= count * 0.12
      const smooth = sum / count <= cadence * 1.08 && late <= count * 0.04
      clearWindow()

      if (overloaded && tier < RENDER_QUALITY.length - 1) {
        recovery = tier === retryTier ? Math.min(60000, recovery * 2) : RECOVERY_MS
        retryTier = -1
        tier++
      } else if (tier > 0 && smooth) {
        stable += elapsed
        if (stable < recovery) return
        retryTier = --tier
      } else {
        stable = 0
        return
      }
      stable = 0
      warmUntil = now + WARM_UP_MS
      return tier
    },
  }
}
