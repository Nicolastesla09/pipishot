// The boss, a short, stocky, bald adult in a suit who walks in through the door, takes the urinal
// behind the stickman's back and keeps turning round to ask about work, his hands never leaving his
// pockets. His views are rendered by tools/restroom.py; one suit per boss variant.
import { ORIGIN, REAL_M, clamp, originOf } from './physics.js'
import { urinalOf, scene } from './urinal.js'
import { bossTurn, personOf, castOf, visitSchedule, IDEAD, IT_MAN, BLOCK_ME, VISIT_WALK, IT_SILENCE, RELATIVES,
  bossSchedule, supportive, WARNING_TIME, SLEEPER, KIND, ELDER, IDEAS } from './boss.js'
import { sheet, ready, place, bossPicture, headPicture, shrink, footOf } from './restroomart.js'
import { roomTone } from './bossroom.js'
import {
  PEOPLE, personSize, drawPerson, walkFrame, turnFrame, urinalFrame, mouthFrame, blinking, PASSING, TURN_TIME,
} from './people.js'
import { personSheet } from './scenes.js'
import { SNAKE } from './office.js'

const SUITS = 3
const ease = (k) => k * k * (3 - 2 * k)
const DOOR_DEPTH = 0.85 // metres behind the stickman's line
const BULB_FALL = 2.2 // seconds after he stops
const WAKE = 0.5 // the sleep leader's eyes stay wide this long into a look
const IDEA = 1.2 // and the ideas man's finger up this long into his line

// Where his feet are now, how large he looks there, and how far round he and his head are.
function stance(m, g) {
  const level = g.level
  const room = scene(level, ORIGIN.x, REAL_M)
  const state = g.bossState
  const e = state.entrance
  const metre = m.u / REAL_M
  const front = urinalOf(level.urinal).under.at(-1)[0]
  const stand = m.X(room.bossDrain) + (-front / REAL_M) * m.sx * (level.scale || 1) + 0.19 * metre
  const walk = ease(clamp((e - 0.15) / 0.85, 0, 1))
  const x = m.X(room.door) + (stand - m.X(room.door)) * walk
  const depth = DOOR_DEPTH * (1 - clamp(walk * 1.8, 0, 1))
  const t = g.time
  const turn = e < 1 ? 0 : bossTurn(level.boss, t)
  const look = e < 1 ? 0 : bossTurn(level.boss, t + 0.13) // the head leads
  return { x, y: m.ground - footOf(depth) * metre, k: metre * shrink(depth), depth, walk, e, turn, look, state, room }
}
// Where he stands (feet) and how large he looks there.
export const figureSpot = (m, g) => {
  if (g.level.boss.group) {
    const all = groupAt(m, g)
    return all[(g.ask?.by || 0) % all.length] // whoever has the word
  }
  return (g.level.boss.kind === 'visit' ? visitorAt : stance)(m, g)
}
// Where the top of his head is and where his nose ends: tags, bubbles and the light bulb go by these.
export function figureBox(m, g) {
  const s = figureSpot(m, g)
  const size = sizeOf(s.person ?? personOf(g.level.boss))
  const box = { x: s.x, top: s.y - size.top * s.k, nose: s.x + size.nose * s.k }
  if (!g.level.boss.group) return box
  // A group: the words hang over the speaker, the tag over them all, the nose is the foremost.
  const all = groupAt(m, g)
  return {
    ...box,
    nose: all[0].x + sizeOf(all[0].person).nose * all[0].k,
    mid: all.reduce((sum, p) => sum + p.x, 0) / all.length,
    crown: Math.min(...all.map((p) => p.y - sizeOf(p.person).top * p.k)),
  }
}
// His height and reach in metres: of his own picture once it is here, else of the old sprites.
const OLD_SIZE = { top: 1.37, nose: 0.2 }
function sizeOf(person) {
  const own = personSheet(person)
  return own ? personSize(own.atlas, own.img) : OLD_SIZE
}
const breath = (g, person) => (g.motion ? 1 + Math.sin(g.time * 2.4 + person) * 0.004 : 1)

// ---- Visit stages: door -> arm's length behind the stickman, facing him -> back out ------------------
const oldSheet = (person) => sheet('boss' + (person % SUITS))

