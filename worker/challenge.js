import { DARE_MAX, readDare, validId } from '../src/dare.js'

// Ghost challenges: a night of 3 AM as inputs, kept for a month under a random id. Anyone may post or
// open one, signed in or not. Nothing here is a score: the player's own game works out how it ended.
export const KEEP_MS = 30 * 86400_000
export const PER_HOUR = 40
const LETTERS = 'abcdefghijklmnopqrstuvwxyz234567'
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (n) => LETTERS[n & 31]).join('')

// Who is posting, only to slow a flood down: a few bits of a hash that changes daily, shared by many
// addresses, so it cannot be turned back into one.
export async function sourceOf(req, now) {
  const text = Math.floor(now / 86400_000) + '|' + (req.headers.get('cf-connecting-ip') || '')
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))
  return Array.from(bytes.slice(0, 3), (n) => n.toString(16).padStart(2, '0')).join('')
}

// Resolves [body, status].
export async function saveChallenge(req, db, now = Date.now()) {
  if (Number(req.headers.get('content-length') || 0) > DARE_MAX + 200) return [{ error: 'too large' }, 413]
  const raw = await req.text()
  if (raw.length > DARE_MAX + 200) return [{ error: 'too large' }, 413]
  const dare = readDare(JSON.parse(raw))
  if (!dare) return [{ error: 'invalid' }, 400]
  return storeChallenge(req, db, now, dare)
}

export async function storeChallenge(req, db, now, dare, prefix = '') {
  await db.prepare('DELETE FROM challenges WHERE expires_at <= ?').bind(now).run()
  const id = newId(),
    source = prefix + await sourceOf(req, now)
  const result = await db.prepare(`
    INSERT INTO challenges (id, version, mode, log, source, created_at, expires_at)
    SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7
    WHERE (SELECT COUNT(*) FROM challenges WHERE source = ?5 AND created_at > ?8) < ?9
  `).bind(prefix + id, dare.v, dare.mode, dare.log, source, now, now + KEEP_MS, now - 3600_000, PER_HOUR).run()
  return result.meta?.changes ? [{ id }, 200] : [{ error: 'slow down' }, 429]
}

export async function loadChallenge(id, db, now = Date.now()) {
  const row = validId(id)
    ? await db.prepare('SELECT version, mode, log FROM challenges WHERE id = ? AND expires_at > ?').bind(id, now).first()
    : null
  return row ? [{ v: row.version, mode: row.mode, log: row.log }, 200] : [{ error: 'not found' }, 404]
}
