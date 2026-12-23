// The boss, a short, stocky, bald adult in a suit who walks in through the door, takes the urinal
// behind the stickman's back and keeps turning round to ask about work, his hands never leaving his
// pockets. His views are rendered by tools/restroom.py; one suit per boss variant.
import { ORIGIN, REAL_M, clamp, originOf } from './physics.js'
import { urinalOf, scene } from './urinal.js'
import { bossTurn, personOf, visitSchedule, IDEAD, IT_MAN, BLOCK_ME, VISIT_WALK } from './boss.js'
import { sheet, ready, place, bossPicture, headPicture, shrink, footOf } from './restroomart.js'

const SUITS = 3
const ease = (k) => k * k * (3 - 2 * k)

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
  const depth = 0.85 * (1 - clamp(walk * 1.8, 0, 1))
  const t = g.time
  const turn = e < 1 ? 0 : bossTurn(level.boss, t)
  const look = e < 1 ? 0 : bossTurn(level.boss, t + 0.13) // the head leads
  return { x, y: m.ground - footOf(depth) * metre, k: metre * shrink(depth), walk, e, turn, look, state, room }
}
// Where he stands (feet) and how large he looks there.
export const figureSpot = (m, g) => (g.level.boss.kind === 'visit' ? visitorAt : stance)(m, g)
// Where the top of his head is and where his nose ends: tags, bubbles and the light bulb go by these.
export function figureBox(m, g) {
  const s = figureSpot(m, g)
  return { x: s.x, top: s.y - TALL * s.k, nose: s.x + NOSE * s.k }
}
// The sprites' height and reach in metres.
const TALL = 1.37,
  NOSE = 0.2

// ---- Visit stages: door -> arm's length behind the stickman, facing him -> back out ------------------
const personSheet = (person) => sheet('boss' + (person % SUITS))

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
  const depth = 0.85 * (1 - clamp(walk * 1.8, 0, 1))
  return { x: door + (stand - door) * ease(walk), y: m.ground - footOf(depth) * metre, k: metre * shrink(depth), stand, walk, moving, state, v }
}

// One person, standing or mid stride. `mirror` turns him to walk the other way.
function figure(b, m, g, person, s, { walking, stride, turn, look, talking, mirror, alpha = 1, nod = 0 }) {
  const body = personSheet(person),
    heads = sheet('heads')
  if (!ready(body, heads)) return
  const { c, oval } = b
  const step = walking && g.motion ? Math.sin(stride * Math.PI * 6) : 0
  const kx = mirror ? -s.k : s.k
  c.save()
  c.globalAlpha *= alpha
  oval(s.x, s.y, 0.3 * s.k, 0.05 * s.k, b.radial(s.x, s.y, 0, s.x, s.y, 0.3 * s.k, 'rgba(6,8,12,0.7)', 'rgba(6,8,12,0)'))
  const y = s.y - Math.abs(step) * 0.02 * s.k
  place(c, heads, headPicture(look, talking), s.x, y + nod * s.k, kx, s.k)
  place(c, body, bossPicture(turn, walking ? step : null), s.x, y, kx, s.k)
  c.restore()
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
const RELATIVES = [5, 1, 3] // the first in another suit than his, to read apart where they overlap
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
    const at = { x: door + (spot - door) * ease(walk), y: m.ground - footOf(depth) * metre, k: metre * shrink(depth) }
    if (!i && !moving) arc(b, m, g, at.x, at.k, room.bossDrain)
    figure(b, m, g, RELATIVES[i], at, { walking: moving, stride: walk, turn: 0, look: 0, talking: false, mirror })
  }
}

