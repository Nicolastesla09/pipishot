import { partyRequest } from './party.js'
import { accountSession, authRequired, authRoute, privateJson, sameOriginJson } from './auth.js'
import { stageFrameResponse } from './stage-frame.js'
import { loadChallenge, saveChallenge } from './challenge.js'
import { openRoom, useRoom } from './room.js'
import { cleanName } from '../src/nickname.js'
import { nextTitle } from '../src/titles.js'
export { cleanName }

// PipiShot world leaderboard: Cloudflare Worker + D1. Static game files are served by the
// `assets` binding (dist/); only /api/* reaches this code.
// Scores are reported by the client, so this is a casual leaderboard: values are validated and
// rate-limited, but a determined cheater can still forge a score.
export const MAX_SCORE = 5_000_000
export const MAX_STREAK = 100_000
const MIN_GAP_MS = 2000

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'access-control-allow-origin': '*' },
  })

function scoreValues(b) {
  if (!b || typeof b !== 'object') return null
  const { score, streak } = b
  if (!Number.isSafeInteger(score) || score < 0 || score > MAX_SCORE) return null
  if (!Number.isSafeInteger(streak) || streak < 0 || streak > MAX_STREAK) return null
  return { score, streak }
}

export function parseScore(b) {
  const values = scoreValues(b)
  const name = cleanName(b?.name)
  if (!values || typeof b.pid !== 'string' || !/^[0-9a-f]{32}$/.test(b.pid) || name.length < 2) return null
  return { pid: b.pid, name, ...values }
}

