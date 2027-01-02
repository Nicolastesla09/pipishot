import { DARE_MAX, validLog, validMode } from '../src/dare.js'
import { sourceOf } from './challenge.js'

// Private rooms for two. The row in the database is the match: who sits where, when a round starts and
// ends by the server's clock, and each one's inputs so far. Nobody sends a result; both games play the two
// logs again and come to the same verdict. The project has Pages and D1 and nothing that keeps a socket
// open, so the two ask every other second instead.
export const ROOM_MS = 2 * 3600_000 // a room lives this long after its last round began
export const ROOMS_PER_HOUR = 20
export const LEAD_MS = 4000 // both ready -> go
export const ROUND_MS = 80_000 // go -> closed: a 30 s stage, and time for a lost connection to come back
export const AWAY_MS = 12_000
const LATE_MS = 2500 // the last upload may be on its way
const LETTERS = 'abcdefghijklmnopqrstuvwxyz234567'
const letters = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (v) => LETTERS[v & 31]).join('')
export const validRoom = (id) => typeof id === 'string' && /^[a-z2-7]{6}$/.test(id)

// Only a digest of a seat's key is kept.
async function digest(key) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('seat|' + key)))
  return Array.from(bytes.slice(0, 16), (n) => n.toString(16).padStart(2, '0')).join('')
}
const whole = (n, to) => Number.isSafeInteger(n) && n >= 0 && n <= to
const NOT_FOUND = [{ error: 'gone' }, 404]
const INVALID = [{ error: 'invalid' }, 400]

async function read(req) {
  if (Number(req.headers.get('content-length') || 0) > DARE_MAX + 400) return null
  const raw = await req.text()
  if (raw.length > DARE_MAX + 400) return null
  const body = JSON.parse(raw)
  return body && typeof body === 'object' ? body : null
}
// 3 AM has rules of its own for who wins; a room is for the trials, which carry one score.
const playable = (mode) => validMode(mode) && mode !== '3am' && !mode.startsWith('t-free')

export async function openRoom(req, db, now = Date.now()) {
  const body = await read(req)
  if (!body || !playable(body.mode) || !whole(body.v, 9999)) return INVALID
  await db.prepare('DELETE FROM rooms WHERE expires_at <= ?').bind(now).run()
  const id = letters(6),
    seat = letters(24),
    source = await sourceOf(req, now)
  const result = await db.prepare(`
    INSERT INTO rooms (id, version, mode, next_mode, seat_a, seen_a, source, created_at, expires_at)
    SELECT ?1, ?2, ?3, ?3, ?4, ?5, ?6, ?5, ?7
    WHERE (SELECT COUNT(*) FROM rooms WHERE source = ?6 AND created_at > ?8) < ?9
      AND NOT EXISTS (SELECT 1 FROM rooms WHERE id = ?1)
  `).bind(id, body.v, body.mode, await digest(seat), now, source, now + ROOM_MS, now - 3600_000, ROOMS_PER_HOUR).run()
  if (!result.meta?.changes) return [{ error: 'slow down' }, 429]
  return [{ seat, ...view(await rowOf(id, db, now), 'a', now) }, 200]
}

const rowOf = (id, db, now) => db.prepare('SELECT * FROM rooms WHERE id = ? AND expires_at > ?').bind(id, now).first()
const isOver = (r, now) => r.round > 0 && ((r.done_a && r.done_b) || now > r.deadline + LATE_MS)
// What one of the two is told.
function view(r, you, now) {
  const other = you === 'a' ? 'b' : 'a'
  const over = !!isOver(r, now)
  const side = (s) => ({ ready: r['ready_' + s], done: r['done_' + s], upto: r['upto_' + s], log: r['log_' + s] })
  return {
    room: r.id, v: r.version, now, you, round: r.round, mode: r.mode, next: r.next_mode, startsAt: r.starts_at, deadline: r.deadline, over,
    expiresAt: r.expires_at, left: !!r.gone && r.gone !== you,
    me: side(you),
    them: r['seat_' + other] ? { ...side(other), away: now - r['seen_' + other] > AWAY_MS } : null,
  }
}

