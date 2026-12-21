import { createRemoteJWKSet, jwtVerify } from 'jose'
import { cleanName } from '../src/nickname.js'

const SESSION = '__Host-pipi-session'
const CHALLENGE = '__Host-pipi-challenge'
const THIRTY_DAYS = 30 * 86400
const FIVE_MINUTES = 300
const keys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'))
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)))
const hex = values => Array.from(values, n => n.toString(16).padStart(2, '0')).join('')
const digest = async value => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))))
const cookie = (name, value, seconds) =>
  name + '=' + value + '; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=' + seconds

function readCookie(req, name) {
  const item = (req.headers.get('cookie') || '').split(';')
    .map(pair => pair.trim()).find(pair => pair.startsWith(name + '='))
  const value = item?.slice(name.length + 1)
  return /^[a-f0-9]{64}$/.test(value || '') ? value : null
}

export function authRequired(env) { return env?.AUTH_REQUIRED === 'true' }

export function privateJson(body, status = 200, cookies = []) {
  const headers = new Headers({ 'content-type': 'application/json', 'cache-control': 'no-store' })
  for (const item of cookies) headers.append('set-cookie', item)
  return new Response(JSON.stringify(body), { status, headers })
}

export function sameOriginJson(req, env) {
  return !!env.APP_ORIGIN && req.headers.get('origin') === env.APP_ORIGIN &&
    new URL(req.url).origin === env.APP_ORIGIN &&
    req.headers.get('content-type')?.split(';')[0] === 'application/json'
}

export async function accountSession(req, db) {
  const token = readCookie(req, SESSION)
  if (!token) return null
  return db.prepare(`
    SELECT a.id, a.google_sub, a.name, s.digest, s.expires_at FROM sessions s
    JOIN accounts a ON a.id = s.account_id
    WHERE s.digest = ? AND s.expires_at > ?
  `).bind(await digest(token), Date.now()).first()
}

const profile = account => ({ id: account.id, name: account.name, expiresAt: account.expires_at })

export async function verifyGoogle(credential, clientId, nonce, jwks = keys) {
  const { payload } = await jwtVerify(credential, jwks, {
    algorithms: ['RS256'],
    audience: clientId,
    issuer: ['accounts.google.com', 'https://accounts.google.com'],
    requiredClaims: ['exp', 'sub', 'nonce'],
  })
  if (payload.nonce !== nonce || typeof payload.sub !== 'string' || !payload.sub || payload.sub.length > 255) {
    throw new Error('Invalid identity')
  }
  return payload.sub
}

export async function authRoute(req, env, path, verify = verifyGoogle) {
  if (!authRequired(env)) return privateJson({ error: 'disabled' }, 404)
  if (!env.DB || !env.GOOGLE_CLIENT_ID || !env.APP_ORIGIN || env.APP_ORIGIN !== new URL(req.url).origin) {
    return privateJson({ error: 'unavailable' }, 503)
  }
  const db = env.DB
  if (path === 'session' && req.method === 'GET') {
    const account = await accountSession(req, db)
    return privateJson({ account: account ? profile(account) : null })
  }
  if (req.method !== 'POST') return privateJson({ error: 'method' }, 405)
  if (!sameOriginJson(req, env)) return privateJson({ error: 'origin' }, 403)
  if (path === 'challenge') {
    const nonce = random()
    const now = Date.now()
    await db.batch([
      db.prepare('DELETE FROM login_challenges WHERE expires_at <= ?').bind(now),
      db.prepare('INSERT INTO login_challenges VALUES (?, ?)').bind(await digest(nonce), now + FIVE_MINUTES * 1000),
      db.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(now),
    ])
    return privateJson({ clientId: env.GOOGLE_CLIENT_ID, nonce }, 200, [cookie(CHALLENGE, nonce, FIVE_MINUTES)])
  }
  const raw = await req.text()
  if (raw.length > 8192) return privateJson({ error: 'too large' }, 413)
  const body = JSON.parse(raw || '{}')
  if (!body || typeof body !== 'object' || Array.isArray(body)) return privateJson({ error: 'invalid' }, 400)
  const account = await accountSession(req, db)
  if (path !== 'google' && (!account || body?.accountId !== account.id)) {
    return privateJson({ error: 'session' }, 401)
  }
  if (path === 'logout') {
    await db.prepare('DELETE FROM sessions WHERE digest = ?').bind(account.digest).run()
    return privateJson({ ok: true }, 200, [cookie(SESSION, '', 0), cookie(CHALLENGE, '', 0)])
  }
  if (path === 'name') {
    const name = cleanName(body.name)
    if (name.length < 2) return privateJson({ error: 'name' }, 400)
    const saved = await db.prepare(`
      UPDATE accounts SET name = ? WHERE id = ?
      AND EXISTS (SELECT 1 FROM sessions WHERE digest = ? AND expires_at > ?)
      RETURNING id, name
    `).bind(name, account.id, account.digest, Date.now()).first()
    return saved ? privateJson({ account: profile({ ...account, ...saved }) }) : privateJson({ error: 'session' }, 401)
  }
  if (path !== 'google' && path !== 'delete') return privateJson({ error: 'not found' }, 404)
  const nonce = readCookie(req, CHALLENGE)
  if (!nonce || typeof body?.credential !== 'string') return privateJson({ error: 'challenge' }, 403)
  let sub
  try {
    sub = await verify(body.credential, env.GOOGLE_CLIENT_ID, nonce)
  } catch (error) {
    const temporary = error?.code === 'ERR_JWKS_TIMEOUT' || error instanceof TypeError
    return privateJson({ error: temporary ? 'unavailable' : 'credential' }, temporary ? 503 : 401)
  }
  const consumed = await db.prepare('DELETE FROM login_challenges WHERE digest = ? AND expires_at > ? RETURNING digest')
    .bind(await digest(nonce), Date.now()).first()
  if (!consumed) return privateJson({ error: 'challenge' }, 403)
  if (path === 'delete') {
    if (sub !== account.google_sub) return privateJson({ error: 'account' }, 403)
    const deleted = await db.prepare(`
      DELETE FROM accounts WHERE id = ? AND EXISTS (
        SELECT 1 FROM sessions WHERE digest = ? AND expires_at > ?
      ) RETURNING id
    `).bind(account.id, account.digest, Date.now()).first()
    return deleted
      ? privateJson({ ok: true }, 200, [cookie(SESSION, '', 0), cookie(CHALLENGE, '', 0)])
      : privateJson({ error: 'session' }, 401)
  }

  const token = random()
  const expiresAt = Date.now() + THIRTY_DAYS * 1000
  const queries = [
    db.prepare('INSERT INTO accounts (id, google_sub) VALUES (?, ?) ON CONFLICT(google_sub) DO NOTHING')
      .bind(crypto.randomUUID(), sub),
    db.prepare('INSERT INTO sessions SELECT ?, id, ? FROM accounts WHERE google_sub = ?')
      .bind(await digest(token), expiresAt, sub),
    db.prepare('SELECT id, name FROM accounts WHERE google_sub = ?').bind(sub),
  ]
  if (account) queries.unshift(db.prepare('DELETE FROM sessions WHERE digest = ?').bind(account.digest))
  const results = await db.batch(queries)
  return privateJson({ account: profile({ ...results.at(-1).results[0], expires_at: expiresAt }) },
    200, [cookie(SESSION, token, THIRTY_DAYS), cookie(CHALLENGE, '', 0)])
}
