// Private rooms: the real Worker on a real SQL database, two clients, and a line that can be cut.
import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import worker from '../worker/index.js'
import { AWAY_MS, LEAD_MS, openRoom, ROOM_MS, ROOMS_PER_HOUR, ROUND_MS, useRoom } from '../worker/room.js'
import { cleanRoom, hearRival, Room, ROOM_KEY, rivalMay, roomRef, roundOf } from '../src/online.js'
import { nightOf, rivalOf } from '../src/challenge.js'
import { packLog as packed } from '../src/dare.js'
import { randomStage, TRIAL, trialOf } from '../src/trial.js'
import { roomCard, roomResult } from '../src/roomcards.js'
import { validMode } from '../src/dare.js'
import { solve, steady } from './trial-bot.js'

// One clock for the server and both players, moved by hand.
function world() {
  const db = new DatabaseSync(':memory:')
  for (const file of ['schema.sql', 'migrations/0003_rooms.sql']) db.exec(readFileSync(new URL('../worker/' + file, import.meta.url), 'utf8'))
  const DB = { prepare(sql) {
    const stmt = db.prepare(sql)
    let args = []
    const query = { bind(...values) { args = values; return query }, first: () => stmt.get(...args), all: () => ({ results: stmt.all(...args) }), run: () => ({ meta: stmt.run(...args) }) }
    return query
  } }
  const w = { db, DB, now: 1_800_000_000_000, asked: 0 }
  w.request = (path, body, ip = '1.1.1.1') => new Request('https://x.test' + path, { method: 'POST', headers: { 'cf-connecting-ip': ip }, body: JSON.stringify(body) })
  w.person = (skew = 0) => {
    const store = new Map()
    const p = { cut: false, storage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) } }
    p.fresh = () => new Room({
      storage: p.storage, clock: () => w.now + skew, wait: () => 0, drop: () => {},
      fetcher: async (path, { body }) => {
        if (p.cut) throw new TypeError('network')
        w.asked++
        const id = path.split('/')[3]
        const req = w.request(path, JSON.parse(body))
        const [got, status] = await (id ? useRoom(id, req, DB, w.now) : openRoom(req, DB, w.now))
        return new Response(JSON.stringify(got), { status })
      },
    })
    p.room = p.fresh()
    return p
  }
  return w
}
async function meet(mode = 't-bell', skew = 0) {
  const w = world(),
    a = w.person(),
    b = w.person(skew)
  await a.room.open(mode)
  await b.room.join(a.room.id)
  await a.room.poll()
  return { w, a, b }
}
const both = async ({ a, b }, act) => {
  await act(a.room)
  await act(b.room)
  await a.room.poll()
}
const start = async (all) => {
  await both(all, (r) => r.ready())
  all.w.now += LEAD_MS
}
const good = solve('t-bell')
const won = good.game,
  lost = steady('t-bell', 5, 100)

test('open, join by code, ready, play, and both say the same of who won', async () => {
  const all = await meet('t-bell', 37_000)
  const { w, a, b } = all
  assert.match(a.room.id, /^[a-z2-7]{6}$/)
  assert.equal(a.room.state.them.away, false)
  await a.room.ready()
  await b.room.poll()
  assert.equal(b.room.state.round, 0, 'one alone does not start it')
  assert.equal(b.room.state.them.ready, 1)
  await b.room.ready()
  await a.room.poll()
  for (const { room } of [a, b]) {
    assert.equal(room.state.round, 1)
    assert.equal(room.state.startsAt - room.now, LEAD_MS, 'the start is told on the server clock, whatever the device says')
  }
  w.now += LEAD_MS
  a.room.playing(1, won)
  b.room.playing(1, lost)
  await a.room.finished()
  assert.equal(a.room.state.over, false)
  assert.equal(a.room.results.length, 0, 'nothing is settled while the other one plays')
  await b.room.finished()
  await a.room.poll()
  assert.deepEqual([a, b].map(({ room }) => room.results.map((r) => r.by)), [[1], [-1]])
  assert.deepEqual(a.room.results[0].mine, nightOf(won))
  assert.deepEqual(b.room.results[0].theirs, nightOf(won))
  assert.deepEqual([a.room.wins, b.room.wins], [[1, 0], [0, 1]])
  // Once more, with something else, picked by whoever opened the room.
  await b.room.pick('t-fan')
  assert.equal(b.room.state.next, 't-bell', 'the guest does not choose')
  await b.room.ready()
  await a.room.pick('t-fan')
  await a.room.ready()
  assert.equal(a.room.state.round, 1, 'he was ready for the old challenge, not for this one')
  await b.room.ready()
  await a.room.poll()
  assert.deepEqual([a.room.state.round, a.room.state.mode, a.room.state.me.log, a.room.state.them.done], [2, 't-fan', '', 0])
})

