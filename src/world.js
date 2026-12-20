// World leaderboard client. The score store is a Cloudflare Worker + D1 (see worker/). The game
// stays fully playable offline: every call here fails soft and returns null.
// Base URL: same origin by default (the Worker also serves the game), or PIPI_API at build time.
/* global __PIPI_API__ */
export const API = (typeof __PIPI_API__ === 'string' ? __PIPI_API__ : '').replace(/\/$/, '')

export const NAME_MAX = 16
export const cleanName = (s) =>
  String(s ?? '')
    .normalize('NFKC')
    .replace(/[\u0000-\u001f\u007f<>&"'`\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, NAME_MAX)

export function newPid() {
  const a = new Uint8Array(16)
  crypto.getRandomValues(a)
  return [...a].map((b) => b.toString(16).padStart(2, '0')).join('')
}
export const validPid = (p) => typeof p === 'string' && /^[0-9a-f]{32}$/.test(p)

async function call(path, init, timeout = 6000) {
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), timeout)
  try {
    const res = await fetch(API + path, { ...init, signal: ctl.signal, cache: 'no-store' })
    if (!res.ok) return null
    return await res.json()
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

// Upload the player's best score + name. Resolves to { rank, total, top } or null.
export function submitScore({ pid, name, score, streak }) {
  if (!validPid(pid) || !name) return Promise.resolve(null)
  return call('/api/score', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ pid, name: cleanName(name), score: score | 0, streak: streak | 0 }),
  })
}

export function fetchRank(pid) {
  return call('/api/rank?pid=' + encodeURIComponent(validPid(pid) ? pid : ''))
}
