// What travels between two players: the rules' version, the mode, and one turn as inputs by step.
// No names, no accounts and no claimed result: whoever opens it plays the inputs again and sees for
// himself how it ended. Pure, because the Worker checks a dare with the same code.
import { isStageCode, parseStageCode } from './stage-codes.js'

export const DARE_MODE = '3am'
export const DARE_MAX = 24000 // characters of log
// 3 AM, a day's puzzle, a special, or a challenge somebody built. Stage links must carry the fields
// needed to recreate the stage. Other trial codes are checked by shape here and resolved by trialOf.
const MODE = /^(?:3am|day-\d{4}-\d\d-\d\d|t-[a-z]{2,12}(?:-\d{1,3})?|c-[a-z0-9]{6,60})$/
// Steps since the input before, then what it was: `a45,29` the dials, `t1`/`t0` fire on and off, `x` cut,
// and outside 3 AM (where the pockets are empty) `d` a drink and `s` an aim support.
const HANDS = '\\d{1,4}(?:a-?\\d{1,3},\\d{1,3}|t[01]|x'
const list = (entry) => new RegExp('^' + entry + '(?:;' + entry + ')*$')
const NIGHT = list(HANDS + ')'),
  TRIAL = list(HANDS + '|[ds])')
const ID = /^[a-z2-9]{12}$/

export const validId = (id) => typeof id === 'string' && ID.test(id)
export const validMode = (mode) => typeof mode === 'string' && (isStageCode(mode) ? parseStageCode(mode) !== null : MODE.test(mode))

// A dare read from anywhere outside: the checked fields and nothing else, or null.
export function readDare(raw) {
  if (!raw || typeof raw !== 'object') return null
  const { v, mode, log } = raw
  if (!Number.isInteger(v) || v < 1 || v > 9999 || !validMode(mode)) return null
  if (typeof log !== 'string' || log.length > DARE_MAX || !(mode === DARE_MODE ? NIGHT : TRIAL).test(log) || !log.includes('t1')) return null
  return { v, mode, log }
}

// The inputs of a trial so far, which may be none.
export const validLog = (log) => typeof log === 'string' && log.length <= DARE_MAX && (!log || TRIAL.test(log))

// These rooms are the same on every screen and in every language, so only the hands are kept.
const KEPT = 'atxds'
export function packLog(inputs) {
  let last = 0
  const out = []
  for (const [step, code, a, b] of inputs) {
    if (!KEPT.includes(code)) continue
    // Held still for longer than four digits can say: a repeat of nothing keeps the count going.
    for (; step - last > 9999; last += 9999) out.push('9999t0')
    out.push(step - last + code + (code === 'a' ? a + ',' + b : code === 't' ? (a ? 1 : 0) : ''))
    last = step
  }
  return out.join(';')
}
export function unpackLog(log) {
  let step = 0
  if (!log) return []
  return log.split(';').map((entry) => {
    const [, wait, code, rest] = entry.match(/^(\d+)([a-z])(.*)$/)
    step += Number(wait)
    return [step, code, ...(rest ? rest.split(',').map(Number) : [])]
  })
}

// ---- Links that need no server: the whole dare after the #, which browsers never send anywhere ----
const LINK_MAX = 6000
const toText = (bytes) => btoa(Array.from(bytes, (n) => String.fromCharCode(n)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const toBytes = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer())

// `version|log` is a night in 3 AM, as it was before there were other modes; else `version|mode|log`.
// '' when it is too long to survive being pasted into a chat.
export async function sealDare({ v, mode = DARE_MODE, log }) {
  if (!validMode(mode)) return ''
  const plain = new TextEncoder().encode(v + '|' + (mode === DARE_MODE ? '' : mode + '|') + log)
  let sealed = 'r' + toText(plain)
  if (typeof CompressionStream === 'function') sealed = 'z' + toText(await through(plain, new CompressionStream('deflate-raw')))
  return sealed.length <= LINK_MAX ? sealed : ''
}
export async function openDare(sealed) {
  try {
    if (typeof sealed !== 'string' || sealed.length > LINK_MAX) return null
    let bytes = toBytes(sealed.slice(1))
    if (sealed[0] === 'z') bytes = await through(bytes, new DecompressionStream('deflate-raw'))
    else if (sealed[0] !== 'r') return null
    if (bytes.length > DARE_MAX + 80) return null
    const [, v, mode, log] = new TextDecoder().decode(bytes).match(/^(\d{1,4})\|(?:([a-z0-9-]+)\|)?(.*)$/) || []
    return readDare({ v: Number(v), mode: mode || DARE_MODE, log })
  } catch {
    return null
  }
}
