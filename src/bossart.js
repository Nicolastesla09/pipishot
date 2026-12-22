// The boss, a short, stocky, bald adult in a suit who walks in through the door, takes the
// urinal behind the stickman's back and keeps turning round to ask about work.
import { ORIGIN, REAL_M, clamp } from './physics.js'
import { urinalOf, scene } from './urinal.js'
import { bossTurn } from './boss.js'
import { seamOf } from './bossroom.js'

// One outfit per boss variant, so the recurring bosses read as different people.
const OUTFITS = [
  { suit: ['#33456a', '#25334f', '#172034'], tie: ['#d1343e', '#9e1c26', '#690f16'] }, // navy
  { suit: ['#565c66', '#40444c', '#2a2e35'], tie: ['#e0a526', '#b27d12', '#76500a'] }, // charcoal
  { suit: ['#663d4b', '#4a2b36', '#2f1a22'], tie: ['#2f9d8f', '#1f7268', '#124a43'] }, // burgundy
]
const ink = '#10141c'
const skin = '#e8b891'
const skinShade = '#bd855f'
const ease = (k) => k * k * (3 - 2 * k)
// Body squashed and widened about his feet; NECK brings the full-size head down to meet it.
const SQUAT = 0.72
const STOUT = 1.1
const NECK = 158 * (1 - SQUAT)

// Where his feet are now, how far round he is, and which way he faces.
function stance(m, g) {
  const level = g.level
  const room = scene(level, ORIGIN.x, REAL_M)
  const state = g.bossState
  const e = state.entrance
  const front = urinalOf(level.urinal).under.at(-1)[0]
  const stand = m.X(room.bossDrain) + (-front / REAL_M) * m.sx * (level.scale || 1) + 17 * (m.u / 100)
  const walk = ease(clamp((e - 0.15) / 0.85, 0, 1))
  const x = m.X(room.door) + (stand - m.X(room.door)) * walk
  const y = seamOf(m) + (m.ground - seamOf(m)) * clamp(walk * 1.8, 0, 1)
  const t = g.time
  const turn = e < 1 ? 0 : bossTurn(level.boss, t)
  const look = e < 1 ? 0 : bossTurn(level.boss, t + 0.13) // the head leads
  return { x, y, walk, e, turn, look, state, room }
}
export function bossHead(m, g) {
  const s = stance(m, g)
  return [s.x, s.y - (178 - NECK) * (m.u / 100)]
}

// Facing -1 (left, at his urinal) to 1 (right, toward the stickman).
const facingOf = (turn) => -Math.cos(Math.PI * turn)

function limb(b, pts, width, color, shine) {
  const d = 'M' + pts.map((p) => p.join(' ')).join(' L')
  b.stroke(d, ink, width + 2.4)
  b.stroke(d, color, width)
  if (shine) b.stroke(d, shine, width * 0.3)
}
function shoe(b, x, y) {
  b.fill(`M${x - 7} ${y - 8} L${x + 4} ${y - 9} Q${x + 18} ${y - 6} ${x + 18} ${y} L${x - 8} ${y} Z`, '#1b1412', '#080606', 1.2)
  b.stroke(`M${x + 2} ${y - 6.5} Q${x + 10} ${y - 6} ${x + 14} ${y - 2.5}`, 'rgba(255,255,255,0.3)', 1.4)
}