// How far behind the stickman he stops, in world units: far enough that the stickman's head, headband
// and biggest ear leave a quarter of a unit of wall clear in front of his nose.
const BACK = 1.85
// The gravestone's place on the floor: the open ground between him and the stickman.
const GRAVE = 1
// Where the visitor is. He walks over, waits while he is greeted, asks, and walks back.
function visitorAt(m, g) {
  const metre = m.u / REAL_M
  const door = m.X(scene(g.level, ORIGIN.x, REAL_M).door)
  const stand = m.X(originOf(g.level, g.time).x) - BACK * m.u
  const state = g.bossState,
    v = state.visit
  let walk = 0,
    moving = false
  if (state.phase === 'in') {
    walk = clamp((g.time - v.door) / VISIT_WALK, 0, 1)
    moving = walk < 1
  } else if (state.phase === 'stay') walk = 1
  else if (state.phase === 'out') {
    walk = 1 - clamp((g.time - v.turn) / VISIT_WALK, 0, 1)
    moving = true
  }
  const depth = DOOR_DEPTH * (1 - clamp(walk * 1.8, 0, 1))
  return { x: door + (stand - door) * ease(walk), y: m.ground - footOf(depth) * metre, k: metre * shrink(depth), depth, door, stand, walk, moving, state, v }
}

const floorShadow = (b, s) =>
  b.oval(s.x, s.y, 0.3 * s.k, 0.05 * s.k, b.radial(s.x, s.y, 0, s.x, s.y, 0.3 * s.k, 'rgba(6,8,12,0.7)', 'rgba(6,8,12,0)'))

// One person of the old bald sheets, standing or mid stride: until his own picture is here.
// `mirror` turns him to walk the other way.
function oldFigure(b, m, g, person, s, { walking, stride, turn, look, talking, mirror, alpha = 1, nod = 0 }) {
  const body = oldSheet(person),
    heads = sheet('heads')
  if (!ready(body, heads)) return
  const { c } = b
  const step = walking && g.motion ? Math.sin(stride * Math.PI * 6) : 0
  const kx = mirror ? -s.k : s.k
  c.save()
  c.globalAlpha *= alpha
  floorShadow(b, s)
  const y = s.y - Math.abs(step) * 0.02 * s.k
  place(c, heads, headPicture(look, talking), s.x, y + nod * s.k, kx, s.k)
  place(c, body, bossPicture(turn, walking ? step : null), s.x, y, kx, s.k)
  c.restore()
}
// ---- Company: the dev team in a row, or the two flatterers ------------------------------------------
const ROW = 0.5 // world units between two developers
function groupAt(m, g) {
  const boss = g.level.boss,
    devs = boss.group === 'devs'
  const metre = m.u / REAL_M
  const room = scene(g.level, ORIGIN.x, REAL_M)
  const door = m.X(room.door)
  const lead = m.X(originOf(g.level, g.time).x) - BACK * m.u
  // The leader chirps from the free urinal, closer in where the screen is narrow.
  const front = urinalOf(g.level.urinal).under.at(-1)[0]
  const at0 = m.X(room.bossDrain) + (-front / REAL_M) * m.sx * (g.level.scale || 1) + 0.19 * metre
  const stall = Math.max(0.3 * metre, Math.min(at0, lead - 0.55 * m.u))
  const count = devs && m.w >= 700 ? castOf(boss).length : 2
  const v = visitSchedule(boss)[0]
  // Side by side at the left: the colleague stands by his leader, not by the stickman.
  const beside = Math.min(lead, Math.max(stall, 0.45 * metre) + 0.62 * m.u)
  // Nobody leaves the screen at the left: room for the widest of his pictures there, either way round.
  const rest = metre * shrink(0)
  const inside = (person, spot) => {
    const atlas = PEOPLE.get(person)
    return atlas ? Math.max(spot, 2 + (Math.max(...[...atlas.frames.values()].map((f) => Math.max(f.ax, f.w - f.ax))) / atlas.ppm) * rest) : spot
  }
  return castOf(boss).slice(0, count).map((person, i) => {
    const spot = inside(person, devs ? lead - i * ROW * m.u : i === 0 ? beside : stall)
    const late = 0.25 * i
    let walk = 1,
      moving = false,
      from = door
    if (g.time >= v.turn) {
      walk = 1 - clamp((g.time - v.turn) / VISIT_WALK, 0, 1)
      moving = true
    } else if (g.time < v.door + late + VISIT_WALK) {
      walk = clamp((g.time - v.door - late) / VISIT_WALK, 0, 1)
      moving = true
    }
    const depth = (i && devs ? 0.12 * i : 0) + (0.85 - (i && devs ? 0.12 * i : 0)) * (1 - clamp(walk * 1.8, 0, 1))
    const x = from + (spot - from) * ease(walk)
    // Walking sheets face left: turned round for going right.
    const right = g.time >= v.turn ? from > spot : spot > from
    return { person, x, y: m.ground - footOf(depth) * metre, k: metre * shrink(depth), depth, walk, moving, right, spot, door, late }
  })
}

