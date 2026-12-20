import { ORIGIN, clamp, windAt, originOf, standY, ropeBalance } from './physics.js'

// Local skeleton coordinates are centimetres, +y down, directly below the stream.
export function joint(a, b, u, v, side) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1]
  const d = Math.max(0.01, Math.hypot(dx, dy))
  const reach = clamp(d, Math.abs(u - v) + 0.01, u + v - 0.01)
  const along = (reach * reach + u * u - v * v) / (2 * reach)
  const lift = side * Math.sqrt(Math.max(0, u * u - along * along))
  return [a[0] + (dx * along + dy * lift) / d, a[1] + (dy * along - dx * lift) / d]
}

// Damped rotation towards a new pose. The feet and stream outlet stay anchored.
export function stepPose(g, dt) {
  const push = g.firing ? (g.power / 100) * (0.55 + 0.0045 * g.stamina) : 0
  g.kickSpeed += ((push - g.kick) * 250 - g.kickSpeed * 21) * dt
  g.kick += g.kickSpeed * dt
  g.tilt += (g.angle - g.tilt) * (1 - Math.exp(-dt * 16))
}

const farShoulderOf = (shoulders) => [shoulders[0] + 2, shoulders[1] + 0.5]

export function pose(g, t) {
  const aim = clamp((g.tilt - 44) / 38, -1, 1) - clamp((g.tilt - 92) / 82, 0, 1)
  const zone = g.reaction > 0 ? g.zone : ''
  const weather = g.level.weather || 'calm'
  const shiver = (weather === 'cold' || weather === 'snow') && g.motion ? Math.sin(t * 28) * 0.045 : 0
  const windSway =
    (weather === 'wind' || weather === 'sandstorm' || weather === 'storm') && g.motion
      ? Math.sin(t * 3.1) * (weather === 'storm' ? 0.05 : 0.032)
      : 0
  // Tightrope: the whole body counter-leans against the wire's wobble (visible balance).
  const rope = g.level.rope && g.motion ? ropeBalance(g.level, t) : null
  const balance = rope ? rope.osc * Math.min(1, (g.level.rope.sway || 0) / 6) : 0
  const flinch =
    zone && g.motion ? clamp(g.reaction * 3, 0, 1) * (1 - Math.exp((g.reaction - 1.04) * 26)) : 0
  const recoil = g.motion ? g.kick : 0
  const breath = g.motion ? Math.sin(t * (weather === 'heat' ? 3.5 : 2.65)) * (weather === 'heat' ? 2.1 : 1.35) : 0
  const hip = [-14 - aim * 2, -81 + 3 * recoil + aim]
  const lean = clamp(
    0.29 +
      aim * 0.45 +
      recoil * 0.16 +
      (g.power - 65) * 0.0015 +
      shiver +
      windSway +
      balance * 0.13 +
      flinch * (zone === 'body' ? -0.32 : zone === 'leg' ? 0.15 : 0.23),
    -0.15,
    0.99,
  )
  const shoulders = [hip[0] - Math.sin(lean) * 55, hip[1] - Math.cos(lean) * 55 + breath]
  const head = [shoulders[0] - 6 * Math.sin(lean) + 1, shoulders[1] - 35]
  const grip = [-4.5, -ORIGIN.y * 100 + 1.5]
  const backFoot = [-41, -10],
    frontFoot = zone === 'leg' ? [9 + 15 * flinch, -10 - 23 * flinch] : [9 + balance * 1.6, -10]
  const drinking =
    g.drinkAnim > 0 && g.motion
      ? Math.sin(clamp((0.9 - g.drinkAnim) / 0.9, 0, 1) * Math.PI)
      : 0
  const baseHand = [grip[0] + 0.5, grip[1] - 5]
  const mouthTarget = [head[0] + 24, head[1] + 15]
  let farHand = [
    baseHand[0] + (mouthTarget[0] - baseHand[0]) * drinking,
    baseHand[1] + (mouthTarget[1] - baseHand[1]) * drinking,
  ]
  if (g.level.rope) {
    // Free arm held out behind and up like a balance pole, flapping with the wobble.
    const out = [farShoulderOf(shoulders)[0] - 54 + balance * 6, farShoulderOf(shoulders)[1] - 20 - balance * 14]
    farHand = [farHand[0] + (out[0] - farHand[0]) * (1 - drinking), farHand[1] + (out[1] - farHand[1]) * (1 - drinking)]
  }
  const elbow = joint(shoulders, grip, 34, 33, -1)
  const farShoulder = farShoulderOf(shoulders)
  let mood = 'focused'
  if (zone) mood = zone
  else if (g.endMood) mood = g.endMood
  else if (drinking > 0.15) mood = 'drinking'
  else if (g.time < (g.emoteUntil || 0) && g.emote) mood = g.emote
  else if (g.firing) mood = g.stamina < 30 ? 'strained' : g.power >= 95 ? 'super_saiyan' : 'firing'
  else if (g.angle < -25 || g.angle > 115) mood = 'side_eye'
  else if (weather === 'cold' || weather === 'snow') mood = 'shivering'
  else if (weather === 'heat' || weather === 'humid') mood = 'sweating'
  else if (weather === 'sandstorm' || weather === 'rain') mood = 'squinting'
  else if (weather === 'fog') mood = 'peering'
  else if (weather === 'wind' || weather === 'storm') mood = 'bracing'
  return {
    hip,
    shoulders,
    head,
    grip,
    elbow,
    backFoot,
    frontFoot,
    backKnee: joint(hip, backFoot, 40, 39, 1),
    frontKnee: joint(hip, frontFoot, 40, 39.5, 1),
    farShoulder,
    farHand,
    farElbow: joint(farShoulder, farHand, 31, 32, 1),
    zone,
    mood,
    weather,
    shiver,
    drinking,
    evolution: g.evolution || { level: 1, id: 'rookie', bulk: 0.86 },
    drinkInfo: g.drinkInfo || null,
    nod:
      flinch * (zone === 'head' ? -0.27 : 0.3) -
      aim * 0.1 +
      breath * 0.009 +
      recoil * 0.055 +
      shiver * 0.8 -
      drinking * 0.24,
    blink: g.motion && (t % 4.13 > 3.97 || (t % 9.2 > 4.17 && t % 9.2 < 4.25)),
    wind: windAt(g.level, t) * 0.055 + recoil * 0.65,
    rope: !!g.level.rope,
    balance,
    firing: g.firing,
  }
}

