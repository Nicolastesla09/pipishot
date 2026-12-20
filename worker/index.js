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

export const cleanName = (s) =>
  String(s ?? '')
    .normalize('NFKC')
    .replace(/[\u0000-\u001f\u007f<>&"'`\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 16)

export function parseScore(b) {
  if (!b || typeof b !== 'object') return null
  const name = cleanName(b.name)
  if (!/^[0-9a-f]{32}$/.test(b.pid) || name.length < 2) return null
  const { score, streak } = b
  if (!Number.isSafeInteger(score) || score < 0 || score > MAX_SCORE) return null
  if (!Number.isSafeInteger(streak) || streak < 0 || streak > MAX_STREAK) return null
  return { pid: b.pid, name, score, streak }
}

async function board(db, pid) {
  const me = /^[0-9a-f]{32}$/.test(pid || '') ? await db.prepare('SELECT name, score FROM players WHERE pid = ?').bind(pid).first() : null
  const [{ results: top }, count, ahead] = await Promise.all([
    db.prepare('SELECT pid, name, score FROM players WHERE score > 0 ORDER BY score DESC, updated_at ASC LIMIT 5').all(),
    db.prepare('SELECT COUNT(*) AS n FROM players WHERE score > 0').first(),
    me && me.score > 0 ? db.prepare('SELECT COUNT(*) AS n FROM players WHERE score > ?').bind(me.score).first() : null,
  ])
  return {
    rank: ahead ? ahead.n + 1 : 0,
    total: count.n,
    top: top.map((r) => ({ name: r.name, score: r.score, me: r.pid === pid })),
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
      if (url.pathname === '/api/rank' && req.method === 'GET') return json(await board(env.DB, url.searchParams.get('pid')))
      if (url.pathname === '/api/score' && req.method === 'POST') {
        if (Number(req.headers.get('content-length') || 0) > 1024) return json({ error: 'too large' }, 413)
        const p = parseScore(await req.json().catch(() => null))
        if (!p) return json({ error: 'invalid' }, 400)
        const now = Date.now()
        const old = await env.DB.prepare('SELECT name, score, updated_at FROM players WHERE pid = ?').bind(p.pid).first()
        if (old && old.name === p.name && now - old.updated_at < MIN_GAP_MS) return json({ error: 'slow down' }, 429)
        // Keep the best score ever seen; renames always apply.
        await env.DB.prepare(
          `INSERT INTO players (pid, name, score, streak, updated_at) VALUES (?1, ?2, ?3, ?4, ?5)
           ON CONFLICT(pid) DO UPDATE SET name = ?2, updated_at = ?5,
             score = MAX(score, ?3), streak = MAX(streak, ?4)`,
        ).bind(p.pid, p.name, p.score, p.streak, now).run()
        return json(await board(env.DB, p.pid))
      }
      return json({ error: 'not found' }, 404)
    } catch {
      return json({ error: 'server' }, 500)
    }
  },
}