// Which picture a member of a group is in, and whether it is turned round (the sheets face right).
function groupFrame(g, own, s, i, v, speaking) {
  const devs = g.level.boss.group === 'devs'
  if (s.moving) {
    const out = g.time >= v.turn
    return { name: stepping(g, own, s, out ? s.spot : s.door, out ? 0 : DOOR_DEPTH), mirror: !s.right }
  }
  // The leader is to the left of his colleague: one faces right, the other left.
  const mirror = !devs && i === 0
  if (speaking) {
    // Until they plot, the leader only looks round from his urinal.
    if (!devs && i === 1 && g.time < v.stop) return { name: 'urinal-look' }
    return { name: g.motion ? mouthFrame(g.ask.text, g.talk - g.ask.started) : 'talk-small', mirror }
  }
  if (!devs) return i === 1 && g.time < v.stop ? { name: 'urinal-wall' } : { name: 'smirk', mirror }
  const arrived = g.time - v.door - s.late - VISIT_WALK
  if (g.motion && arrived >= 0 && arrived < TURN_TIME) return { name: turnFrame(1 - arrived / TURN_TIME) }
  if (g.time < v.stop) return { name: g.motion && blinking(g.time, s.person) ? 'talk-blink' : 'talk-rest' }
  // In a meeting about him: hand to chin, and now and then an arm goes up to air.
  if (g.motion && (g.time * 0.3 + i * 0.45) % 1.4 > 1.1) return { name: 'armpit' }
  return { name: 'stare-' + (g.motion ? Math.floor(g.time * 0.8 + i) % 2 : 0) }
}

// The left and right edge of each member as last painted, for the browser checks.
export let spans = []
function drawGroup(b, m, g) {
  const boss = g.level.boss,
    devs = boss.group === 'devs'
  const state = g.bossState,
    v = visitSchedule(boss)[0]
  spans = []
  if (!state.visit || state.phase === 'away') return
  const all = groupAt(m, g)
  const speaker = g.askUp && g.ask.by !== undefined ? g.ask.by % all.length : -1
  const talking = speaker >= 0 && g.talk - g.ask.started < 3
  // The farthest first.
  for (let i = all.length - 1; i >= 0; i--) {
    const s = all[i]
    if (s.walk <= 0) continue
    const speaking = talking && speaker === i
    const alpha = s.walk < 0.12 ? s.walk / 0.12 : 1
    // Nodding along, now one, now another.
    const nod = devs && g.motion && !s.moving && g.time >= v.stop ? Math.max(0, Math.sin(g.time * 3.1 + i * 2.1)) ** 6 * 0.025 : 0
    const own = personSheet(s.person)
    const { name, mirror } = own ? groupFrame(g, own, s, i, v, speaking) : {}
    if (name?.startsWith('urinal')) arc(b, m, g, s.x, s.k, scene(g.level, ORIGIN.x, REAL_M).bossDrain)
    if (own) {
      person(b, g, 'group' + i, own, name, s, { mirror, alpha, sy: (s.moving ? 1 : breath(g, s.person)) - nod })
      const f = own.atlas.frames.get(name) || own.atlas.frames.get('talk-rest')
      const left = s.x - ((mirror ? f.w - f.ax : f.ax) / own.atlas.ppm) * s.k
      spans.push([Math.round(left), Math.round(left + (f.w / own.atlas.ppm) * s.k)])
    } else
      oldFigure(b, m, g, s.person, s, {
        walking: s.moving, stride: s.walk, turn: s.moving ? 0 : 1, look: s.moving ? 0 : 1,
        talking: speaking && (!g.motion || Math.sin(g.time * 15) > -0.2),
        mirror: s.moving ? s.right : !devs && i === 0, nod, alpha,
      })
  }
  if (state.warning) warning(b, m, g, all[0].x, all[0].y - sizeOf(all[0].person).top * all[0].k - 42)
  if (devs && g.time >= v.stop) haze(b, m, g, all.at(-1).x - 0.4 * m.u, m.X(originOf(g.level, g.time).x) - 0.35 * m.u)
}
// The smell of a long sprint: green puffs drifting up, only ever behind the stickman, so the target,
// the aim line and the stream stay clear.
function haze(b, m, g, from, to) {
  const { c, oval } = b
  const t = g.motion ? g.time : 0
  c.save()
  c.beginPath()
  c.rect(0, 0, to, m.ground)
  c.clip()
  for (let i = 0; i < 9; i++) {
    const phase = (t * 0.17 + i * 0.37) % 1
    const x = from + (to - from) * ((i * 0.29 + phase * 0.5) % 1),
      y = m.ground - (0.55 + 1.3 * ((i * 0.13 + phase) % 1)) * m.u,
      r = m.u * (0.14 + 0.1 * phase)
    const alpha = 0.34 * Math.sin(Math.PI * clamp((i * 0.13 + phase) % 1, 0.08, 0.92))
    oval(x, y, r * 1.3, r, b.radial(x, y, 0, x, y, r * 1.3, `rgba(120,190,60,${alpha.toFixed(3)})`, 'rgba(120,190,60,0)'))
  }
  c.strokeStyle = 'rgba(96,150,40,0.6)'
  c.lineWidth = Math.max(1.5, m.u * 0.018)
  c.lineCap = 'round'
  for (let i = 0; i < 3; i++) {
    const x = from + (to - from) * (0.25 + 0.3 * i),
      y = m.ground - (1.45 + 0.12 * Math.sin(t * 2 + i)) * m.u
    c.beginPath()
    c.moveTo(x, y)
    c.bezierCurveTo(x - 0.1 * m.u, y - 0.1 * m.u, x + 0.1 * m.u, y - 0.18 * m.u, x, y - 0.3 * m.u)
    c.stroke()
  }
  c.restore()
}

