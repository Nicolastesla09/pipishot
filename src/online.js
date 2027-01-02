// A private room for two on two devices. The server's row is the match (worker/room.js): when a round
// starts and closes, and each one's inputs. This asks for it every other second, sends his own inputs as
// they grow, and works out from the two logs who won. Losing the connection loses nothing by itself: he
// plays on, and what he has done goes out with the next answer that gets through.
import { packLog, unpackLog } from './dare.js'
import { settleDare } from './challenge.js'
import { compareNights } from './nights.js'
import { TRIAL } from './trial.js'
import { API } from './world.js'

export const ROOM_KEY = 'pipishot-room-1'
const TIMEOUT = 8000
const EVERY = { lobby: 2000, play: 1600, hidden: 9000 }
export const cleanRoom = (text) => String(text || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 6)
export const validRoom = (id) => /^[a-z2-7]{6}$/.test(id)
export const roomLink = (home, id) => home + '?room=' + id
export function roomRef(loc) {
  const id = new URLSearchParams(loc.search).get('room')
  return id === null ? null : cleanRoom(id)
}

// How a closed round went for the two, from the logs alone, so that both sides say the same. Whoever did
// not finish has lost it; if neither did, nobody has won.
export function roundOf(state) {
  const night = ({ done, log }) => (done === 1 ? settleDare({ v: state.v, mode: state.mode, log }) : null)
  const mine = night(state.me),
    theirs = state.them ? night(state.them) : null
  const by = mine && theirs ? compareNights(mine, theirs) : mine ? 1 : theirs ? -1 : 0
  return { round: state.round, mode: state.mode, mine, theirs, by, void: !mine && !theirs }
}

