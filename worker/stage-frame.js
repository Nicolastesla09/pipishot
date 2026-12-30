// A chat crawler cannot draw the scene. Keep one small, HUD-free still with
// the same expiry and rate limit as challenges, isolated from playable logs.
import { validId } from '../src/dare.js'
import { parseStageCode } from '../src/stage-codes.js'
import { storeChallenge } from './challenge.js'

export const FRAME_LIMIT = 128 * 1024
// Only canvas JPEGs, single sequential scan, no EXIF, comments or trailing data.
function frameJPEG(bytes) {
  if (bytes[0] !== 255 || bytes[1] !== 216) return false
  let sized = false, write = 2
  for (let i = 2; i + 4 < bytes.length;) {
    if (bytes[i++] !== 255) return false
    const marker = bytes[i++]
    const size = bytes[i] * 256 + bytes[i+1]
    if (size < 2 || i + size > bytes.length) return false
    // Browser encoders may include colour profiles or metadata. Drop all of it.
    if ((marker >= 0xe0 && marker <= 0xef) || marker === 0xfe) {
      i += size
      continue
    }
    if (marker === 0xc0) {
      if (sized || size !== 17 || bytes[i+2] !== 8 || bytes[i+7] !== 3 ||
        bytes[i+3] * 256 + bytes[i+4] !== 630 || bytes[i+5] * 256 + bytes[i+6] !== 1200) return false
      sized = true
    } else if (marker === 0xda) {
      if (!sized || size !== 12) return false
      for (let j = i + size; j < bytes.length; j++) {
        if (bytes[j] !== 255 || bytes[++j] === 0) continue
        if (j !== bytes.length - 1 || bytes[j] !== 217) return false
        bytes.copyWithin(write, i - 2)
        return bytes.slice(0, write + bytes.length - i + 2)
      }
      return false
    } else if (marker !== 0xc4 && marker !== 0xdb) return false
    bytes.copyWithin(write, i - 2, i + size)
    write += size + 2
    i += size
  }
  return false
}

export async function stageFrameResponse(req, db, now = Date.now()) {
  const params = new URL(req.url).searchParams
  const code = params.get('play')
  const error = status => new Response(null, { status })
  if (!db) return error(503)
  if (!parseStageCode(code)?.kit) return error(400)
  if (req.method === 'POST') {
    const { headers } = req
    if (headers.get('content-type') !== 'image/jpeg' || headers.get('origin') !== new URL(req.url).origin) return error(403)
    if (!headers.has('content-length') || Number(headers.get('content-length')) > FRAME_LIMIT) return error(413)
    const bytes = new Uint8Array(await req.arrayBuffer())
    const photo = bytes.length <= FRAME_LIMIT && frameJPEG(bytes)
    if (!photo) return error(400)
    const [result, status] = await storeChallenge(req, db, now, { v: 0, mode: code, log: photo }, 'frame:')
    return Response.json(result, { status, headers: { 'cache-control': 'no-store' } })
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return error(405)
  const id = params.get('id')
  if (!validId(id)) return error(404)
  const row = await db.prepare('SELECT log, expires_at FROM challenges WHERE id = ? AND mode = ? AND version = 0 AND expires_at > ?')
    .bind('frame:' + id, code, now).first()
  if (!row) return error(404)
  const bytes = new Uint8Array(row.log)
  return new Response(req.method === 'HEAD' ? null : bytes, { headers: {
    'content-type': 'image/jpeg', 'content-length': String(bytes.length),
    'cache-control': 'public, max-age=' + Math.min(86400, Math.floor((row.expires_at - now) / 1000)),
    'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox",
  } })
}
