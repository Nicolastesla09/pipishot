// Cloudflare Pages Function: forwards /api/* to the leaderboard worker logic (needs the DB binding).
import worker from '../../worker/index.js'
export const onRequest = ({ request, env }) => worker.fetch(request, env)