export class Room {
  // `onChange(room)` after every answer, and when one does not come.
  constructor({ fetcher = (...a) => fetch(...a), storage, onChange = () => {}, clock = Date.now, wait = (...a) => setTimeout(...a), drop = (id) => clearTimeout(id) } = {}) {
    Object.assign(this, { fetcher, storage, onChange, clock, wait, drop })
    this.id = null
    this.seat = null
    this.state = null
    this.error = '' // why there is no room: 'gone', 'full', 'version', 'offline', 'busy'
    this.offline = false
    this.skew = 0 // the server's clock less ours
    this.results = [] // rounds settled here
    this.mine = null // { round, inputs, steps, done }: what there is to send
    this.failed = 0
    this.timer = 0
    this.hidden = false
    this.asking = null
  }
  get now() {
    return this.clock() + this.skew
  }
  async ask(path, body) {
    const res = await this.fetcher(API + '/api/room' + path, {
      method: 'POST', credentials: 'omit', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(TIMEOUT),
    })
    const got = await res.json()
    if (res.ok) return got
    // Only an answer about the room is an answer. Anything else is a bad line.
    if (['gone', 'full', 'version', 'seat', 'slow down'].includes(got?.error)) return { error: got.error === 'slow down' ? 'busy' : got.error === 'seat' ? 'gone' : got.error }
    throw new Error('server')
  }
  async enter(path, body) {
    this.error = ''
    let got
    try {
      got = await this.ask(path, { v: TRIAL.version, ...body })
    } catch {
      got = { error: 'offline' }
    }
    if (got.error) {
      this.error = got.error
      this.onChange(this)
      return false
    }
    this.id = got.room
    this.seat = got.seat
    this.keep()
    this.take(got)
    this.timer = this.wait(() => this.poll(), this.pause())
    return true
  }
  open(mode) {
    return this.enter('', { mode })
  }
  join(id) {
    if (validRoom(id)) return this.enter('/' + id, { do: 'join' })
    this.error = 'gone'
    this.onChange(this)
    return Promise.resolve(false)
  }
  // The seat is kept for this tab, so a reload finds the way back. Results are part of it.
  keep() {
    try {
      ;(this.storage || sessionStorage).setItem(ROOM_KEY, JSON.stringify({ id: this.id, seat: this.seat, results: this.results.map(({ round, by }) => ({ round, by })) }))
    } catch {}
  }
  static kept(storage) {
    try {
      const { id, seat, results } = JSON.parse((storage || sessionStorage).getItem(ROOM_KEY)) || {}
      if (validRoom(id) && /^[a-z2-7]{24}$/.test(seat)) return { id, seat, results: (Array.isArray(results) ? results : []).filter((r) => Number.isInteger(r?.round) && [-1, 0, 1].includes(r.by)) }
    } catch {}
    return null
  }
  async resume({ id, seat, results }) {
    Object.assign(this, { id, seat, results })
    await this.poll()
    // The round he was in the middle of went with the page: say so, and let the other one off waiting.
    const { state } = this
    if (state?.round && !state.over && !state.me.done && this.mine?.round !== state.round) {
      this.mine = { round: state.round, log: state.me.log, steps: state.me.upto, done: 2 }
      await this.poll()
    }
    return !!this.state
  }
  take(state) {
    const before = this.state
    if (before && (state.round < before.round || (state.round === before.round && state.now < before.now))) return
    this.skew = state.now - this.clock()
    this.state = state
    this.error = ''
    if (state.over && !this.results.some((r) => r.round === state.round)) {
      this.results.push(roundOf(state))
      this.keep()
    }
  }
  // Ask once, sending whatever has not been taken yet. Never two at a time.
  poll(extra) {
    if (!this.id) return Promise.resolve()
    if (this.asking) return extra ? this.asking.then(() => this.poll(extra)) : this.asking
    this.drop(this.timer)
    this.asking = this.once(extra).finally(() => {
      this.asking = null
      if (this.id) this.timer = this.wait(() => this.poll(), this.pause())
    })
    return this.asking
  }
  body() {
    const { mine, state } = this
    if (mine && state && mine.round === state.round && !state.me.done && !state.over) {
      const log = mine.log ?? packLog(mine.inputs)
      if (mine.done || mine.steps > state.me.upto) return { do: 'log', round: mine.round, log, upto: mine.steps, done: mine.done || 0 }
    }
    return { do: 'state' }
  }
  async once(extra) {
    const id = this.id
    try {
      const got = await this.ask('/' + id, { seat: this.seat, ...(extra || this.body()) })
      if (this.id !== id) return
      this.failed = 0
      this.offline = false
      if (got.error) {
        this.error = got.error
        this.forget()
      } else this.take(got)
    } catch {
      if (this.id !== id) return
      this.failed++
      this.offline = true
    }
    this.onChange(this)
  }
  pause() {
    if (this.hidden) return EVERY.hidden
    if (this.failed) return Math.min(8000, 1000 * 2 ** (this.failed - 1))
    return this.state?.round && !this.state.over ? EVERY.play : EVERY.lobby
  }
  ready() {
    return this.poll({ do: 'ready', round: (this.state?.round || 0) + 1 })
  }
  // Only the one who opened the room may choose the next challenge.
  pick(mode, ready = false) {
    return this.poll({ do: 'pick', mode, ...(ready && { ready: true }) })
  }
  // The turn he is playing. `game` is read each time something is sent.
  playing(round, game) {
    this.mine = { round, done: 0, get inputs() { return game.tape.inputs }, get steps() { return game.steps } }
  }
  finished() {
    if (this.mine) this.mine.done = 1
    return this.poll()
  }
  giveUp() {
    if (this.mine) this.mine.done ||= 2
    return this.poll()
  }
  async leave() {
    const { id, seat } = this
    this.forget()
    if (id) await this.ask('/' + id, { seat, do: 'leave' }).catch(() => {})
  }
  forget() {
    this.drop(this.timer)
    this.id = this.state = this.mine = null
    this.results = []
    try {
      ;(this.storage || sessionStorage).removeItem(ROOM_KEY)
    } catch {}
  }
  get wins() {
    return [1, -1].map((by) => this.results.filter((r) => r.by === by).length)
  }
}

// The other one's stream beside his own, as far as it has been heard of: it waits where the news ends.
export function hearRival(rival, them) {
  if (!rival || !them) return
  const inputs = unpackLog(them.log)
  // Added at the end only: what has been played stays as it was.
  if (inputs.length >= rival.tape.inputs.length) rival.tape.inputs = inputs
  rival.known = them.done ? Infinity : them.upto
}
export const rivalMay = (rival) => rival.known === undefined || rival.game.steps < rival.known
