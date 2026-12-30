import { sourceOf } from './challenge.js'
import { newPid, validPid, cleanName } from '../src/world.js'
import { TRIAL } from '../src/trial.js'
import { stageCode, MOTION_ORDER } from '../src/stage-codes.js'
import { DARE_MAX, validLog, unpackLog } from '../src/dare.js'
import { settleDare } from '../src/challenge.js'

const bad = [{ error: 'invalid' }, 400]
const gone = [{ error: 'gone' }, 404]
const cap = DARE_MAX + 512

// The invitation identifies a party, never a player. Only the browser knows the seat secret.
async function seatOf(secret) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('party|' + secret))
  return [...new Uint8Array(bytes)].map(n => n.toString(16).padStart(2, '0')).join('')
}

// Pages can be deployed before migration 0004 reaches its D1 binding. Only repair
// absent Party tables. Never interpret permission, quota or schema errors as success.
// The schema is compared with the standalone migration in party.test.js.
const partySchema = `CREATE TABLE IF NOT EXISTS parties (
  id TEXT PRIMARY KEY, mode TEXT NOT NULL, version INTEGER NOT NULL,
  source TEXT NOT NULL, created INTEGER NOT NULL, expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS parties_expiry ON parties(expires);
CREATE INDEX IF NOT EXISTS parties_rate ON parties(source, created);
CREATE TABLE IF NOT EXISTS party_members (
  party TEXT REFERENCES parties(id) ON DELETE CASCADE, seat TEXT NOT NULL,
  name TEXT NOT NULL, joined INTEGER NOT NULL, PRIMARY KEY(party,seat)
);
CREATE TABLE IF NOT EXISTS party_turns (
  party TEXT NOT NULL, seat TEXT NOT NULL, turn TEXT NOT NULL, score INTEGER,
  PRIMARY KEY(party,seat,turn),
  FOREIGN KEY(party,seat) REFERENCES party_members(party,seat) ON DELETE CASCADE
);`.split(';').map(sql => sql.trim()).filter(Boolean)

async function ensureParty(db) {
  const probe = () => db.prepare('SELECT p.id, m.name, t.score FROM parties p JOIN party_members m ON m.party=p.id JOIN party_turns t ON t.party=p.id AND t.seat=m.seat LIMIT 0').first()
  try {
    await probe()
  } catch (error) {
    if (!/no such table: (?:main\.)?(?:parties|party_members|party_turns)\b/i.test(error.message)) throw error
    await db.batch(partySchema.map(sql => db.prepare(sql)))
    await probe()
  }
}

export async function partyRequest(req, db, id, now = Date.now()) {
  if (req.method === 'GET' && !id) {
    await ensureParty(db)
    return [{ ready: true }, 200]
  }
  if (req.method !== 'POST' || Number(req.headers.get('content-length')) > cap) return bad
  const raw = await req.text()
  if (raw.length > cap) return bad
  const b = JSON.parse(raw)
  if (!validPid(b?.secret)) return bad
  const seat = await seatOf(b.secret)
  const name = cleanName(b.name)
  if (!id) {
    if (b.action !== 'create' || name.length < 2) return bad
    await ensureParty(db)
    id = newPid()
    const [seed, index] = crypto.getRandomValues(new Uint32Array(2))
    const mode = stageCode({ seed: seed >>> 1, index: index % 6, orderVersion: MOTION_ORDER })
    await db.prepare('DELETE FROM parties WHERE expires <= ?').bind(now).run()
    const added = await db.prepare(`INSERT INTO parties
      SELECT ?1,?2,?3,?4,?5,?6 WHERE
      (SELECT count(*) FROM parties WHERE source=?4 AND created>?7)<20`)
      .bind(id, mode, TRIAL.version, await sourceOf(req, now), now, now + 86400000, now - 3600000).run()
    if (!added.meta.changes) return [{ error: 'busy' }, 429]
  } else if (!validPid(id) || b.action === 'create') return bad
  const p = await db.prepare('SELECT * FROM parties WHERE id=? AND expires>?').bind(id, now).first()
  if (!p) return gone
  const member = () => db.prepare('SELECT name FROM party_members WHERE party=? AND seat=?').bind(id, seat).first()
  if (b.action === 'create' || b.action === 'join') {
    if (name.length < 2) return bad
    // Capacity and turn limits are checked inside the insert, including simultaneous requests.
    await db.prepare(`INSERT OR IGNORE INTO party_members
      SELECT ?1,?2,?3,?4 WHERE (SELECT count(*) FROM party_members WHERE party=?1)<16`)
      .bind(id, seat, name, now).run()
    if (!await member()) return [{ error: 'full' }, 409]
  } else if (b.action === 'start' || b.action === 'finish') {
    if (!validPid(b.turn) || !await member()) return bad
    const keys = [id, seat, b.turn]
    if (b.action === 'start') {
      await db.prepare(`INSERT OR IGNORE INTO party_turns(party,seat,turn)
        SELECT ?1,?2,?3 WHERE (SELECT count(*) FROM party_turns WHERE party=?1 AND seat=?2)<3`).bind(...keys).run()
    }
    const turn = await db.prepare('SELECT score FROM party_turns WHERE party=? AND seat=? AND turn=?').bind(...keys).first()
    if (!turn) return [{ error: 'limit' }, 409]
    if (b.action === 'finish' && turn.score === null) {
      // Unlike a ghost invitation, a timed-out attempt with no trigger input counts too.
      if (!validLog(b.log) || unpackLog(b.log).some(([, op, a, power]) =>
        op === 'a' && (a < -180 || a > 180 || power < 10 || power > 100))) return bad
      const result = settleDare({ mode: p.mode, v: p.version, log: b.log })
      if (!Number.isSafeInteger(result?.score)) return bad
      await db.prepare('UPDATE party_turns SET score=? WHERE party=? AND seat=? AND turn=? AND score IS NULL')
        .bind(result.score, ...keys).run()
    }
  } else if (b.action !== 'view') return bad

  const { results } = await db.prepare(`SELECT m.name,m.seat,COUNT(t.turn) AS used,MAX(t.score) AS best
    FROM party_members m LEFT JOIN party_turns t USING(party,seat)
    WHERE m.party=? GROUP BY m.seat ORDER BY best DESC,m.joined,m.seat`).bind(id).all()
  let rank = 0
  const board = results.map(({ name, seat: key, best, used }, i) => {
    if (!i || best !== results[i - 1].best) rank = i + 1
    return { name, me: seat === key, best, used, rank: best === null ? null : rank }
  })
  return [{ id, mode: p.mode, v: p.version, expires: p.expires, board }, 200]
}