// A rendered person in frame `name`.
function person(b, g, slot, own, name, s, { mirror, alpha = 1, sy = 1 } = {}) {
  const { c } = b
  c.save()
  c.globalAlpha *= alpha
  floorShadow(b, s)
  drawPerson(c, g, slot, own, name, s.x, s.y, s.k, { mirror, sy, tone: roomTone(g.level) })
  c.restore()
}
// The walk frame for having come from `from` (screen x, metres deep) to where he is: across and forward.
const stepping = (g, own, s, from, depth) =>
  g.motion ? walkFrame(own.atlas, Math.abs(s.x - from) / s.k + Math.abs(s.depth - depth)) : PASSING

// Which of his pictures the visitor is in: walking, turning, or standing and talking to the stickman.
function visitorFrame(g, own, s, who, speaking) {
  const { state, v } = s
  const right = s.stand >= s.door // the way he walked in
  if (s.moving) {
    const out = state.phase === 'out'
    return { name: stepping(g, own, s, out ? s.stand : s.door, out ? 0 : DOOR_DEPTH), mirror: out === right }
  }
  if (g.motion) {
    // Walked in leftwards: he turns round to the stickman. About to leave leftwards: he turns first.
    const arrived = g.time - v.door - VISIT_WALK
    if (!right && arrived >= 0 && arrived < TURN_TIME) return { name: turnFrame(1 - arrived / TURN_TIME) }
    const leaving = v.turn - g.time
    if (right && leaving > 0 && leaving < TURN_TIME) return { name: turnFrame(1 - leaving / TURN_TIME) }
  }
  // What only some men's sheets have; a missing frame falls back to talk-rest.
  const stay = state.phase === 'stay'
  const has = (name) => own.atlas.frames.has(name)
  // Mr. Idead: his finger up while the bulb is lit, dejected once it has fallen.
  const bulb = g.time - v.stop
  if (who === IDEAD && bulb >= 0) return { name: bulb < BULB_FALL ? 'idea' : 'dejected' }
  // The IT man stares until he has something to block.
  if (who === IT_MAN && stay && bulb < IT_SILENCE) return { name: g.motion && blinking(g.time, who) ? 'stare-blink' : 'stare' }
  // The ideas man: finger up as it strikes him, then he talks.
  if (who === IDEAS && speaking && g.talk - g.ask.started < IDEA && has('idea')) return { name: 'idea' }
  // The snake spreads his hood to ask, and shows his tongue on every hiss.
  if (who === SNAKE && speaking && has('hood'))
    return { name: g.motion && has('hiss') && Math.sin(g.time * 7) > 0.6 ? 'hiss' : 'hood' }
  if (speaking) return { name: g.motion ? mouthFrame(g.ask.text, g.talk - g.ask.started) : 'talk-small' }
  // His question asked: a smirk (the colleague at the end of his gossip, the tall boss before he turns
  // away), or the caretaker gets on with the floor.
  if (stay && has('smirk')) return { name: 'smirk' }
  // The two who came to help: thumbs up once their line is said, until they turn away.
  if (stay && (who === KIND || who === ELDER) && bulb >= 0 && has('thumb')) return { name: 'thumb' }
  if (stay && has('mop-0')) return { name: 'mop-' + (g.motion ? Math.floor(g.time * 4) % 4 : 0) }
  return { name: g.motion && blinking(g.time, who) ? 'talk-blink' : 'talk-rest' }
}