// Work in the same projected coordinates as the joints. Each capsule is a
// line segment plus a radius. At 120 Hz the samples are at most 3.3 cm apart.
export function bodyCollider(g) {
  const p = pose(g, g.time)
  const aspect = g.aspect
  const o = originOf(g.level, g.time),
    stand = standY(g.level)
  const zones = [
    ['head', p.head, p.head, 33],
    ['body', p.head, p.shoulders, 7],
    ['body', p.shoulders, p.hip, 10],
    ['body', p.farShoulder, p.farElbow, 6],
    ['body', p.shoulders, p.elbow, 6],
    ['body', p.elbow, p.grip, 6],
    ['body', p.farElbow, p.farHand, 5.8],
  ]
  for (const [knee, foot] of [
    [p.frontKnee, p.frontFoot],
    [p.backKnee, p.backFoot],
  ]) {
    zones.push(
      ['leg', p.hip, knee, 7],
      ['leg', knee, foot, 7],
      ['leg', foot, [foot[0] + 14, foot[1] + 4], 8],
    )
  }
  return (x, y, dx, dy) => {
    if (dx >= 0 && dy >= 0) return
    const samples = Math.ceil(32 * Math.hypot(dx, dy)) || 1
    for (let n = 0; n <= samples; n++) {
      const t = n / samples
      const cx = ((x + dx * t - o.x) * 100) / aspect
      const cy = -(y + dy * t - stand) * 100
      // Let the stream clear the glove, which surrounds the outlet.
      if (cx * cx + (cy + 78) ** 2 < 13.5 ** 2 || cx > 35) continue
      for (const [zone, a, b, r] of zones) {
        const u = b[0] - a[0],
          v = b[1] - a[1]
        const where = clamp(((cx - a[0]) * u + (cy - a[1]) * v) / (u * u + v * v || 1), 0, 1)
        const rx = cx - a[0] - where * u,
          ry = cy - a[1] - where * v
        if (rx * rx + ry * ry > r * r) continue
        const distance = Math.hypot(rx / aspect, ry) || 1
        return { type: 'self', zone, nx: rx / aspect / distance, ny: -ry / distance, t }
      }
    }
  }
}
