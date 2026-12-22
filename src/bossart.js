// The boss, a short, stocky, bald adult in a suit who walks in through the door, takes the urinal
// behind the stickman's back and keeps turning round to ask about work, his hands never leaving his
// pockets. His views are rendered by tools/restroom.py; one suit per boss variant.
import { ORIGIN, REAL_M, clamp } from './physics.js'
import { urinalOf, scene } from './urinal.js'
import { bossTurn } from './boss.js'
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
export function bossHead(m, g) {
  const s = stance(m, g)
  return [s.x, s.y - 1.24 * s.k]
}

export function drawBoss(b, m, g) {
  if (!g.level.urinal || !g.bossState) return
  const body = sheet('boss' + (g.level.boss.variant % SUITS)),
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

  // He is about to turn: a warning mark.
  if (state.warning) {
    const size = (u / 100) * (1 + Math.sin(t * 14) * 0.14)
    c.translate(s.x, y - 1.6 * k)
    c.scale(size, size)
    oval(0, 0, 14, 14, '#ffcb34', 0, '#1f1210', 2)
    c.font = '900 19px "Be Vietnam Pro", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", "Noto Sans SC", sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = '#241604'
    c.fillText('?', 0, 1)
  }
  c.restore()
}