// The peeing arc of whoever uses the free urinal.
function arc(b, m, g, x, k, drain) {
  const { c } = b
  const urinal = urinalOf(g.level.urinal)
  const fromX = x - 0.13 * k,
    fromY = m.Y(0) - 0.51 * k,
    toX = m.X(drain),
    toY = m.Y((urinal.drainY + 0.02) / REAL_M)
  c.save()
  c.strokeStyle = '#eec76299'
  c.lineWidth = Math.max(1.2, m.u * 0.012)
  c.beginPath()
  c.moveTo(fromX, fromY)
  c.quadraticCurveTo((fromX + toX) / 2, fromY - m.u * 0.05, toX, toY)
  c.stroke()
  c.restore()
}

// Mr. Idead's family follow him in and queue at the free urinal, then leave with him.
function drawFamily(b, m, g, s) {
  const metre = m.u / REAL_M
  const room = scene(g.level, ORIGIN.x, REAL_M)
  const door = m.X(room.door)
  const front = urinalOf(g.level.urinal).under.at(-1)[0]
  // At the urinal; on a narrow screen closer in, so he is not hidden behind Mr. Idead.
  const at0 = m.X(room.bossDrain) + (-front / REAL_M) * m.sx * (g.level.scale || 1) + 0.19 * metre
  const first = Math.max(0.2 * metre, Math.min(at0, s.stand - 0.48 * metre))
  // As many as fit between the urinal and Mr. Idead: always one, three at most.
  const count = clamp(Math.floor((s.stand - 0.45 * m.u - first) / (0.4 * metre)) + 1, 1, 3)
  const { v } = s
  for (let i = count - 1; i >= 0; i--) {
    const spot = first + i * 0.4 * metre
    const late = 0.25 * (i + 1)
    let walk = 1,
      mirror = false,
      moving = false
    if (g.time >= v.turn) {
      walk = 1 - clamp((g.time - v.turn) / VISIT_WALK, 0, 1)
      mirror = moving = true
    } else if (g.time < v.door + late + VISIT_WALK) {
      walk = clamp((g.time - v.door - late) / VISIT_WALK, 0, 1)
      moving = true
    }
    if (walk <= 0) continue
    const depth = 0.2 + 0.65 * (1 - clamp(walk * 1.8, 0, 1))
    const at = { x: door + (spot - door) * ease(walk), y: m.ground - footOf(depth) * metre, k: metre * shrink(depth), depth }
    if (!i && !moving) arc(b, m, g, at.x, at.k, room.bossDrain)
    const who = RELATIVES[i]
    const own = personSheet(who, false)
    if (own) {
      // They walk left to the urinal and right to the door; their sheets face right.
      const name = moving ? stepping(g, own, at, g.time >= v.turn ? spot : door, g.time >= v.turn ? 0.2 : DOOR_DEPTH) : 'urinal-wall'
      person(b, g, 'family' + i, own, name, at, { mirror: moving && !mirror, sy: moving ? 1 : breath(g, who) })
    } else oldFigure(b, m, g, who, at, { walking: moving, stride: walk, turn: 0, look: 0, talking: false, mirror })
  }
}