test('the line goes in the middle of a round and comes back: nothing is lost', async () => {
  const all = await meet()
  const { w, a, b } = all
  await start(all)
  // What he has played so far, step by step.
  const half = Math.round(won.steps / 2)
  const tape = { inputs: won.tape.inputs.filter(([step]) => step < half) }
  const live = { tape, steps: half }
  a.room.playing(1, live)
  b.room.playing(1, lost)
  await a.room.poll()
  await b.room.poll()
  assert.equal(b.room.state.them.upto, half)
  a.cut = true
  await a.room.poll()
  assert.equal(a.room.offline, true)
  assert.equal(a.room.state.round, 1, 'he still knows where he is')
  assert.ok(a.room.pause() >= 1000)
  w.now += AWAY_MS + 1000
  await b.room.finished()
  assert.equal(b.room.state.them.away, true, 'the other one is told')
  assert.equal(b.room.state.over, false)
  // He plays on and finishes in the dark.
  live.tape = won.tape
  live.steps = won.steps
  await a.room.finished()
  assert.equal(a.room.offline, true)
  a.cut = false
  await a.room.poll()
  await b.room.poll()
  assert.equal(a.room.offline, false)
  assert.deepEqual([a.room.results[0].by, b.room.results[0].by], [1, -1])
  assert.deepEqual(b.room.results[0].theirs, nightOf(won))
})

test('whoever does not come back before the round closes has lost it; if nobody does, nobody has won', async () => {
  const all = await meet()
  const { w, a, b } = all
  await start(all)
  a.room.playing(1, won)
  b.room.playing(1, lost)
  a.cut = true
  await a.room.finished()
  await b.room.finished()
  w.now += ROUND_MS + 5000
  await b.room.poll()
  assert.equal(b.room.state.over, true)
  assert.equal(b.room.results[0].by, 1)
  assert.equal(b.room.results[0].theirs, null)
  // Too late: what the server has stands, for him too.
  a.cut = false
  await a.room.poll()
  await a.room.poll()
  assert.equal(a.room.results[0].by, -1)
  assert.equal(a.room.results[0].mine, null)
  await start(all)
  w.now += ROUND_MS + 5000
  await both(all, (r) => r.poll())
  assert.equal(a.room.results[1].void, true)
  assert.deepEqual(a.room.wins, [0, 1])
})

test('a reload keeps the seat and the score, and gives up the round it broke off', async () => {
  const all = await meet()
  const { a, b, w } = all
  await start(all)
  a.room.playing(1, won)
  b.room.playing(1, lost)
  await a.room.finished()
  const again = b.fresh()
  const kept = Room.kept(b.storage)
  assert.equal(kept.id, a.room.id)
  assert.equal(await again.resume(kept), true)
  await a.room.poll()
  assert.equal(a.room.state.over, true, 'the other one does not have to wait for the clock')
  assert.equal(a.room.results[0].by, 1)
  assert.equal(again.results[0].by, -1)
  assert.deepEqual(Room.kept(b.storage).results, [{ round: 1, by: -1 }])
  assert.equal(Room.kept({ getItem: () => '{"id":"../x","seat":"1"}' }), null)
  assert.ok(w.asked > 5)
})

