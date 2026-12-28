// The ghost challenge: a dare made from a real turn, fetched by link, and measured against. 3 AM and
// every trial can be dared: whatever plays the same from its code and the inputs alone.
import { SILENT } from './silent.js'
import { STEP } from './physics.js'
import { Player } from './replay.js'
import { DARE_MODE, packLog, unpackLog, readDare, sealDare, openDare, validId } from './dare.js'
import { isDareable, isTrialVersion, TRIAL, trialOf, trialResult } from './trial.js'
import { isCustom } from './custom.js'
import { isStageCode } from './stage-codes.js'
import { stageResultQuery, writeStageResult } from './stage-result.js'
import { API } from './world.js'

const TIMEOUT = 8000

const versionOf = (mode) => (mode === DARE_MODE ? SILENT.version : TRIAL.version)
export const dareOf = (game) => ({ v: game.level.silentVersion ?? game.level.trialVersion ?? versionOf(game.code), mode: game.code, log: packLog(game.tape.inputs) })

// A game that plays the dare's inputs, for the ghost beside him.
export function rivalOf(dare, lang) {
  const night = dare.mode === DARE_MODE
  return new Player({ index: 0, motion: true, toilet: null, setup: night ? { silent: true, silentVersion: dare.v, lang } : { trial: dare.mode, trialVersion: dare.v, lang },
    luck: SILENT.seed, inputs: unpackLog(dare.log), lines: night ? [] : null })
}
// How a turn went, in the numbers the card shows, so that the verdict never contradicts them.
export function nightOf(game) {
  if (game.trial) return { ...trialResult(game), hits: game.hits }
  const { outcome, peak, points, at } = game.silent
  return {
    won: outcome === 'win', outcome, peak: Math.round(peak), points: Math.round(points), hits: game.hits, acc: game.accuracy,
    time: Math.round((at * STEP - (game.began ?? at * STEP)) * 10) / 10,
  }
}
// The dare played through at once. Null if it never comes to an end.
export function settleDare(dare) {
  const rival = rivalOf(dare, 'en')
  const { game } = rival
  const longest = Math.ceil((game.level.timeLimit + 12) / STEP)
  for (let i = 0; i < longest && !game.ended; i++) rival.step()
  return game.ended || game.silent?.outcome ? nightOf(game) : null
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
// Bots cannot read the sealed fragment. Public hints select art only, never the ghost or verdict.
export function dareLink(home, { id, sealed }, mode, night) {
  let query = ''
  if (mode === DARE_MODE)
    query = '?' + writeStageResult(new URLSearchParams({ mode }), night && { hit: night.acc, points: night.points })
  else if (isStageCode(mode)) query = stageResultQuery(mode, night && { hit: night.acc })
  return home + query + (id ? (query ? '&' : '?') + 'c=' + id : '#c=' + sealed)
}

// What a link asks for, or null.
export function dareRef(loc) {
  const id = new URLSearchParams(loc.search).get('c')
  if (id !== null) return { id }
  const sealed = loc.hash.match(/^#c=(.+)$/)?.[1]
  return sealed ? { sealed } : null
}
// { dare, night }, or { error: 'gone' | 'broken' | 'version' | 'offline', mode? }: with a mode, that very
// puzzle can still be practised.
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
  if (!dare || (dare.mode !== DARE_MODE && (!trialOf(dare.mode) || !isDareable(dare.mode)))) return { error: 'broken' }
  const mode = dare.mode === DARE_MODE ? {} : { mode: dare.mode }
  // Another version of the rules would play the same inputs to another end.
  const legacyNight = dare.mode === DARE_MODE && (dare.v === 1 || dare.v === 2)
  const legacyTrial = dare.mode !== DARE_MODE && isTrialVersion(dare.v)
  if (!legacyNight && !legacyTrial && dare.v !== versionOf(dare.mode)) return { error: 'version', ...mode }
  const night = settleDare(dare)
  // A stage somebody built is only sent along with a turn that clears it (main.js, makeDare).
  if (isCustom(dare.mode) && !night?.won) return { error: 'broken' }
  return night ? { dare, night } : { error: 'broken', ...mode }
}
