import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { generateKeyPair, SignJWT } from 'jose'
import { verifyGoogle, authRoute } from '../worker/auth.js'
import worker from '../worker/index.js'

test('Google identity verifier requires the configured signature, audience, issuer, expiry and nonce', async () => {
  const { privateKey, publicKey } = await generateKeyPair('RS256')
  const other = await generateKeyPair('RS256')
  const token = (changes = {}, key = privateKey) => new SignJWT({
    sub: 'fixture-google-sub', nonce: 'challenge', aud: 'fixture-client',
    iss: 'https://accounts.google.com', exp: Math.floor(Date.now() / 1000) + 60, ...changes,
  }).setProtectedHeader({ alg: 'RS256' }).sign(key)
  const verify = credential => verifyGoogle(credential, 'fixture-client', 'challenge', publicKey)
  assert.equal(await verify(await token()), 'fixture-google-sub')
  for (const claims of [{ sub: undefined }, { aud: 'other' }, { iss: 'https://example.test' },
    { exp: 1 }, { exp: undefined }, { nonce: 'other' }, { nonce: undefined }]) {
    await assert.rejects(verify(await token(claims)))
  }
  await assert.rejects(verify(await token({}, other.privateKey)))
})

test('account lifecycle keeps legacy scores separate and requires a matching session for private rank and writes', async () => {
  const db = new DatabaseSync(':memory:')
  for (const path of ['schema.sql', 'migrations/0001_accounts.sql']) {
    db.exec(readFileSync(new URL('../worker/' + path, import.meta.url), 'utf8'))
  }
  db.exec("INSERT INTO players VALUES ('11111111111111111111111111111111', 'Legacy', 250, 2, 0)")
  const DB = {
    prepare(sql) {
      const stmt = db.prepare(sql)
      let args = []
      const query = {
        bind(...values) { args = values; return query },
        first() { return stmt.get(...args) },
        all() { return { results: stmt.all(...args) } },
        run() { return { meta: stmt.run(...args) } },
        exec() { return stmt.columns().length ? query.all() : query.run() },
      }
      return query
    },
    batch(queries) {
      db.exec('BEGIN')
      try {
        const results = queries.map(query => query.exec())
        db.exec('COMMIT')
        return results
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
    },
  }
  const env = { DB, AUTH_REQUIRED: 'true', APP_ORIGIN: 'https://local.test', GOOGLE_CLIENT_ID: 'fixture' }
  const cookies = new Map()
  const call = async (path, body, headers = {}) => {
    const request = new Request(env.APP_ORIGIN + '/api/' + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        cookie: Array.from(cookies.values()).join('; '),
        ...(body === undefined ? {} : { 'content-type': 'application/json', origin: env.APP_ORIGIN }),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    // Inject a synthetic identity only at the provider boundary. Verification is tested above.
    const response = path.startsWith('auth/')
      ? await authRoute(request, env, path.slice(5), async credential => credential)
      : await worker.fetch(request, env)
    for (const header of response.headers.getSetCookie()) {
      assert.match(header, /Secure; HttpOnly; SameSite=Lax/)
      const pair = header.split(';')[0]
      cookies.set(pair.split('=')[0], pair)
    }
    return { status: response.status, ...(await response.json()) }
  }
  assert.equal((await call('auth/challenge', {}, { origin: 'https://other.test' })).status, 403)
  assert.equal((await call('auth/session')).account, null)
  await call('auth/challenge', {})
  const issued = cookies.get('__Host-pipi-challenge')
  const first = await call('auth/google', { credential: 'fixture-a' })
  assert.equal(first.account.name, '')
  const a = first.account.id
  const aHeaders = { 'x-pipi-account': a }
  cookies.set('__Host-pipi-challenge', issued)
  assert.equal((await call('auth/google', { credential: 'fixture-a' })).status, 403)
  assert.equal((await call('score', { score: 500, streak: 1 }, aHeaders)).status, 401)
  await call('auth/name', { accountId: a, name: 'Arcade' })
  const rank = await call('rank?candidate=500', undefined, aHeaders)
  assert.equal(rank.projectedRank, 1)
  assert.equal(rank.myScore, 0)
  assert.equal((await call('score', { score: 500, streak: 1 }, { ...aHeaders, origin: 'https://other.test' })).status, 403)
  const score = await call('score', { score: 500, streak: 1, name: 'Wrong', pid: '11111111111111111111111111111111' }, aHeaders)
  assert.deepEqual(score.top.map(row => row.name), ['Arcade', 'Legacy'])
  assert.equal(score.myScore, 500)
  assert.ok(score.top.every(row => !('pid' in row)))
  assert.equal((await call('auth/name', { accountId: a, name: 'Changed' })).status, 200)
  assert.equal((await call('rank', undefined, aHeaders)).myName, 'Changed')
  const previousSession = cookies.get('__Host-pipi-session')
  assert.equal((await call('auth/logout', { accountId: a })).status, 200)
  cookies.set('__Host-pipi-session', previousSession)
  assert.equal((await call('auth/session')).account, null)
  await call('auth/challenge', {})
  const second = await call('auth/google', { credential: 'fixture-b' })
  assert.notEqual(second.account.id, a)
  assert.equal((await call('rank', undefined, aHeaders)).status, 401)
  assert.equal((await call('auth/name', { accountId: a, name: 'Wrong' })).status, 401)
  await call('auth/challenge', {})
  const returned = await call('auth/google', { credential: 'fixture-a' })
  assert.equal(returned.account.id, a)
  assert.equal(returned.account.name, 'Changed')
  db.exec('UPDATE sessions SET expires_at = 0')
  assert.equal((await call('rank', undefined, aHeaders)).status, 401)
  await call('auth/challenge', {})
  await call('auth/google', { credential: 'fixture-a' })
  await call('auth/challenge', {})
  assert.equal((await call('auth/delete', { accountId: a, credential: 'fixture-b' })).status, 403)
  await call('auth/challenge', {})
  assert.equal((await call('auth/delete', { accountId: a, credential: 'fixture-a' })).status, 200)
  assert.deepEqual((await call('rank')).top.map(row => row.name), ['Legacy'])
  for (const table of ['accounts', 'sessions', 'account_scores']) {
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM ' + table + ' WHERE ' +
      (table === 'accounts' ? 'id' : 'account_id') + ' = ?').get(a).n, 0)
  }
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM accounts').get().n, 1)
  db.close()
})