async function board(db, pid, candidate, accounts = false) {
  const rows = accounts
    ? '(SELECT pid, name, score FROM players UNION ALL SELECT a.id AS pid, a.name, s.score FROM account_scores s JOIN accounts a ON a.id = s.account_id)'
    : 'players'
  const me = pid ? await db.prepare('SELECT name, score FROM ' + rows + ' WHERE pid = ?').bind(pid).first() : null
  const myScore = me?.score || 0
  const aheadOf = (score) => db.prepare('SELECT COUNT(*) AS n FROM ' + rows + ' WHERE score > ?').bind(score).first()
  const [{ results: top }, count, ahead, projected] = await Promise.all([
    db.prepare('SELECT pid, name, score FROM ' + rows + ' WHERE score > 0 ORDER BY score DESC, pid ASC LIMIT 20').all(),
    db.prepare('SELECT COUNT(*) AS n FROM ' + rows + ' WHERE score > 0').first(),
    myScore > 0 ? aheadOf(myScore) : null,
    candidate > myScore ? aheadOf(candidate) : null,
  ])
  // Points still needed for the next title, for the score this response ranks (candidate or posted).
  const place = projected
    ? { score: candidate, rank: projected.n + 1, total: count.n + (myScore > 0 ? 0 : 1) }
    : ahead ? { score: myScore, rank: ahead.n + 1, total: count.n } : null
  const step = place && nextTitle(place.rank, place.total)
  const holder = step && await db
    .prepare('SELECT score FROM ' + rows + ' WHERE score > 0 ORDER BY score DESC LIMIT 1 OFFSET ?')
    .bind(step.rank - 1).first()
  let rank = 0
  return {
    next: holder ? { score: place.score, index: step.index, points: holder.score - place.score } : null,
    rank: ahead ? ahead.n + 1 : 0,
    total: count.n,
    myScore,
    myName: me?.name || '',
    projectedRank: projected ? projected.n + 1 : null,
    top: top.map((row, i) => {
      if (i === 0 || row.score !== top[i - 1].score) rank = i + 1
      return { name: row.name, score: row.score, rank, me: row.pid === pid }
    }),
  }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url)
    if (!url.pathname.startsWith('/api/')) return new Response('Not found', { status: 404 })
    const enabled = authRequired(env || {})
    if (req.method === 'OPTIONS' && !enabled)
      return new Response(null, {
        status: 204,
        headers: {
          'access-control-allow-origin': '*',
          'access-control-allow-methods': 'GET, POST, OPTIONS',
          'access-control-allow-headers': 'content-type',
        },
      })
    try {
      if (url.pathname.startsWith('/api/auth/')) {
        return await authRoute(req, env || {}, url.pathname.slice('/api/auth/'.length))
      }
      // Challenges are open to guests, with sign-in on or off.
      if (url.pathname === '/api/stage-frame') return await stageFrameResponse(req, env?.DB)
      const dare = url.pathname.match(/^\/api\/challenge(?:\/([^/]*))?$/)
      if (dare && req.method === (dare[1] === undefined ? 'POST' : 'GET')) {
        const respond = enabled ? privateJson : json
        if (!env?.DB) return respond({ error: 'unavailable' }, 503)
        if (dare[1] !== undefined) return respond(...(await loadChallenge(dare[1], env.DB)))
        if (enabled && !sameOriginJson(req, env)) return respond({ error: 'origin' }, 403)
        return respond(...(await saveChallenge(req, env.DB)))
      }
      const party = url.pathname.match(/^\/api\/party(?:\/([^/]+))?$/)
      if (party) {
        const respond = enabled ? privateJson : json
        if (!env?.DB) return respond({ error: 'unavailable' }, 503)
        if (req.method === 'POST' && enabled && !sameOriginJson(req, env)) return respond({ error: 'origin' }, 403)
        return respond(...(await partyRequest(req, env.DB, party[1])))
      }
      const room = req.method === 'POST' && url.pathname.match(/^\/api\/room(?:\/([^/]*))?$/)
      if (room) {
        const respond = enabled ? privateJson : json
        if (!env?.DB) return respond({ error: 'unavailable' }, 503)
        if (enabled && !sameOriginJson(req, env)) return respond({ error: 'origin' }, 403)
        return respond(...(await (room[1] === undefined ? openRoom(req, env.DB) : useRoom(room[1], req, env.DB))))
      }
      const read = url.pathname === '/api/rank' && req.method === 'GET'
      const write = url.pathname === '/api/score' && req.method === 'POST'
      if ((read || write) && !env?.DB) return json({ error: 'unavailable' }, 503)
      const candidate = Number(url.searchParams.get('candidate'))
      const projection = Number.isSafeInteger(candidate) && candidate > 0 && candidate <= MAX_SCORE ? candidate : 0
      if (enabled && (read || write)) {
        const account = await accountSession(req, env.DB)
        const expected = req.headers.get('x-pipi-account')
        if ((expected && expected !== account?.id) || (write && (!account?.name || expected !== account.id))) {
          return privateJson({ error: 'session' }, 401)
        }
        if (read) return privateJson(await board(env.DB, expected && account?.id, projection, true))
        if (!sameOriginJson(req, env)) return privateJson({ error: 'origin' }, 403)
        const raw = await req.text()
        if (raw.length > 1024) return privateJson({ error: 'too large' }, 413)
        const values = scoreValues(JSON.parse(raw))
        if (!values || !values.score) return privateJson({ error: 'invalid' }, 400)
        const now = Date.now()
        const result = await env.DB.prepare(`
          INSERT INTO account_scores (account_id, score, streak, updated_at)
          SELECT account_id, ?1, ?2, ?3 FROM sessions WHERE digest = ?4 AND expires_at > ?3
          ON CONFLICT(account_id) DO UPDATE SET updated_at = ?3,
            score = MAX(score, ?1), streak = MAX(streak, ?2)
          WHERE account_scores.updated_at <= ?5
        `).bind(values.score, values.streak, now, account.digest, now - MIN_GAP_MS).run()
        if (!result.meta?.changes) return privateJson({ error: 'slow down' }, 429)
        return privateJson(await board(env.DB, account.id, 0, true))
      }
      if (read) {
        const pid = url.searchParams.get('pid')
        return json(await board(env.DB, /^[0-9a-f]{32}$/.test(pid || '') ? pid : null, projection))
      }
      if (url.pathname === '/api/score' && req.method === 'POST') {
        if (Number(req.headers.get('content-length') || 0) > 1024) return json({ error: 'too large' }, 413)
        const p = parseScore(await req.json().catch(() => null))
        if (!p) return json({ error: 'invalid' }, 400)
        const now = Date.now()
        // Apply the write interval atomically, including nickname updates.
        const result = await env.DB.prepare(
          `INSERT INTO players (pid, name, score, streak, updated_at) VALUES (?1, ?2, ?3, ?4, ?5)
           ON CONFLICT(pid) DO UPDATE SET name = ?2, updated_at = ?5,
             score = MAX(score, ?3), streak = MAX(streak, ?4)
           WHERE players.updated_at <= ?6`,
        ).bind(p.pid, p.name, p.score, p.streak, now, now - MIN_GAP_MS).run()
        if (result.meta?.changes === 0) return json({ error: 'slow down' }, 429)
        return json(await board(env.DB, p.pid))
      }
      return json({ error: 'not found' }, 404)
    } catch (error) {
      const respond = enabled ? privateJson : json
      return error instanceof SyntaxError ? respond({ error: 'invalid' }, 400) : respond({ error: 'server' }, 500)
    }
  },
}