test('leaving, a third person, a wrong code, an old version and a room out of time', async () => {
  const all = await meet()
  const { w, a, b } = all
  const c = w.person()
  assert.equal(await c.room.join(a.room.id), false)
  assert.equal(c.room.error, 'full')
  assert.equal(await c.room.join('zzzzzz'), false)
  assert.equal(c.room.error, 'gone')
  assert.equal(await c.room.join('nope'), false)
  const d = w.person()
  await d.room.open('t-bell')
  w.db.prepare('UPDATE rooms SET version = ? WHERE id = ?').run(TRIAL.version + 1, d.room.id)
  await c.room.join(d.room.id)
  assert.equal(c.room.error, 'version')
  const id = a.room.id
  await b.room.leave()
  assert.equal(b.storage.getItem(ROOM_KEY), null)
  await a.room.poll()
  assert.equal(a.room.state.left, true)
  await a.room.ready()
  assert.equal(a.room.state.me.ready, 0, 'nobody to play with')
  assert.equal(await c.room.join(id), false)
  w.now += ROOM_MS + 1
  await a.room.poll()
  assert.equal(a.room.error, 'gone')
  assert.equal(a.room.id, null)
  await c.room.open('t-bell')
  assert.equal(w.db.prepare('SELECT COUNT(*) AS n FROM rooms').get().n, 1, 'old rooms are swept away')
  c.cut = true
  assert.equal(await w.person().room.open('3am'), false, '3 AM has rules of its own')
  assert.equal(await c.room.join(c.room.id), false)
  assert.equal(c.room.error, 'offline')
})

test('the server takes inputs that only grow, from the one whose seat it is, for the round that is on', async () => {
  const all = await meet()
  const { w, a } = all
  await start(all)
  const { id, seat } = a.room
  const say = async (body) => useRoom(id, w.request('/api/room/' + id, { seat, ...body }), w.DB, w.now)
  const log = (text, upto, done = 0, round = 1) => say({ do: 'log', log: text, upto, done, round })
  const row = () => w.db.prepare('SELECT log_a, log_b, upto_a, done_a FROM rooms WHERE id = ?').get(id)
  await log('10a45,60;5t1', 40)
  await log('10a45,61;5t1', 50)
  assert.equal(row().log_a, '10a45,60;5t1', 'what was played is not played differently later')
  await log('10a45,60;5t1;20t0', 30)
  assert.equal(row().upto_a, 40, 'nor does time run backwards')
  await log('10a45,60;5t1;20t0', 90, 0, 2)
  assert.equal(row().upto_a, 40, 'nor in another round')
  assert.equal((await log('1;DROP TABLE rooms', 95))[1], 400)
  assert.equal((await log('10a45,60;5t1;' + '1t0;'.repeat(9000) + '1t1', 95))[1] >= 400, true)
  await log('10a45,60;5t1;20t0', 95, 1)
  await log('10a45,60;5t1;20t0;9t1', 99, 1)
  assert.deepEqual({ ...row() }, { log_a: '10a45,60;5t1;20t0', log_b: '', upto_a: 95, done_a: 1 }, 'done is done')
  for (const bad of ['', 'a'.repeat(24), undefined, 7]) assert.equal((await say({ do: 'state', seat: bad }))[1], 403)
  assert.equal((await say({ do: 'ready', round: 3 }))[0].me.ready, 1, 'not while a round is on')
  assert.equal((await say({ do: 'dance' }))[1], 400)
  const kept = w.db.prepare('SELECT * FROM rooms').get()
  assert.ok(!JSON.stringify(kept).includes(seat) && !JSON.stringify(kept).includes('1.1.1.1'), 'neither key nor address is stored')
})

