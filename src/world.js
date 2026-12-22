// World leaderboard client. The score store is a Cloudflare Worker + D1 (see worker/). The game
// stays fully playable offline: every call here fails soft and returns null.
// Base URL: same origin by default (the Worker also serves the game), or PIPI_API at build time.
/* global __PIPI_API__ */
export const API = (typeof __PIPI_API__ === 'string' ? __PIPI_API__ : '').replace(/\/$/, '')

import { cleanName } from './nickname.js'
export { cleanName }

export function newPid() {
  const a = new Uint8Array(16)
  crypto.getRandomValues(a)
  return [...a].map((b) => b.toString(16).padStart(2, '0')).join('')
}
export const validPid = (p) => typeof p === 'string' && /^[0-9a-f]{32}$/.test(p)

export const SUBMIT_TIMEOUT = 8000

async function request(path, init, signal) {
  try {
    const res = await fetch(API + path, { ...init, signal, cache: 'no-store' })
    if (!res.ok) return { error: res.status }
    const data = await res.json()
    if (!Array.isArray(data?.top) || !Number.isInteger(data.total)) return { error: 502 }
    return data
  } catch {
    return null
  }
}

// Always settles within `timeout`: aborting is not enough on its own, because a fetch wrapper
// (extension, in-app browser, service worker) may never honour the signal.
async function call(path, init, timeout = 6000) {
  const ctl = new AbortController()
  let timer
  const deadline = new Promise((resolve) => {
    timer = setTimeout(() => {
      ctl.abort()
      resolve({ error: 'timeout' })
    }, timeout)
  })
  try {
    return await Promise.race([request(path, init, ctl.signal), deadline])
  } finally {
    clearTimeout(timer)
  }
}

// Upload the player's best score + name. Resolves to { rank, total, top }, { error } or null.
// Safe to retry: the server keeps the maximum.
export function submitScore({ pid, name, score, streak }, accountId, timeout = SUBMIT_TIMEOUT) {
  if (accountId) {
    return call('/api/score', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-pipi-account': accountId },
      body: JSON.stringify({ score, streak }),
    }, timeout)
  }
  if (!validPid(pid) || !name) return Promise.resolve({ error: 400 })
  return call('/api/score', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ pid, name: cleanName(name), score, streak }),
  }, timeout)
}

export function fetchRank(pid, candidate, accountId) {
  const params = new URLSearchParams()
  if (!accountId && validPid(pid)) params.set('pid', pid)
  if (Number.isSafeInteger(candidate) && candidate > 0) params.set('candidate', candidate)
  const query = params.toString()
  return call('/api/rank' + (query ? '?' + query : ''),
    accountId ? { headers: { 'x-pipi-account': accountId } } : undefined)
}

export function shouldOfferScore(board, candidate) {
  return !!board && !board.error &&
    Number.isInteger(board.projectedRank) && board.projectedRank > 0 &&
    candidate > board.myScore &&
    (board.rank === 0 || (board.rank > 0 && board.projectedRank < board.rank))
}
