// What travels between two players: the rules' version, the mode, and one night as inputs by step.
// No names, no accounts and no claimed result: whoever opens it plays the inputs again and sees for
// himself how it ended. Pure, because the Worker checks a dare with the same code.
export const DARE_MODE = '3am'
export const DARE_MAX = 24000 // characters of log
// Steps since the input before, then what it was: `a45,29` the dials, `t1`/`t0` fire on and off, `x` cut.
const ENTRY = '\\d{1,4}(?:a-?\\d{1,3},\\d{1,3}|t[01]|x)'
const LOG = new RegExp('^' + ENTRY + '(?:;' + ENTRY + ')*$')
const ID = /^[a-z2-9]{12}$/

export const validId = (id) => typeof id === 'string' && ID.test(id)

// A dare read from anywhere outside: the checked fields and nothing else, or null.
export function readDare(raw) {
  if (!raw || typeof raw !== 'object') return null
  const { v, mode, log } = raw
  if (!Number.isInteger(v) || v < 1 || v > 9999 || mode !== DARE_MODE) return null
  if (typeof log !== 'string' || log.length > DARE_MAX || !LOG.test(log) || !log.includes('t1')) return null
  return { v, mode, log }
}

// The 3 AM room is the same on every screen and in every language, so only the hands are kept.
export function packLog(inputs) {
  let last = 0
  const out = []
  for (const [step, code, a, b] of inputs) {
    if (code !== 'a' && code !== 't' && code !== 'x') continue
    out.push(step - last + code + (code === 'a' ? a + ',' + b : code === 't' ? (a ? 1 : 0) : ''))
    last = step
  }
  return out.join(';')
}
export function unpackLog(log) {
  let step = 0
  return log.split(';').map((entry) => {
    const [, wait, code, rest] = entry.match(/^(\d+)([atx])(.*)$/)
    step += Number(wait)
    return [step, code, ...(rest ? rest.split(',').map(Number) : [])]
  })
}

// ---- Links that need no server: the whole dare after the #, which browsers never send anywhere ----
const LINK_MAX = 6000
const toText = (bytes) => btoa(Array.from(bytes, (n) => String.fromCharCode(n)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const toBytes = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer())

// '' when it is too long to survive being pasted into a chat.
export async function sealDare({ v, log }) {
  const plain = new TextEncoder().encode(v + '|' + log)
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
    if (bytes.length > DARE_MAX + 8) return null
    const [, v, log] = new TextDecoder().decode(bytes).match(/^(\d{1,4})\|(.*)$/) || []
    return readDare({ v: Number(v), mode: DARE_MODE, log })
  } catch {
    return null
  }
}