test('a flood is slowed down, and the routes answer in both builds', async () => {
  const w = world()
  const env = { DB: w.DB }
  const post = (path, body, more = {}) => worker.fetch(w.request(path, body), { ...env, ...more })
  for (let i = 0; i < ROOMS_PER_HOUR; i++) assert.equal((await post('/api/room', { v: 1, mode: 't-bell' })).status, 200)
  const last = await post('/api/room', { v: 1, mode: 't-bell' })
  assert.equal(last.status, 429)
  assert.equal(last.headers.get('cache-control'), 'no-store')
  assert.equal((await worker.fetch(new Request('https://x.test/api/room/aaaaaa'), env)).status, 404)
  assert.equal((await post('/api/room/../rank', {})).status, 404)
  assert.equal((await worker.fetch(w.request('/api/room', { v: 1, mode: 't-bell' }), {})).status, 503)
  // With sign-in on, only the game's own page may ask.
  assert.equal((await post('/api/room', { v: 1, mode: 't-bell' }, { AUTH_REQUIRED: 'true', APP_ORIGIN: 'https://x.test' })).status, 403)
})

test('the other one is shown as far as he has been heard of, and exactly as he played', () => {
  const rival = rivalOf({ mode: 't-bell', log: '' }, 'en')
  const inputs = won.tape.inputs
  let steps = 0
  const them = (upto, done = 0) => ({ upto, done, log: '' + rivalLog(inputs, upto) })
  const rivalLog = (list, upto) => packed(list.filter(([step]) => step < upto))
  hearRival(rival, { upto: 0, done: 0, log: '' })
  assert.equal(rivalMay(rival), false)
  for (const upto of [100, 240, 700, won.steps]) {
    hearRival(rival, them(upto, upto === won.steps ? 1 : 0))
    for (; steps < 9000 && rivalMay(rival) && !rival.game.ended; steps++) rival.step()
    if (upto < won.steps) assert.equal(rival.game.steps, Math.min(upto, won.steps))
  }
  assert.deepEqual(nightOf(rival.game), nightOf(won))
})

test('rounds are judged from the logs, and codes are read as people type them', () => {
  const state = { round: 1, v: TRIAL.version, mode: 't-bell', me: { done: 2, log: '' }, them: { done: 0, log: '5t1' } }
  assert.equal(roundOf(state).void, true)
  assert.equal(cleanRoom(' AB-c2 3d '), 'abc23d')
  assert.equal(roomRef({ search: '?room=ABC234' }), 'abc234')
  assert.equal(roomRef({ search: '' }), null)
})

test('randomStage produces valid playable codes, respects exclude, and covers specials and campaign stages', () => {
  const seen = new Set()
  let hasSpecial = false
  let hasCampaign = false
  for (let i = 0; i < 60; i++) {
    const code = randomStage(['t-bell', 't-fan'])
    assert.ok(validMode(code), 'validMode: ' + code)
    assert.ok(code !== '3am' && !code.startsWith('t-free'), 'playable in room: ' + code)
    assert.ok(code !== 't-bell' && code !== 't-fan', 'excluded: ' + code)
    assert.ok(trialOf(code), 'trialOf: ' + code)
    if (code.startsWith('t-')) hasSpecial = true
    if (code.startsWith('s-')) hasCampaign = true
    seen.add(code)
  }
  assert.ok(hasSpecial, 'should include special stages')
  assert.ok(hasCampaign, 'should include campaign stages')
  assert.ok(seen.size > 10, 'should vary across draws')
})

