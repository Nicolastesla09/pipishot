// The boss, as tall as the stickman: an adult in a suit who walks in through the door, takes the
// urinal behind the stickman's back and keeps turning round to ask about work.
import { ORIGIN, REAL_M, clamp } from './physics.js'
import { urinalOf, scene } from './urinal.js'
import { bossTurn } from './boss.js'
import { seamOf } from './bossroom.js'

// One outfit per boss variant, so the recurring bosses read as different people.
const OUTFITS = [
  { suit: ['#33456a', '#25334f', '#172034'], tie: ['#d1343e', '#9e1c26', '#690f16'], hair: ['#8d96a2', '#525963', '#2e333b'] }, // navy, greying
  { suit: ['#565c66', '#40444c', '#2a2e35'], tie: ['#e0a526', '#b27d12', '#76500a'], hair: ['#6b4a35', '#43301f', '#291d14'] }, // charcoal, brown
  { suit: ['#663d4b', '#4a2b36', '#2f1a22'], tie: ['#2f9d8f', '#1f7268', '#124a43'], hair: ['#e4e8ec', '#b9c0c8', '#878f98'] }, // burgundy, white
]
const ink = '#10141c'
const skin = '#e8b891'
const skinShade = '#bd855f'
const ease = (k) => k * k * (3 - 2 * k)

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
  return [s.x, s.y - 178 * (m.u / 100)]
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
function hand(b, x, y) {
  b.oval(x, y, 5.6, 5.2, skin, 0, '#4a2c1d', 1.2)
}
// Body seen from the side, drawn facing +x.
function profileBody(b, outfit, o) {
  const [light, mid, dark] = outfit.suit
  const { breath, step, walking, watching, gesture } = o
  const far = walking
    ? [[-1, -146], [-step * 14, -120], [-step * 24, -97]]
    : watching
      ? [[-2, -146], [-19, -121], [-6, -103]] // hand on hip
      : [[0, -146], [8, -116], [23, -100]]
  limb(b, far, 10, dark)
  if (!watching) hand(b, ...far[2])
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
  // Near arm: swings, hangs forward at the urinal, or points at the stickman.
  const near = walking
    ? [[-2, -145], [step * 15, -119], [step * 27, -97]]
    : watching
      ? [[0, -146], [17, -124 - gesture], [38, -132 - gesture * 2]]
      : [[-2, -145], [-4, -115], [19, -97]]
  limb(b, near, 11.5, mid, 'rgba(255,255,255,0.12)')
  const [x, y] = near[2]
  hand(b, x, y)
  if (watching) b.stroke(`M${x + 3} ${y - 1} l9 -3`, skin, 3.4)
}
// Body seen from the front, for the middle of his turn.
function frontBody(b, outfit, o) {
  const [light, mid, dark] = outfit.suit
  const { breath } = o
  legs(b, outfit, 0, true)
  for (const side of [-1, 1]) {
    limb(b, [[side * 21, -146], [side * 28, -120], [side * 25, -96]], 11, mid)
    hand(b, side * 25, -94)
  }
  b.fill(
    `M-9 ${-159 + breath} L-24 ${-150 + breath} L-18 -106 L-21 -84 H21 L18 -106 L24 ${-150 + breath} L9 ${-159 + breath} Z`,
    b.linear(-24, 0, 24, 0, dark, light, mid), ink, 2,
  )
  b.fill(`M-9 ${-158 + breath} H9 L0 -122 Z`, '#f4f6fa', '#aab4c4', 0.8)
  b.fill(`M-3 ${-155 + breath} H3 L5 -125 L0 -117 L-5 -125 Z`, b.linear(-5, -155, 5, -117, ...outfit.tie))
  for (const s of [-1, 1]) b.fill(`M${s * 9} ${-158 + breath} L${s * 16} -142 L${s * 2} -119 Z`, dark, ink, 0.8)
  b.box(-18, -106, 36, 5, 1, '#15100e')
  b.box(-3.5, -106.5, 7, 6, 1, '#e8be4a', '#59420a', 0.7)
}
function glasses(b, x, y) {
  b.box(x - 5.5, y - 4, 11, 8, 1.8, 'rgba(205,240,255,0.25)', '#1e242b', 1.6)
}
function profileHead(b, outfit, o) {
  const { talking, watching, warning } = o
  b.box(-7, -167, 13, 12, 3, skinShade)
  b.oval(1, -178, 18, 20, b.radial(5, -185, 2, 0, -178, 23, '#f7d2b2', skin, skinShade), 0, '#3b261d', 1.8)
  b.fill('M17 -181 L25 -172 Q22 -169 16 -170 Z', skin, '#3b261d', 1.4) // nose
  b.fill('M17 -189 Q14 -201 -1 -200 Q-20 -199 -19 -179 Q-19 -168 -11 -165 L-9 -178 Q-5 -188 7 -188 Z', b.linear(-18, -200, 14, -178, ...outfit.hair), '#1b1f26', 1.4)
  b.oval(-4, -176, 4.2, 5.8, skin, 0, '#5a3728', 1.3)
  b.stroke('M0 -179 L5 -180', '#1e242b', 1.5)
  glasses(b, 11, -180)
  b.oval(watching ? 13 : 12, -180, 2, 2.3, '#171a24')
  b.stroke(watching ? 'M6 -188 L17 -185' : warning ? 'M6 -189 L17 -191' : 'M6 -188 L17 -188', '#3a3230', 2.6)
  if (talking) b.fill('M8 -168 Q13 -170 18 -167 Q14 -159 8 -168 Z', '#611920', '#2b1815', 1.2)
  else b.stroke(watching ? 'M9 -165 L17 -166' : 'M9 -166 Q13 -164 17 -167', '#4a3028', 2)
}
function frontHead(b, outfit, o) {
  const { talking } = o
  b.box(-7, -167, 14, 12, 3, skinShade)
  for (const s of [-1, 1]) b.oval(s * 18, -176, 3.6, 5.6, skin, 0, '#5a3728', 1.3)
  b.oval(0, -178, 18, 20.5, b.radial(-5, -186, 2, 0, -178, 23, '#f7d2b2', skin, skinShade), 0, '#3b261d', 1.8)
  b.fill('M-18 -181 Q-20 -201 0 -200 Q20 -201 18 -181 Q13 -192 2 -190 Q-10 -189 -18 -181 Z', b.linear(-18, -200, 18, -184, ...outfit.hair), '#1b1f26', 1.4)
  for (const s of [-1, 1]) {
    glasses(b, s * 7.5, -180)
    b.oval(s * 7.5, -180, 1.9, 2.2, '#171a24')
    b.stroke(`M${s * 2.5} -186 L${s * 13} -188.5`, '#3a3230', 2.6)
  }
  b.stroke('M-2 -180 H2', '#1e242b', 1.5)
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
    breath, step, walking, watching, warning: state.warning,
    talking: state.looking && (!g.motion || Math.sin(t * 15) > -0.2),
    gesture: state.looking && g.motion ? Math.sin(t * 7) * 3 : 0,
  }

  // Facing his urinal: the same business as the stickman, quietly.
  if (e === 1 && turn === 0) {
    const urinal = urinalOf(g.level.urinal)
    const fromX = s.x - 19 * (u / 100),
      fromY = Y(0) - 97 * (u / 100),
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
  if (Math.abs(head) < 0.55) frontHead(b, outfit, o)
  else {
    c.scale(head, 1)
    profileHead(b, outfit, o)
  }
  c.restore()

  // He is about to turn: a warning mark.
  if (state.warning) {
    const pulse = 1 + Math.sin(t * 14) * 0.14
    c.translate(0, -228)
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