// The light bulb of an idead: it lights over his head, flickers, dies, drops and sinks into the floor
// where its gravestone then grows.
export const bulbRadius = (u) => Math.max(10, u * 0.115)
// On a small screen, or over a tall man, there is no room for both the bulb and his words: it lights beside
// his head, whose top is at `top` on screen.
export const bulbBeside = (m, top) => m.h < 600 || m.w < 360 || top - bulbRadius(m.u) * 2.6 < 220
// On a short landscape screen his words hang behind his head, so what belongs there goes lower.
const low = (m) => m.h < 560 && m.w > m.h
function drawBulb(b, m, g, from, to, since) {
  const { c, oval, box } = b
  const r = bulbRadius(m.u)
  const fall = g.motion ? clamp((since - BULB_FALL) / 0.6, 0, 1) : 0
  if (fall >= 1) return
  // Two dips while it dies: fewer than three flashes a second.
  const lit = g.motion && since < 1.8 && !(since > 1.2 && since % 0.4 < 0.15)
  const grow = g.motion ? Math.min(1, since / 0.15) : 1
  const x = from.x + (to.x - from.x) * fall,
    y = from.y + (to.y - from.y) * fall * fall
  c.save()
  // It sinks into the floor rather than over it.
  c.beginPath()
  c.rect(x - r * 3, 0, r * 6, to.y)
  c.clip()
  if (lit) oval(x, y, r * 2.4, r * 2.4, b.radial(x, y, 0, x, y, r * 2.4, '#ffe36add', '#ffe36a00'))
  oval(x, y, r * grow, r * grow, lit ? '#ffe36a' : '#8b939c', 0, '#2a2118', 2)
  box(x - r * 0.45, y + r * 0.85, r * 0.9, r * 0.65, 2, '#59626b', '#2a2118', 1.2)
  c.restore()
}
// Where the idead ended up: a stone 0.35 units high, grown out of the floor (`k` 0..1).
function drawGrave(b, m, x, ground, k) {
  const { c } = b
  const bh = Math.max(32, 0.35 * m.u),
    size = Math.round(bh * 0.29)
  c.save()
  c.font = `900 ${size}px "Be Vietnam Pro", sans-serif`
  const bw = Math.max(bh * 0.95, c.measureText('idead').width + 8)
  c.translate(x, ground)
  c.scale(1, Math.max(0.02, k))
  c.fillStyle = '#d3d8de'
  c.strokeStyle = '#1c2228'
  c.lineWidth = 2
  c.beginPath()
  c.roundRect(-bw / 2, -bh, bw, bh, [bw / 2.4, bw / 2.4, 2, 2])
  c.fill()
  c.stroke()
  c.fillStyle = '#10151a'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText('R.I.P.', 0, -bh * 0.6)
  c.fillText('idead', 0, -bh * 0.6 + size + 1)
  c.restore()
}

// The IT man's laptop, held under his arm.
function drawLaptop(b, s) {
  const { c, box } = b
  c.save()
  c.translate(s.x + 0.17 * s.k, s.y - 0.6 * s.k)
  c.rotate(-0.22)
  box(-0.11 * s.k, -0.075 * s.k, 0.22 * s.k, 0.15 * s.k, 0.015 * s.k, '#aeb6bf', '#20262d', 1.5)
  box(-0.02 * s.k, -0.018 * s.k, 0.04 * s.k, 0.036 * s.k, 0.018 * s.k, '#5ec9e8')
  c.restore()
}