test('host can pick next stage with ready:true, switch back to replay, and guest cannot pick', async () => {
  const all = await meet('t-bell')
  const { w, a, b } = all
  await start(all)
  a.room.playing(1, won)
  b.room.playing(1, lost)
  await a.room.finished()
  await b.room.finished()
  await a.room.poll()
  assert.equal(a.room.state.over, true)
  // Guest pre-readies for rematch on the old stage.
  await b.room.ready()
  await a.room.poll()
  assert.equal(a.room.state.them.ready, 2)
  // Guest still cannot pick with ready:true.
  await b.room.pick('t-fan', true)
  assert.equal(b.room.state.next, 't-bell')
  // Host rolls a new stage with ready:true -> host is ready, guest's prior ready is reset.
  await a.room.pick('t-fan', true)
  await b.room.poll()
  assert.equal(a.room.state.round, 1)
  assert.equal(a.room.state.next, 't-fan')
  assert.equal(a.room.state.me.ready, 2)
  assert.equal(a.room.state.them.ready, 1)
  assert.equal(b.room.state.me.ready, 1)
  // Guest confirms the new stage -> round 2 starts on t-fan.
  await b.room.ready()
  await a.room.poll()
  assert.equal(a.room.state.round, 2)
  assert.equal(a.room.state.mode, 't-fan')
  // Finish round 2, pick t-slip with ready:true, then switch back to replay t-fan with ready:true.
  w.now += LEAD_MS
  a.room.playing(2, won)
  b.room.playing(2, lost)
  await a.room.finished()
  await b.room.finished()
  await a.room.poll()
  await a.room.pick('t-slip', true)
  assert.equal(a.room.state.next, 't-slip')
  assert.equal(a.room.state.me.ready, 3)
  await a.room.pick('t-fan', true)
  assert.equal(a.room.state.next, 't-fan')
  assert.equal(a.room.state.me.ready, 3)
  // If guest is ready for replay t-fan and host picks same stage with ready:true, round 3 starts immediately.
  await a.room.pick('t-fan', false)
  await b.room.poll()
  await b.room.ready()
  await a.room.pick('t-fan', true)
  assert.equal(a.room.state.round, 3)
  assert.equal(a.room.state.mode, 't-fan')
})

test('roomCard and roomResult show replay and random choices for host and appropriate buttons for guest', () => {
  const baseState = {
    room: 'abc234', v: TRIAL.version, now: 1000, you: 'a', round: 1, mode: 't-bell', next: 't-bell',
    startsAt: 0, deadline: 80000, over: true, left: false,
    me: { ready: 1, done: 1, upto: 10, log: '' },
    them: { ready: 1, done: 1, upto: 10, log: '', away: false },
  }
  const makeRoom = (state) => ({ state, results: [{ round: 1, mode: 't-bell', mine: null, theirs: null, by: 0, void: true }], wins: [0, 0], offline: false, now: 1000 })
  // Host lobby shows random shortcut.
  const lobbyHost = roomCard(makeRoom({ ...baseState, round: 0, over: false }), 'en', { day: '2027-01-02' })
  assert.match(lobbyHost, /data-action="room-random"/)
  // Guest lobby does not.
  const lobbyGuest = roomCard(makeRoom({ ...baseState, you: 'b', round: 0, over: false }), 'en', { day: '2027-01-02' })
  assert.doesNotMatch(lobbyGuest, /data-action="room-random"/)
  // Host result right after round shows Replay stage (room-ready) + Random stage (room-random).
  const resHost = roomResult(makeRoom(baseState), { ended: false }, 'en', { day: '2027-01-02' })
  assert.match(resHost, /data-action="room-ready"[^>]*>[\s\S]*Replay stage/)
  assert.match(resHost, /data-action="room-random"[^>]*>[\s\S]*Random stage/)
  // Host result after choosing random and readying shows roomNext, room-random (re-roll) and room-same.
  const resHostPicked = roomResult(makeRoom({ ...baseState, next: 't-fan', me: { ...baseState.me, ready: 2 } }), { ended: false }, 'en', { day: '2027-01-02' })
  assert.match(resHostPicked, /room-next-stage/)
  assert.match(resHostPicked, /data-action="room-random"/)
  assert.match(resHostPicked, /data-action="room-same"/)
  // Guest result after host chose random shows Play next and no room-random.
  const resGuestPicked = roomResult(makeRoom({ ...baseState, you: 'b', next: 't-fan', them: { ...baseState.them, ready: 2 } }), { ended: false }, 'en', { day: '2027-01-02' })
  assert.match(resGuestPicked, /data-action="room-ready"[^>]*>[\s\S]*Play next/)
  assert.doesNotMatch(resGuestPicked, /data-action="room-random"/)
})
