import { cleanName } from '../src/nickname.js'
export { cleanName }

// Pipi Shot world leaderboard: Cloudflare Worker + D1. Static game files are served by the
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

export function parseScore(b) {
  if (!b || typeof b !== 'object') return null
  const name = cleanName(b.name)
  if (!/^[0-9a-f]{32}$/.test(b.pid) || name.length < 2) return null
  const { score, streak } = b
  if (!Number.isSafeInteger(score) || score < 0 || score > MAX_SCORE) return null
  if (!Number.isSafeInteger(streak) || streak < 0 || streak > MAX_STREAK) return null
  return { pid: b.pid, name, score, streak }
}

async function board(db, pid, candidate) {
  const me = /^[0-9a-f]{32}$/.test(pid || '')
    ? await db.prepare('SELECT name, score FROM players WHERE pid = ?').bind(pid).first()
    : null
  const myScore = me?.score || 0
  const aheadOf = (score) => db.prepare('SELECT COUNT(*) AS n FROM players WHERE score > ?').bind(score).first()
  const [{ results: top }, count, ahead, projected] = await Promise.all([
    db.prepare('SELECT pid, name, score FROM players WHERE score > 0 ORDER BY score DESC, pid ASC LIMIT 5').all(),
    db.prepare('SELECT COUNT(*) AS n FROM players WHERE score > 0').first(),
    myScore > 0 ? aheadOf(myScore) : null,
    candidate > myScore ? aheadOf(candidate) : null,
  ])
  let rank = 0
  return {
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
    if (req.method === 'OPTIONS')
      return new Response(null, {
        status: 204,
        headers: {
          'access-control-allow-origin': '*',
          'access-control-allow-methods': 'GET, POST, OPTIONS',
          'access-control-allow-headers': 'content-type',
        },
      })
    try {
      const read = url.pathname === '/api/rank' && req.method === 'GET'
      const write = url.pathname === '/api/score' && req.method === 'POST'
      if ((read || write) && !env?.DB) return json({ error: 'unavailable' }, 503)
      if (read) {
        const candidate = Number(url.searchParams.get('candidate'))
        return json(await board(env.DB, url.searchParams.get('pid'),
          Number.isSafeInteger(candidate) && candidate > 0 && candidate <= MAX_SCORE ? candidate : 0))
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
    } catch {
      return json({ error: 'server' }, 500)
    }
  },
}