function drawVisitor(b, m, g) {
  const { c, box } = b
  const s = visitorAt(m, g)
  const { state, v, k } = s
  const who = personOf(g.level.boss),
    idead = who === IDEAD
  const grave = m.X(originOf(g.level, g.time).x) - GRAVE * m.u
  const buried = idead ? g.time - visitSchedule(g.level.boss)[0].stop - (g.motion ? 2.8 : 0) : -1
  if (buried >= 0) drawGrave(b, m, grave, m.ground + 2, g.motion ? ease(clamp(buried / 0.4, 0, 1)) : 1)
  if (!v || state.phase === 'away') return
  if (g.visit?.family) drawFamily(b, m, g, s)
  const stay = state.phase === 'stay'
  // Once he has arrived he faces the stickman.
  const facing = stay || (state.phase === 'in' && !s.moving)
  const speaking = !!g.askUp && g.ask.kind !== 'glance' && g.ask.text !== '...' && g.talk - g.ask.started < 3
  const talking = speaking && (!g.motion || Math.sin(g.time * 15) > -0.2)
  const bow = stay && g.time >= v.free && g.motion ? Math.sin(Math.PI * clamp((g.time - v.free) / 0.6, 0, 1)) * 0.035 : 0
  // "Block me": for half a second he is a grey silhouette, access denied.
  const denied = who === IT_MAN && stay && g.time >= v.stop + BLOCK_ME
  const alpha = s.walk < 0.12 ? s.walk / 0.12 : 1
  const own = personSheet(who)
  c.save()
  if (denied) c.filter = 'grayscale(1) brightness(0.55)'
  if (own) {
    const { name, mirror } = visitorFrame(g, own, s, who, speaking)
    person(b, g, 'visitor', own, name, s, { mirror, alpha, sy: (s.moving ? 1 : breath(g, who)) - bow })
  } else {
    oldFigure(b, m, g, who, s, {
      walking: s.moving, stride: s.walk, turn: facing ? 1 : 0, look: facing ? 1 : 0, talking,
      mirror: state.phase === 'in' && s.moving, nod: bow, alpha,
    })
    // The IT man and Mr. Idead bring their own things in their pictures.
    if (who === IT_MAN) drawLaptop(b, s)
  }
  c.restore()
  if (denied) {
    c.save()
    c.font = `900 ${m.w < 700 || m.h < 500 ? 10 : 13}px "Be Vietnam Pro", sans-serif`
    const bw = c.measureText('ACCESS DENIED').width + 10
    const y = s.y - (low(m) ? 0.3 : 0.62) * k
    box(s.x - bw / 2, y, bw, 17, 3, '#b3202c', '#fff', 1)
    c.fillStyle = '#fff'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText('ACCESS DENIED', s.x, y + 9)
    c.restore()
  }
  // Above his name tag.
  const { top } = sizeOf(who)
  if (state.warning) (supportive(who) ? heart : warning)(b, m, g, s.x, s.y - top * k - 42)
  if (idead && g.time >= v.stop) {
    const r = bulbRadius(m.u)
    const at = !bulbBeside(m, s.y - top * k)
      ? { x: s.x, y: s.y - top * k - r * 1.7 }
      : { x: s.x - sizeOf(who).nose * k - r, y: low(m) ? s.y - 0.6 * k : s.y - top * k + r * 1.6 }
    drawBulb(b, m, g, at, { x: grave, y: m.ground }, g.time - v.stop)
  }
}

// A friend is coming: a small soft heart where the others bring a warning.
function heart(b, m, g, x, y) {
  const { c } = b
  const size = (m.u / 100) * (1 + Math.sin((g.motion ? g.time : 0) * 6) * 0.08)
  c.save()
  c.translate(x, y)
  c.scale(size, size)
  c.beginPath()
  c.moveTo(0, 11)
  c.bezierCurveTo(-22, -3, -11, -18, 0, -6)
  c.bezierCurveTo(11, -18, 22, -3, 0, 11)
  c.fillStyle = '#ff8fa8'
  c.strokeStyle = '#3a1420'
  c.lineWidth = 2
  c.fill()
  c.stroke()
  c.restore()
}

// The sleep leader's "Z z z", rising from the back of his head, away from the stickman and the target.
// Still under reduced motion.
function snore(b, m, g, x, top) {
  const { c } = b
  c.save()
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  c.lineWidth = 3
  c.strokeStyle = '#1c2a3acc'
  c.fillStyle = '#dceeff'
  for (let i = 0; i < 3; i++) {
    const phase = g.motion ? (g.time * 0.4 + i / 3) % 1 : (i + 0.5) / 3
    const size = Math.round(Math.max(9, m.u * (0.14 + 0.12 * phase)))
    const zx = Math.max(size, x - m.u * (0.16 + 0.26 * phase)),
      zy = top + m.u * (0.08 - 0.5 * phase)
    c.globalAlpha = g.motion ? Math.min(1, 4 * phase, 2.5 * (1 - phase)) : 0.9
    c.font = `900 ${size}px "Be Vietnam Pro", sans-serif`
    const z = i === 2 ? 'Z' : 'z'
    c.strokeText(z, zx, zy)
    c.fillText(z, zx, zy)
  }
  c.restore()
}