// Legs from the hips at y = -94 to feet on y = 0; `step` swings them while he walks.
function legs(b, outfit, step, front) {
  const [, mid, dark] = outfit.suit
  for (const [side, far] of [[-1, true], [1, false]]) {
    const swing = step * side
    const foot = front ? side * 11 : side * 3 + swing * 22
    const lift = step ? Math.max(0, swing) * 7 : 0
    const hip = front ? side * 8 : 0
    const knee = front ? side * 10 : foot * 0.45 + (step ? Math.max(0, swing) * 6 : 0)
    limb(b, [[hip, -94], [knee, -50 - lift * 0.5], [foot, -8 - lift]], far ? 13 : 14.5, far ? dark : mid)
    if (front) {
      b.fill(`M${foot - 8} -9 H${foot + 8} Q${foot + 11} 0 ${foot + 7} 0 H${foot - 7} Q${foot - 11} 0 ${foot - 8} -9 Z`, '#1b1412', '#080606', 1.2)
    } else shoe(b, foot, -lift)
  }
}
// His hands never leave his trouser pockets: a cuff, a flap of cloth over the wrist and a slanted slit.
function pocket(b, wrist, slit, color) {
  const [[x1, y1], [x2, y2]] = slit
  const [x, y] = wrist
  b.stroke(`M${x - 5} ${y - 4} L${x + 5} ${y - 1}`, '#f4f6fa', 2.2)
  b.fill(`M${x1} ${y1} L${x2} ${y2} Q${x2 - 2} ${y2 + 8} ${x1} ${y1 + 10} Z`, color)
  b.stroke(`M${x1} ${y1} L${x2} ${y2}`, ink, 2)
}
// Body seen from the side, drawn facing +x.
function profileBody(b, outfit, o) {
  const [light, mid, dark] = outfit.suit
  const { breath, step, shrug } = o
  // Elbow out behind him, wrist down into the pocket on his hip.
  const arm = (x) => [[x, -146 + shrug], [x - 15, -118 + shrug * 0.6], [x + 4, -94]]
  limb(b, arm(1), 10, dark)
  legs(b, outfit, step, false)
  b.fill(
    `M-9 ${-158 + breath} Q-21 ${-148 + breath} -19 -124 L-15 -104 L-17 -84 Q0 -81 16 -86 L13 -104 Q22 -126 18 ${-142 + breath} Q14 ${-155 + breath} 6 ${-159 + breath} Z`,
    b.linear(-20, -140, 20, -110, dark, mid, light), ink, 2,
  )
  // Shirt, tie and lapel along the front.
  b.fill(`M5 ${-158 + breath} L14 ${-150 + breath} L17 -128 L10 -122 Z`, '#f4f6fa', '#aab4c4', 0.8)
  b.fill(`M9 ${-154 + breath} L13 ${-151 + breath} L18 -119 L15 -113 L12 -122 Z`, b.linear(9, -154, 18, -113, ...outfit.tie), outfit.tie[2], 0.8)
  b.stroke(`M2 ${-156 + breath} L5 -134 L13 -116`, dark, 2.2)
  b.stroke('M-16 -103 Q0 -100 13 -104', '#15100e', 4)
  b.oval(4, -88, 1.6, 1.6, '#d8cfa8')
  const near = arm(-3)
  limb(b, near, 11.5, mid, 'rgba(255,255,255,0.12)')
  pocket(b, near[2], [[-5, -97], [8, -86]], mid)
}
// Body seen from the front, for the middle of his turn.
function frontBody(b, outfit, o) {
  const [light, mid, dark] = outfit.suit
  const { breath, shrug } = o
  legs(b, outfit, 0, true)
  b.fill(
    `M-9 ${-159 + breath} L-24 ${-150 + breath} L-18 -106 L-21 -84 H21 L18 -106 L24 ${-150 + breath} L9 ${-159 + breath} Z`,
    b.linear(-24, 0, 24, 0, dark, light, mid), ink, 2,
  )
  b.fill(`M-9 ${-158 + breath} H9 L0 -122 Z`, '#f4f6fa', '#aab4c4', 0.8)
  b.fill(`M-3 ${-155 + breath} H3 L5 -125 L0 -117 L-5 -125 Z`, b.linear(-5, -155, 5, -117, ...outfit.tie))
  for (const s of [-1, 1]) b.fill(`M${s * 9} ${-158 + breath} L${s * 16} -142 L${s * 2} -119 Z`, dark, ink, 0.8)
  b.box(-18, -106, 36, 5, 1, '#15100e')
  b.box(-3.5, -106.5, 7, 6, 1, '#e8be4a', '#59420a', 0.7)
  for (const s of [-1, 1]) {
    const wrist = [s * 15, -93]
    limb(b, [[s * 21, -146 + shrug], [s * 27, -118 + shrug * 0.6], wrist], 11, mid)
    pocket(b, wrist, [[s * 10, -97], [s * 20, -86]], mid)
  }
}
// Plain eyes, a little large so the face still reads at phone size.
function eye(b, x, y, look = 0) {
  b.oval(x, y, 3.8, 3.5, '#fff', 0, '#3b261d', 1)
  b.oval(x + look, y + 0.2, 1.9, 2.2, '#171a24')
}
function profileHead(b, o) {
  const { talking, watching, warning } = o
  b.box(-7, -167, 13, 12, 3, skinShade)
  b.oval(1, -178, 18, 20, b.radial(5, -185, 2, 0, -178, 23, '#f7d2b2', skin, skinShade), 0, '#3b261d', 1.8)
  b.fill('M17 -181 L25 -172 Q22 -169 16 -170 Z', skin, '#3b261d', 1.4) // nose
  b.stroke('M-6 -193 Q1 -196 8 -192', 'rgba(255,255,255,0.55)', 2.6) // scalp shine
  b.oval(-4, -176, 4.2, 5.8, skin, 0, '#5a3728', 1.3)
  eye(b, 11, -180, watching ? 1.6 : 0.8)
  b.stroke(watching ? 'M6 -188 L17 -185' : warning ? 'M6 -189 L17 -191' : 'M6 -188 L17 -188', '#3a3230', 2.6)
  if (talking) b.fill('M8 -168 Q13 -170 18 -167 Q14 -159 8 -168 Z', '#611920', '#2b1815', 1.2)
  else b.stroke(watching ? 'M9 -165 L17 -166' : 'M9 -166 Q13 -164 17 -167', '#4a3028', 2)
}
function frontHead(b, o) {
  const { talking } = o
  b.box(-7, -167, 14, 12, 3, skinShade)
  for (const s of [-1, 1]) b.oval(s * 18, -176, 3.6, 5.6, skin, 0, '#5a3728', 1.3)
  b.oval(0, -178, 18, 20.5, b.radial(-5, -186, 2, 0, -178, 23, '#f7d2b2', skin, skinShade), 0, '#3b261d', 1.8)
  b.stroke('M-10 -192 Q-5 -196 1 -196', 'rgba(255,255,255,0.55)', 2.6) // scalp shine
  for (const s of [-1, 1]) {
    eye(b, s * 7.5, -180)
    b.stroke(`M${s * 2.5} -186 L${s * 13} -188.5`, '#3a3230', 2.6)
  }
  b.stroke('M-1 -176 L-3 -171 H2', skinShade, 2)
  if (talking) b.oval(0, -164, 5, 4.2, '#611920', 0, '#2b1815', 1.2)
  else b.stroke('M-5 -164 H5', '#4a3028', 2)
}

