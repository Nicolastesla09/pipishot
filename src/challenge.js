// The ghost challenge: a dare made from a real 3 AM night, fetched by link, and measured against.
import { SILENT } from './silent.js'
import { STEP } from './physics.js'
import { Player } from './replay.js'
import { DARE_MODE, packLog, unpackLog, readDare, sealDare, openDare, validId } from './dare.js'
import { API } from './world.js'

const TIMEOUT = 8000
const LONGEST = Math.ceil((SILENT.timeLimit + 12) / STEP)

export const dareOf = (game) => ({ v: SILENT.version, mode: DARE_MODE, log: packLog(game.tape.inputs) })

// A game that plays the dare's inputs, for the ghost beside him.
export function rivalOf(dare, lang) {
  return new Player({ index: 0, motion: true, toilet: null, setup: { silent: true, lang }, luck: SILENT.seed, inputs: unpackLog(dare.log), lines: [] })
}
// How a night went, in the numbers the card shows, so that the verdict never contradicts them.
export function nightOf(game) {
  const { outcome, peak, points, at } = game.silent
  return {
    won: outcome === 'win', outcome, peak: Math.round(peak), points: Math.round(points), hits: game.hits, acc: game.accuracy,
    time: Math.round((at * STEP - (game.began ?? at * STEP)) * 10) / 10,
  }
}
// The dare played through at once. Null if it never comes to an end.
export function settleDare(dare) {
  const rival = rivalOf(dare, 'en')
  for (let i = 0; i < LONGEST && !rival.game.ended; i++) rival.step()
  return rival.game.silent.outcome ? nightOf(rival.game) : null
}
export { compareNights } from './nights.js'

// ---- Links -----------------------------------------------------------------------------------------
// { id } from the server, { sealed } when it does not answer, or null when neither works.
export async function publishDare(dare, fetcher = fetch) {
  try {
    const res = await fetcher(API + '/api/challenge', {
      method: 'POST', credentials: 'omit', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(dare), signal: AbortSignal.timeout(TIMEOUT),
    })
    const { id } = res.ok ? await res.json() : {}
    if (validId(id)) return { id }
  } catch {}
  const sealed = await sealDare(dare)
  return sealed ? { sealed } : null
}
export const dareLink = (home, { id, sealed }) => home + (id ? '?c=' + id : '#c=' + sealed)

// What a link asks for, or null.
export function dareRef(loc) {
  const id = new URLSearchParams(loc.search).get('c')
  if (id !== null) return { id }
  const sealed = loc.hash.match(/^#c=(.+)$/)?.[1]
  return sealed ? { sealed } : null
}
// { dare, night }, or { error: 'gone' | 'broken' | 'version' | 'offline' }.
export async function fetchDare({ id, sealed }, fetcher = fetch) {
  let dare
  if (sealed) dare = await openDare(sealed)
  else {
    if (!validId(id)) return { error: 'gone' }
    try {
      const res = await fetcher(API + '/api/challenge/' + id, { credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT) })
      if (res.status === 404) return { error: 'gone' }
      if (!res.ok) return { error: 'offline' }
      dare = readDare(await res.json())
    } catch (error) {
      return { error: error instanceof SyntaxError ? 'broken' : 'offline' }
    }
  }
  if (!dare) return { error: 'broken' }
  // Another version of the rules would play the same inputs to another end.
  if (dare.v !== SILENT.version) return { error: 'version' }
  const night = settleDare(dare)
  return night ? { dare, night } : { error: 'broken' }
}