// Gold glints over the stickman's head as confidence arrives: (x, y) is just above his hair.
export const SPARKLE = 1.6 // seconds
export function sparkle(b, m, g, x, y) {
  const since = g.time - g.confidentAt
  if (!g.confident || since >= SPARKLE) return
  const { c } = b
  c.save()
  c.fillStyle = '#ffe36a'
  c.strokeStyle = '#6b4a05'
  c.lineWidth = 1.5
  c.globalAlpha = Math.min(1, (SPARKLE - since) / 0.4)
  for (const [i, [dx, dy, size]] of [[-0.3, 0.02, 0.07], [0.02, -0.14, 0.1], [0.32, 0.0, 0.06]].entries()) {
    const r = m.u * size * (g.motion ? 0.7 + 0.3 * Math.sin(since * 9 + i * 2) : 1)
    const cx = x + dx * m.u,
      cy = y + dy * m.u - (g.motion ? since * 0.06 * m.u : 0)
    c.beginPath()
    for (let n = 0; n < 8; n++) {
      const a = (n * Math.PI) / 4,
        rr = n % 2 ? r * 0.3 : r
      c[n ? 'lineTo' : 'moveTo'](cx + rr * Math.sin(a), cy - rr * Math.cos(a))
    }
    c.closePath()
    c.stroke()
    c.fill()
  }
  c.restore()
}

// He is about to speak (or turn): a warning mark.
function warning(b, m, g, x, y) {
  const { c, oval } = b
  const size = (m.u / 100) * (1 + Math.sin((g.motion ? g.time : 0) * 14) * 0.14)
  c.save()
  c.translate(x, y)
  c.scale(size, size)
  oval(0, 0, 14, 14, '#ffcb34', 0, '#1f1210', 2)
  c.font = '900 19px "Be Vietnam Pro", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", "Noto Sans SC", sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = '#241604'
  c.fillText('?', 0, 1)
  c.restore()
}

export function drawBoss(b, m, g) {
  if (!g.level.urinal || !g.bossState) return
  if (g.level.boss.group) return drawGroup(b, m, g)
  if (g.level.boss.kind === 'visit') return drawVisitor(b, m, g)
  const who = personOf(g.level.boss)
  const own = personSheet(who),
    body = oldSheet(who),
    heads = sheet('heads')
  if (!own && !ready(body, heads)) return
  const { c } = b
  const { X, Y, u } = m
  const s = stance(m, g)
  const { state, e, turn, look, k } = s
  const t = g.motion ? g.time : 0
  const walking = e < 1 && s.walk > 0 && s.walk < 0.985
  const step = walking && g.motion ? Math.sin(s.walk * Math.PI * 6) * (1 - s.walk * 0.25) : 0
  const breathe = g.motion ? Math.sin(t * 2.8) * 0.004 : 0
  const talking = state.looking && (!g.motion || Math.sin(t * 15) > -0.2)

  // Facing his urinal: the same business as the stickman, quietly.
  if (e === 1 && turn === 0) arc(b, m, g, s.x, k, s.room.bossDrain)

  c.save()
  c.globalAlpha = e < 0.15 ? e / 0.15 : 1
  const y = s.y - Math.abs(step) * 0.02 * s.k
  if (own) {
    // He walks left from the door; the sheet faces right. His glance keeps the head's timing.
    const coming = e < 1 && s.walk < 0.985
    // The tall boss smirks as he turns away again. The glance itself is over by then.
    const sly = !coming && !state.looking && !state.warning && look > 0.4 && own.atlas.frames.has('smirk')
    let name = coming ? stepping(g, own, s, X(s.room.door), DOOR_DEPTH) : sly ? 'smirk' : urinalFrame(look)
    // The sleep leader jolts awake as he comes round.
    if (who === SLEEPER && name === 'urinal-look' && own.atlas.frames.has('awake') &&
      bossSchedule(g.level.boss).some(([from]) => g.time >= from - WARNING_TIME && g.time < from + WAKE)) name = 'awake'
    person(b, g, 'boss', own, name, s, { mirror: coming, sy: coming ? 1 : 1 + breathe })
  } else {
    floorShadow(b, s)
    // The head first: the collar covers his neck.
    place(c, heads, headPicture(look, talking), s.x, y - breathe * k, k, k)
    place(c, body, bossPicture(turn, walking ? step : null), s.x, y, k, k * (1 + breathe))
  }
  c.restore()
  if (state.warning) warning(b, m, g, s.x, y - sizeOf(who).top * k - 42)
  // Asleep at his urinal.
  if (who === SLEEPER && e === 1 && turn === 0 && !state.warning) snore(b, m, g, s.x, y - sizeOf(who).top * k)
}