export function drawBoss(b, m, g) {
  if (!g.level.urinal || !g.bossState) return
  const outfit = OUTFITS[g.level.boss.variant % OUTFITS.length]
  const { c, oval } = b
  const { X, Y, u } = m
  const s = stance(m, g)
  const { state, e, turn, look } = s
  const t = g.motion ? g.time : 0
  const walking = e < 1 && s.walk > 0 && s.walk < 0.985
  const step = walking && g.motion ? Math.sin(s.walk * Math.PI * 6) * (1 - s.walk * 0.25) : 0
  const breath = g.motion ? Math.sin(t * 2.8) * 0.8 : 0
  const bob = Math.abs(step) * 2.5
  const watching = state.looking || (turn > 0.5 && !walking)
  const o = {
    // Watching, his shoulders ride up with his breath so he is not frozen.
    breath, step, watching, warning: state.warning, shrug: watching ? breath * 2.5 - 2 : breath,
    talking: state.looking && (!g.motion || Math.sin(t * 15) > -0.2),
  }

  // Facing his urinal: the same business as the stickman, quietly.
  if (e === 1 && turn === 0) {
    const urinal = urinalOf(g.level.urinal)
    const fromX = s.x - 19 * STOUT * (u / 100),
      fromY = Y(0) - 97 * SQUAT * (u / 100),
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
  c.translate(s.x, s.y)
  c.scale(u / 100, u / 100)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  c.globalAlpha = e < 0.15 ? e / 0.15 : 1
  oval(0, 0, 32, 5.5, b.radial(0, 0, 0, 0, 0, 32, 'rgba(10,14,22,0.55)', 'rgba(10,14,22,0)'))
  c.translate(0, -bob)

  const body = walking ? -1 : facingOf(turn)
  const side = Math.abs(body) >= 0.55
  c.save()
  c.scale(STOUT, SQUAT)
  if (!side) frontBody(b, outfit, o)
  else {
    c.scale(body, 1)
    profileBody(b, outfit, o)
    // ID badge on its lanyard.
    b.stroke('M6 -156 L10 -130', '#2864b8', 1.6)
    b.box(6, -130, 8, 11, 1.2, '#e6f0ff', '#1c2b40', 0.8)
    c.fillStyle = '#2864b8'
    c.fillRect(7, -129, 6, 3)
  }
  c.restore()

  const head = walking ? -1 : facingOf(look)
  c.save()
  c.translate(0, NECK)
  if (Math.abs(head) < 0.55) frontHead(b, o)
  else {
    c.scale(head, 1)
    profileHead(b, o)
  }
  c.restore()

  // He is about to turn: a warning mark.
  if (state.warning) {
    const pulse = 1 + Math.sin(t * 14) * 0.14
    c.translate(0, -228 + NECK)
    c.scale(pulse, pulse)
    oval(0, 0, 14, 14, '#ffcb34', 0, '#1f1210', 2)
    c.font = '900 19px "Be Vietnam Pro", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", "Noto Sans SC", sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = '#241604'
    c.fillText('?', 0, 1)
  }
  c.restore()
}