// The light bulb of an idead: it lights over his head, flickers, dies, drops and sinks into the floor
// where its gravestone then grows.
export const bulbRadius = (u) => Math.max(10, u * 0.115)
// On a small screen there is no room over his head for both the bulb and his words: it lights beside it.
export const bulbBeside = (m) => m.h < 600 || m.w < 360
// On a short landscape screen his words hang behind his head, so what belongs there goes lower.
const low = (m) => m.h < 560 && m.w > m.h
function drawBulb(b, m, g, from, to, since) {
  const { c, oval, box } = b
  const r = bulbRadius(m.u)
  const fall = g.motion ? clamp((since - 2.2) / 0.6, 0, 1) : 0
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
  const person = personOf(g.level.boss),
    idead = person === IDEAD
  const grave = m.X(originOf(g.level, g.time).x) - GRAVE * m.u
  const buried = idead ? g.time - visitSchedule(g.level.boss)[0].stop - (g.motion ? 2.8 : 0) : -1
  if (buried >= 0) drawGrave(b, m, grave, m.ground + 2, g.motion ? ease(clamp(buried / 0.4, 0, 1)) : 1)
  if (!v || state.phase === 'away') return
  if (g.visit?.family) drawFamily(b, m, g, s)
  const stay = state.phase === 'stay'
  // Once he has arrived he faces the stickman.
  const facing = stay || (state.phase === 'in' && !s.moving)
  const talking = !!g.askUp && g.ask.kind !== 'glance' && g.ask.text !== '...' && g.talk - g.ask.started < 3 &&
    (!g.motion || Math.sin(g.time * 15) > -0.2)
  const bow = stay && g.time >= v.free && g.motion ? Math.sin(Math.PI * clamp((g.time - v.free) / 0.6, 0, 1)) * 0.035 : 0
  // "Block me": for half a second he is a grey silhouette, access denied.
  const denied = person === IT_MAN && stay && g.time >= v.stop + BLOCK_ME
  c.save()
  if (denied) c.filter = 'grayscale(1) brightness(0.55)'
  figure(b, m, g, person, s, {
    walking: s.moving, stride: s.walk, turn: facing ? 1 : 0, look: facing ? 1 : 0, talking,
    mirror: state.phase === 'in' && s.moving, nod: bow,
    alpha: s.walk < 0.12 ? s.walk / 0.12 : 1,
  })
  if (person === IT_MAN) drawLaptop(b, s)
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
  if (state.warning) warning(b, m, g, s.x, s.y - TALL * k - 42)
  if (idead && g.time >= v.stop)
  {
    const r = bulbRadius(m.u)
    const at = !bulbBeside(m)
      ? { x: s.x, y: s.y - TALL * k - r * 1.7 }
      : { x: s.x - NOSE * k - r, y: low(m) ? s.y - 0.6 * k : s.y - TALL * k + r * 1.6 }
    drawBulb(b, m, g, at, { x: grave, y: m.ground }, g.time - v.stop)
  }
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
  if (g.level.boss.kind === 'visit') return drawVisitor(b, m, g)
  const body = personSheet(personOf(g.level.boss)),
    heads = sheet('heads')
  if (!ready(body, heads)) return
  const { c, oval } = b
  const { X, Y, u } = m
  const s = stance(m, g)
  const { state, e, turn, look, k } = s
  const t = g.motion ? g.time : 0
  const walking = e < 1 && s.walk > 0 && s.walk < 0.985
  const step = walking && g.motion ? Math.sin(s.walk * Math.PI * 6) * (1 - s.walk * 0.25) : 0
  const breath = g.motion ? Math.sin(t * 2.8) * 0.004 : 0
  const talking = state.looking && (!g.motion || Math.sin(t * 15) > -0.2)

  // Facing his urinal: the same business as the stickman, quietly.
  if (e === 1 && turn === 0) {
    const urinal = urinalOf(g.level.urinal)
    const fromX = s.x - 0.13 * k,
      fromY = Y(0) - 0.51 * k,
      toX = X(s.room.bossDrain),
      toY = Y((urinal.drainY + 0.02) / REAL_M)
    c.save()
    c.strokeStyle = '#eec76299'
    c.lineWidth = Math.max(1.2, u * 0.012)
    c.beginPath()
    c.moveTo(fromX, fromY)
    c.quadraticCurveTo((fromX + toX) / 2, fromY - u * 0.05, toX, toY)
    c.stroke()
    c.restore()
  }

  c.save()
  c.globalAlpha = e < 0.15 ? e / 0.15 : 1
  oval(s.x, s.y, 0.3 * k, 0.05 * k, b.radial(s.x, s.y, 0, s.x, s.y, 0.3 * k, 'rgba(6,8,12,0.7)', 'rgba(6,8,12,0)'))
  const y = s.y - Math.abs(step) * 0.02 * k
  // The head first: the collar covers his neck.
  place(c, heads, headPicture(look, talking), s.x, y - breath * k, k, k)
  place(c, body, bossPicture(turn, walking ? step : null), s.x, y, k, k * (1 + breath))

  c.restore()
  if (state.warning) warning(b, m, g, s.x, y - TALL * k - 42)
}