export async function useRoom(id, req, db, now = Date.now()) {
  if (!validRoom(id)) return NOT_FOUND
  const body = await read(req)
  if (!body) return INVALID
  let row = await rowOf(id, db, now)
  if (!row) return NOT_FOUND
  if (body.do === 'join') {
    if (row.version !== body.v) return [{ error: 'version' }, 409]
    if (row.gone) return NOT_FOUND
    const seat = letters(24)
    const joined = await db.prepare('UPDATE rooms SET seat_b = ?, seen_b = ? WHERE id = ? AND seat_b IS NULL').bind(await digest(seat), now, id).run()
    if (!joined.meta?.changes) return [{ error: 'full' }, 409]
    return [{ seat, ...view(await rowOf(id, db, now), 'b', now) }, 200]
  }
  const key = typeof body.seat === 'string' ? await digest(body.seat) : ''
  const you = key && key === row.seat_a ? 'a' : key && key === row.seat_b ? 'b' : ''
  if (!you) return [{ error: 'seat' }, 403]
  // It is 'a' or 'b' and nothing else, so it may name a column.
  const own = (name) => name + '_' + you
  if (body.do === 'leave') {
    // A turn he was in the middle of is over too: the other one need not wait for the clock.
    await db.prepare(`UPDATE rooms SET gone = ?, ${own('done')} = CASE ${own('done')} WHEN 0 THEN 2 ELSE ${own('done')} END WHERE id = ? AND gone = ''`).bind(you, id).run()
  } else if (body.do === 'ready') {
    if (!whole(body.round, 9999)) return INVALID
    if (body.round === row.round + 1 && (!row.round || isOver(row, now)) && !row.gone) {
      await db.prepare(`UPDATE rooms SET ${own('ready')} = ?1 WHERE id = ?2 AND round = ?3`).bind(body.round, id, row.round).run()
      // Whichever of the two gets here first starts the round, once.
      await db.prepare(`
        UPDATE rooms SET round = round + 1, mode = next_mode, starts_at = ?1, deadline = ?2, expires_at = ?3,
          log_a = '', log_b = '', upto_a = 0, upto_b = 0, done_a = 0, done_b = 0
        WHERE id = ?4 AND ready_a = round + 1 AND ready_b = round + 1 AND gone = ''
      `).bind(now + LEAD_MS, now + LEAD_MS + ROUND_MS, now + ROOM_MS, id).run()
    }
  } else if (body.do === 'pick') {
    // The one who opened the room picks what is played next. Whoever was ready was ready for the old one.
    if (you !== 'a' || !playable(body.mode)) return INVALID
    if (!row.round || isOver(row, now)) {
      const readyA = body.ready === true && row.seat_b && !row.gone ? row.round + 1 : row.round
      if (row.next_mode !== body.mode) {
        await db.prepare('UPDATE rooms SET next_mode = ?1, ready_a = ?2, ready_b = ?3 WHERE id = ?4 AND round = ?3 AND next_mode <> ?1')
          .bind(body.mode, readyA, row.round, id).run()
      } else if (body.ready === true && row.seat_b && !row.gone) {
        await db.prepare('UPDATE rooms SET ready_a = ?1 WHERE id = ?2 AND round = ?3').bind(row.round + 1, id, row.round).run()
        await db.prepare(`
          UPDATE rooms SET round = round + 1, mode = next_mode, starts_at = ?1, deadline = ?2, expires_at = ?3,
            log_a = '', log_b = '', upto_a = 0, upto_b = 0, done_a = 0, done_b = 0
          WHERE id = ?4 AND ready_a = round + 1 AND ready_b = round + 1 AND gone = ''
        `).bind(now + LEAD_MS, now + LEAD_MS + ROUND_MS, now + ROOM_MS, id).run()
      }
    }
  } else if (body.do === 'log') {
    const { log, upto, done, round } = body
    if (!whole(round, 9999) || !whole(upto, 99999) || ![0, 1, 2].includes(done) || !validLog(log)) return INVALID
    // Inputs are only ever added to, never changed, and not after the round has closed.
    await db.prepare(`
      UPDATE rooms SET ${own('log')} = ?1, ${own('upto')} = ?2, ${own('done')} = ?3
      WHERE id = ?4 AND round = ?5 AND ${own('done')} = 0 AND deadline + ${LATE_MS} >= ?6
        AND ${own('upto')} <= ?2 AND substr(?1, 1, length(${own('log')})) = ${own('log')}
    `).bind(log, upto, done, id, round, now).run()
  } else if (body.do !== 'state') return INVALID
  // Being there is written down now and then, not with every question.
  if (now - row[own('seen')] > 4000) await db.prepare(`UPDATE rooms SET ${own('seen')} = ? WHERE id = ?`).bind(now, id).run()
  row = await rowOf(id, db, now)
  return row ? [view(row, you, now), 200] : NOT_FOUND
}
