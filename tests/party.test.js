import test from 'node:test'
import assert from 'node:assert/strict'
import { localDB } from '../worker/local.js'
import { partyRequest } from '../worker/party.js'
import { newPid } from '../src/world.js'
import { playMeta } from '../src/playmeta.js'
import { stageImage } from '../src/challenge-scenes.js'
import { trialOf } from '../src/trial.js'
import { settleDare } from '../src/challenge.js'

function fixture() {
  const { DB } = localDB(['migrations/0004_parties.sql'])
  return (id, secret, action, extra, now = 0) => partyRequest(new Request('https://test/api/party', {
    method: 'POST', body: JSON.stringify({ secret, action, name: '<Alex>', ...extra }),
  }), DB, id, now)
}

test('16 seats including host, rejoin, private seat keys, exact preview, expiry', async () => {
  const send = fixture(), host = newPid()
  const [p] = await send('', host, 'create')
  assert.equal(p.board[0].name, 'Alex')
  assert.ok(!JSON.stringify(p).includes(host))
  const link = '?party=' + p.id + '&play=' + p.mode
  const meta = playMeta(new URLSearchParams(link), 'https://test')
  assert.equal(meta.url, 'https://test/' + link)
  assert.equal(meta.image, 'https://test' + stageImage(trialOf(p.mode).level))
  const results = await Promise.all(Array.from({ length: 17 }, () => send(p.id, newPid(), 'join')))
  assert.equal(results.filter(([, status]) => status === 200).length, 15)
  const [back] = await send(p.id, host, 'join')
  assert.equal(back.board.length, 16)
  assert.equal(back.board.filter(x => x.me).length, 1)
  assert.equal((await send(p.id, host, 'view', {}, 86400000))[1], 404)
})

test('server checks inputs, charges a start once, ranks tied replays, keeps best, rejects a fourth turn', async () => {
  const send = fixture(), a = newPid(), b = newPid()
  const [{ id, mode, v }] = await send('', a, 'create')
  const turn = newPid()
  const log = '0a48,68;0t1'
  const score = settleDare({ mode, v, log }).score
  assert.equal((await send(id, b, 'start', { turn }))[1], 400)
  await send(id, b, 'join')
  for (const seat of [a,b]) {
    await send(id, seat, 'start', { turn })
    await send(id, seat, 'start', { turn })
    assert.equal((await send(id, seat, 'finish', { turn, log:'0a180,999;0t1' }))[1], 400)
    const [p] = await send(id, seat, 'finish', { turn, log, score:99999 })
    const me = p.board.find(row => row.me)
    assert.equal(me.used, 1)
    assert.equal(me.best, score)
    await send(id, seat, 'finish', { turn, log:'0a180,10;0t1' })
  }
  const [p] = await send(id, a, 'view')
  assert.deepEqual(p.board.map(row => [row.rank,row.best]), [[1,score],[1,score]])
  const other = newPid()
  await send(id, a, 'start', { turn:other })
  const [after] = await send(id, a, 'finish', { turn:other, log:'' })
  assert.ok(after.board.find(row => row.me).best >= score)
  const results = await Promise.all([1,2,3].map(() => send(id, a, 'start', { turn:newPid() })))
  assert.equal(results.filter(([,status]) => status === 200).length, 1)
})

test('Party repairs only missing Party tables, even on direct invitations, and preserves existing seats', async () => {
  const { db, DB } = localDB([])
  const ready = new Request('https://test/api/party')
  const secret = newPid()
  const create = () => new Request(ready.url, { method:'POST', body:JSON.stringify({ secret, action:'create', name:'Alex' }) })
  const [p, status] = await partyRequest(create(), DB)
  assert.equal(status, 200)
  db.exec('DROP TABLE party_turns')
  assert.deepEqual(await partyRequest(ready, DB), [{ ready:true }, 200])
  assert.equal(db.prepare('SELECT count(*) AS n FROM party_members WHERE party=?').get(p.id).n, 1)
  assert.deepEqual(await partyRequest(ready, DB), [{ ready:true }, 200])
  const { db: reference } = localDB(['migrations/0004_parties.sql'])
  const schema = d => d.prepare("SELECT name, sql FROM sqlite_schema WHERE sql IS NOT NULL ORDER BY name").all()
  assert.deepEqual(schema(db), schema(reference))
  const unavailable = { prepare() { throw Error('D1 offline') }, batch() { assert.fail('unexpected migration') } }
  await assert.rejects(partyRequest(ready, unavailable), /D1 offline/)
})
