import { officeSway, snakeNear } from './office.js'
import { effectiveShot, clamp, windAt, originOf, standY, ropeBalance, dimsOf } from './physics.js'

import { mopPose } from './mop.js'
import { bossTurn, nerveLevel, eavesdrop, visitSchedule, personOf, supportive } from './boss.js'
import { activeBrews } from './bar.js'
import { cabinG } from './inertia.js'
import { ashAt } from './wild.js'
import { aimLean, acting, eventAt, staggerState, urge } from './specials.js'
import { ghostAlpha, isHaunted } from './hazards.js'
import { hauntAt } from './haunt.js'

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

// Sprite proportions (100 units = 1 world unit). Reality Check stages use an adult build, with the
// hands where a 1.75 m man holds them (about 0.9 m up) and a smaller head. In the men's room he is
// the size of the office people, about 1.57 m: smaller head, shorter arms (`arm`, `far`), thinner
// lines (`thick`), and long legs for his torso so the hip stays above his hands. Trials keep the adult build, which their recorded shots collide with.
const CARTOON = { hip: -81, torso: 55, neck: 35, thigh: 40, shin: 39, odd: 1, head: 1, arm: [34, 33], far: [31, 32], thick: 1 }
const ADULT = { ...CARTOON, hip: -96, torso: 47, neck: 31, thigh: 49, shin: 48, odd: 0, head: 0.87 }
const ROOM = { hip: -92.5, torso: 40.5, neck: 25, thigh: 46.5, shin: 46, odd: 0, head: 0.7, arm: [29, 28], far: [27, 27], thick: 0.85 }
export const inMensRoom = (level) => !!level?.urinal && !(level.fixed && level.trialVersion < 3)
const bodyOf = (level) => (inMensRoom(level) ? ROOM : level?.reality ? ADULT : CARTOON)

const farShoulderOf = (shoulders) => [shoulders[0] + 2, shoulders[1] + 0.5]

// `motion` off gives the steady figure that 3 AM collides with, whatever the display settings.
// `look` off leaves out what is only seen: the fright of her showing herself must not move what a drop hits.
export function pose(g, t, motion = g.motion, look = true) {
  const aim = aimLean(g.tilt)
  const cough = motion && g.level.ash ? Math.abs(ashAt(t).cough) : 0
  const zone = g.reaction > 0 ? g.zone : ''
  const weather = g.level.weather || 'calm'
  const brews = g.level.brew ? activeBrews(g.level, t).map((it) => it.id) : []
  const shiver = (weather === 'cold' || weather === 'snow' || brews.includes('ice')) && motion ? Math.sin(t * 28) * 0.045 : 0
  const windSway =
    (weather === 'wind' || weather === 'sandstorm' || weather === 'storm') && motion
      ? Math.sin(t * 3.1) * (weather === 'storm' ? 0.05 : 0.032)
      : 0
  // Tightrope: the whole body counter-leans against the wire's wobble (visible balance).
  const rope = g.level.rope && motion ? ropeBalance(g.level, t) : null
  const balance = rope ? rope.osc * Math.min(1, (g.level.rope.sway || 0) / 6) : 0
  const panic =
    zone && motion ? clamp(g.reaction * 2.2, 0, 1) * (1 - Math.exp((g.reaction - 1.45) * 28)) : 0
  const wiggle = panic ? Math.sin(t * 36) : 0
  const hopA = panic ? Math.abs(Math.sin(t * 21)) : 0
  const hopB = panic ? Math.abs(Math.cos(t * 21)) : 0
  // Drunk (level.drunk 0.3..1): the whole body reels, head lolling in slow circles.
  const drunk = g.level.drunk || 0
  const reel = drunk && motion ? drunk * (0.07 * Math.sin(t * 1.35 + 0.6) + 0.035 * Math.sin(t * 3.1)) : 0
  const loll = drunk && motion ? drunk * (0.2 * Math.sin(t * 1.9) + 0.1 * Math.cos(t * 4.3)) : 0
  // Overhearing: he leans toward the visitor, ear out.
  const ear = g.mop ? null : eavesdrop(g.level.boss, t)
  // In front of the dev team he holds his breath instead.
  const holding = !g.mop && g.level.boss?.group === 'devs' && !!g.bossState?.looking
  const fear = (g.bossState?.looking && !ear && !holding) || g.pestBlocked ? (motion ? Math.sin(t * 34) * 0.055 : 0.035) : 0
  const pestFear = g.pestBlocked && !zone ? (motion ? 1 : 0.6) : 0
  const recoil = motion ? g.kick : 0
  // Boss stages: he trembles all the time, and much more while the boss is turned round. Never with a
  // supportive visitor about, nor once the kind manager has given him confidence.
  const friendly = g.level.boss?.kind === 'visit' && supportive(personOf(g.level.boss))
  const scared = g.level.urinal && !g.mop && !friendly && !g.confident
  // A visitor only unnerves him while he is in the room.
  const alone = g.level.boss?.kind === 'visit' && g.bossState?.phase === 'away'
  // The dev team goes on staring after their four seconds.
  const stared = g.level.boss?.group === 'devs' && visitSchedule(g.level.boss).some((v) => t >= v.free && t < v.turn)
  // Haunted restroom or horror mood: he is frightened all the time, and far more while scares show.
  const haunt = look && !g.mop ? hauntAt(g.level, t, motion, g.cast) : null
  const eye = g.level.ghost && !g.mop ? ghostAlpha(g.level.ghost, t) : 0
  const horrorMood = g.level.fright === 'horror' && !g.mop
  const horrorSpook = horrorMood ? (haunt?.phase === 'lunge' ? 1 : haunt ? 0.9 : 0.62) : 0
  const spook = isHaunted(g.level) && !g.mop ? 0.35 + 0.65 * eye : horrorSpook
  // Where the nerves tell on the shot, what is seen is what the stream does: it swells and eases with them.
  const racing = g.level.nerves && scared ? nerveLevel(g.level, t) : 0
  const tense = !scared || !motion ? 0
    : g.level.nerves ? 0.3 * !alone + 4.2 * racing ** 1.5
    : alone ? 0 : 1.1 + 2.2 * bossTurn(g.level.boss, t) + (stared ? 1.6 : 0)
  const still = haunt?.act === 'smile' // he stops dead
  const startle = haunt?.phase === 'lunge' ? 5 * (1 - haunt.k) : 0
  const shake = still ? 0 :
    startle +
    tense +
    (spook && motion ? (g.firing ? 1.6 : 0.8) + 2.6 * eye + (horrorMood ? 1.8 * horrorSpook : 0) : 0)
  // Knocking knees: they swing against each other over planted feet.
  const knock = motion && !still ? (2.6 * spook + 3 * racing ** 2) * Math.sin(t * 31) : 0
  // The snake at his ear: he stiffens and leans away (looks only, like her fright).
  const stiff = look && !g.mop && g.level.snake ? snakeNear(g.level, t) : 0
  const tremor = shake * (0.65 * Math.sin(t * 39) + 0.35 * Math.sin(t * 67))
  const breath = motion && !still ? (1 - stiff) * Math.sin(t * (weather === 'heat' ? 3.5 : 2.65)) * (weather === 'heat' ? 2.1 : 1.35) : 0
  const body = bodyOf(g.level)
  // Special stages (looks only: the figure that is hit stands still, see `motion`). He hops, then shakes,
  // when he has to hold it; leans into a lurch before it comes; and his feet go from under him.
  const need = motion ? urge(g.level) : 0
  const hop = need === 1 ? Math.abs(Math.sin(t * 8)) : need >= 2 ? 0.6 * Math.abs(Math.sin(t * 17)) : 0
  const quiver = need >= 2 ? Math.sin(t * 41) * (need === 3 ? 3.4 : 2.2) : 0
  const lurch = motion && g.level.stagger ? staggerState(g.level, t) : null
  const tip = lurch ? -lurch.side * (lurch.phase === 'warn' ? 0.1 * lurch.k : 0.26 * lurch.env) : 0
  const slip = motion ? acting(g.level, 'slip', t) : 0
  const fall = g.level.wetGround ? slip : 0
  const skid = motion && eventAt(g.level, t)?.act === 'slip' && !slip ? Math.sin(t * 30) * 2.5 : 0
  // As the wet floor loses its grip, his front foot creeps forward and he leans back.
  const footing = look && motion && g.level.wetGround && !slip ? (g.level.skid || 0) : 0
  const cabin = look && motion && g.level.inertia
  const brace = cabin === 'lift' ? Math.max(0, cabinG(cabin, t)) : 0
  const hip = [
    -14 - aim * 2 + panic * wiggle * 5.5 + tremor * 0.5 + quiver,
    body.hip + 8 * brace + 3 * recoil + aim - panic * (7 + 9 * hopA) - hop * 5 + slip * 16 + fall * 14,
  ]
  const lean = clamp(
    0.29 +
      aim * 0.45 +
      recoil * 0.16 +
      (g.power - 65) * 0.0015 +
      shiver + fear -
      0.3 * stiff +
      (horrorMood && motion ? Math.sin(t * 23) * 0.055 * horrorSpook : 0) +
      (g.silent?.lit && motion ? Math.sin(t * 34) * 0.06 : 0) +
      (motion ? eye * 0.05 : 0) +
      (ear ? ear.k * (ear.big ? 0.24 : 0.12) : 0) +
      windSway +
      reel + tip - slip * 0.5 + fall * 0.81 - cough * 0.62 +
      (cabin === 'train' ? cabinG(cabin, t) * 0.64 : 0) +
      footing * 0.075 +
      balance * 0.13 -
      pestFear * 0.14 +
      (g.confident ? -0.09 : 0) + // standing tall, chest out
      panic * ((zone === 'body' ? -0.34 : zone === 'leg' ? 0.18 : 0.24) + 0.16 * Math.sin(t * 32)),
    -0.22,
    1.02,
  )
  const shoulders = [hip[0] - Math.sin(lean) * body.torso, hip[1] - Math.cos(lean) * body.torso + breath]
  shoulders[0] += tremor * 0.6
  const head = [shoulders[0] - 6 * Math.sin(lean) + 1 + tremor, shoulders[1] - body.neck + shake * 0.35 * Math.sin(t * 53)]
  const aimJitter = look && motion && (horrorMood || (isHaunted(g.level) && !g.mop))
    ? spook * (1.8 * Math.sin(t * 17.5) + 1.1 * Math.cos(t * 29))
    : 0
  const grip = [-4.5 + aimJitter * 0.45, -dimsOf(g.level).oy * 100 + 1.5 + aimJitter]
  const backFoot = need || slip || skid
      ? [-41 + need * 3.5 + quiver * 1.4 - slip * 14, -10 - (need ? 9 * Math.max(0, Math.sin(t * (need > 1 ? 17 : 8))) : 0)]
      : panic
      ? [-41 + panic * (wiggle * 11 - 3), -10 - panic * (4 + 22 * hopB)]
      : [-41, -10],
    frontFoot = need || slip || skid
      ? [9 - need * 3 - quiver * 1.2 + slip * 34 + skid, -10 - (need ? 9 * Math.max(0, -Math.sin(t * (need > 1 ? 17 : 8))) : 0) - slip * 20]
      : panic
      ? [9 + balance * 1.6 + panic * (11 - wiggle * 11), -10 - panic * (6 + 24 * hopA)]
      : [9 + balance * 1.6, -10]
  frontFoot[0] += footing * 7
  const drinking =
    g.drinkAnim > 0 && motion
      ? Math.sin(clamp((0.9 - g.drinkAnim) / 0.9, 0, 1) * Math.PI)
      : 0
  const baseHand = [grip[0] + 0.5, grip[1] - 5]
  const mouthTarget = [head[0] + 24 * body.head, head[1] + 15 * body.head]
  const reach = (body.far[0] + body.far[1]) / 63 // how far the free arm's gestures go
  let farHand = [
    baseHand[0] + (mouthTarget[0] - baseHand[0]) * drinking,
    baseHand[1] + (mouthTarget[1] - baseHand[1]) * drinking,
  ]
  if (g.level.rope) {
    // Free arm held out behind and up like a balance pole, flapping with the wobble.
    const out = [farShoulderOf(shoulders)[0] + (balance * 6 - 54) * reach, farShoulderOf(shoulders)[1] - (20 + balance * 14) * reach]
    farHand = [farHand[0] + (out[0] - farHand[0]) * (1 - drinking), farHand[1] + (out[1] - farHand[1]) * (1 - drinking)]
  }
  if (pestFear && motion && !drinking) {
    const waveHand = [
      shoulders[0] + (18 + 10 * Math.sin(t * 28)) * reach,
      shoulders[1] - (24 - 8 * Math.cos(t * 24)) * reach,
    ]
    farHand = [
      farHand[0] + (waveHand[0] - farHand[0]) * pestFear,
      farHand[1] + (waveHand[1] - farHand[1]) * pestFear,
    ]
  }
  if (panic) {
    const flailHand = [
      shoulders[0] + (22 + 16 * Math.sin(t * 34)) * reach,
      shoulders[1] - (28 - 14 * Math.cos(t * 29)) * reach,
    ]
    const k = panic * (1 - drinking)
    farHand = [farHand[0] + (flailHand[0] - farHand[0]) * k, farHand[1] + (flailHand[1] - farHand[1]) * k]
  }
  if (cough || fall) {
    // He covers his mouth in the ash, or throws his free arm out to catch himself.
    const hand = cough ? mouthTarget : [shoulders[0] + 34, shoulders[1] - 43]
    const k = (cough || fall) * (1 - drinking)
    farHand = [farHand[0] + (hand[0] - farHand[0]) * k, farHand[1] + (hand[1] - farHand[1]) * k]
  }
  const elbow = joint(shoulders, grip, ...body.arm, -1)
  const backKnee = joint(hip, backFoot, body.thigh, body.shin, 1),
    frontKnee = joint(hip, frontFoot, body.thigh, body.shin + 0.5 * body.odd, 1)
  backKnee[0] += knock
  frontKnee[0] -= knock
  const farShoulder = farShoulderOf(shoulders)
  let mood = g.confident ? 'smug' : 'focused'
  if (zone) mood = zone
  else if (g.endMood) mood = g.endMood
  else if (ear) mood = 'eavesdrop'
  else if (g.time < g.soaked || slip) mood = 'shocked'
  else if (cough || urge(g.level) >= 2) mood = 'strained'
  else if (g.silent && !g.silent.outcome && (g.silent.lit || !g.firing)) mood = g.silent.lit ? 'shocked' : 'holding'
  else if (holding) mood = 'holding'
  else if (g.bossState?.looking || g.pestBlocked || eye > 0.5 || racing > 0.65 || haunt?.phase === 'lunge' || (horrorMood && ['face', 'near'].includes(haunt?.phase))) mood = 'shocked'
  else if (drinking > 0.15) mood = 'drinking'
  else if (stiff > 0.5) mood = 'nervous'
  // No joke face while the haunted room has him.
  else if (spook || haunt?.phase === 'near' || (haunt?.act && haunt.act !== 'smile')) mood = 'nervous'
  else if (g.time < (g.emoteUntil || 0) && g.emote) mood = g.emote
  else if (brews.includes('ice')) mood = 'shivering'
  else if (brews.includes('chilli')) mood = 'sweating'
  else if (brews.includes('energy')) mood = 'super_saiyan'
  else if (g.level.nerves ? racing > 0.3 : scared) mood = 'nervous'
  else if (g.firing) mood = g.stamina < 30 ? 'strained' : g.power >= 95 ? 'super_saiyan' : 'firing'
  else if (g.angle < -25 || g.angle > 115) mood = 'side_eye'
  else if (drunk) mood = 'drunk'
  else if (weather === 'cold' || weather === 'snow') mood = 'shivering'
  else if (weather === 'heat' || weather === 'humid') mood = 'sweating'
  else if (weather === 'sandstorm' || weather === 'rain') mood = 'squinting'
  else if (weather === 'fog') mood = 'peering'
  else if (weather === 'wind' || weather === 'storm') mood = 'bracing'
  return {
    outfit: g.level.outfit, cough,
    shotAngle: g.level.ash || g.level.wetGround || g.level.drunk || g.level.brew || g.level.fright || g.level.club || officeSway(g.level, t) ? effectiveShot(g.angle, g.power, g.stamina, g.level, t, 0, g.activeSwayScale).angle : null,
    hip,
    shoulders,
    head,
    grip,
    elbow,
    backFoot,
    frontFoot,
    backKnee,
    frontKnee,
    headScale: body.head,
    thick: body.thick,
    farShoulder,
    farHand,
    farElbow: joint(farShoulder, farHand, ...body.far, 1),
    zone,
    mood,
    weather,
    shiver,
    drinking,
    evolution: g.evolution || { level: 1, id: 'rookie', bulk: 0.86 },
    drinkInfo: g.lastDrink || null,
    stains: g.selfStains,
    drunk,
    nod:
      loll +
      panic * ((zone === 'head' ? -0.27 : 0.24) + 0.22 * Math.sin(t * 42)) -
      aim * 0.1 -
      (g.confident ? 0.07 : 0) + // chin up
      breath * 0.009 +
      recoil * 0.055 +
      shiver * 0.8 -
      drinking * 0.24 +
      tremor * 0.012,
    blink: motion && (t % 4.13 > 3.97 || (t % 9.2 > 4.17 && t % 9.2 < 4.25)),
    wind: clamp(windAt(g.level, t) * 0.16, -1.1, 1.1) + recoil * 0.55,
    rope: !!g.level.rope,
    balance,
    firing: g.firing,
    eavesdrop: ear,
    holding,
  }
}

// Each foot holds its world X during stance, then advances during swing.
function walkingFoot(offset, phase, frame, aspect) {
  const { stride, distance } = frame
  if (!distance) return [offset, -10 - frame.lift]
  // The same gait in either direction: puddles can lie behind the stickman.
  const dir = Math.sign(distance), span = Math.abs(distance), done = Math.abs(stride)
  const length = span / Math.ceil(span / 0.59)
  const cycle = done / length + phase
  const swing = clamp((cycle % 1 - 0.50) * 2, 0, 1)
  const eased = swing * swing * (3 - 2 * swing)
  const traveled = clamp((Math.floor(cycle) - phase + eased) * length, 0, span)
  const lift = traveled > 0 && traveled < span ? 16 * Math.sin(Math.PI * swing) : 0
  return [offset + dir * (traveled - done) * 100 / aspect, -10 - lift]
}

export function cleaningPose(g, t) {
  const p = pose(g, t)
  const frame = mopPose(g)
  const aspect = g.aspect || 1
  const bend = frame.crouch
  const reach = clamp((frame.tipX - frame.x) / aspect, 0.25, 1.4)
  const shift = bend * (6 + 15 * reach)
  const body = bodyOf(g.level)
  const hip = [-15 + shift * 0.55, body.hip + 8 + 16 * bend + frame.lift * 0.38]
  const shoulders = [-14 + shift + frame.lean * 10, hip[1] - body.torso + 4 + 10 * bend]
  const head = [shoulders[0] + (6 + 5 * bend) * body.head, shoulders[1] - body.neck + 5 * bend]
  const backFoot = walkingFoot(-32, 0, frame, aspect)
  const frontFoot = walkingFoot(18, 0.5, frame, aspect)
  const farShoulder = farShoulderOf(shoulders)
  const brush = [(frame.tipX - frame.x) * 100 / aspect, -frame.tipY * 100 - 4]
  // A rigid shaft. Both wrists are sampled along the same line.
  const shaftAngle = Math.atan2(shoulders[0] - brush[0], brush[1] - shoulders[1])
  const gripAt = (length) => [brush[0] + Math.sin(shaftAngle) * length,
    brush[1] - Math.cos(shaftAngle) * length]
  const grip = gripAt(105)
  const farHand = gripAt(85)
  const handle = gripAt(122)
  return {
    ...p, hip, shoulders, head, grip, farHand, farShoulder, backFoot, frontFoot,
    backKnee: joint(hip, backFoot, body.thigh, body.shin, 1),
    frontKnee: joint(hip, frontFoot, body.thigh, body.shin + 0.5 * body.odd, 1),
    elbow: joint(shoulders, grip, ...body.arm, -1),
    farElbow: joint(farShoulder, farHand, ...body.far, 1),
    mood: 'sad', nod: 0.15 + bend * 0.22, rope: false,
    mop: { ...frame, brush, handle },
  }
}

// Work in the same projected coordinates as the joints. Each capsule is a
// line segment plus a radius. At 120 Hz the samples are at most 3.3 cm apart.
export function bodyCollider(g) {
  const fixed = g.level.silent || g.level.fixed
  const p = pose(g, g.time, fixed ? false : g.motion, false)
  const aspect = fixed ? 1 : g.aspect
  const o = originOf(g.level, g.time),
    stand = standY(g.level),
    outlet = dimsOf(g.level).oy * 100
  const zones = [
    ['head', p.head, p.head, 33 * p.headScale],
    ['body', p.head, p.shoulders, 7 * p.thick],
    ['body', p.shoulders, p.hip, 10 * p.thick],
    ['body', p.farShoulder, p.farElbow, 6 * p.thick],
    ['body', p.shoulders, p.elbow, 6 * p.thick],
    ['body', p.elbow, p.grip, 6 * p.thick],
    ['body', p.farElbow, p.farHand, 5.8 * p.thick],
  ]
  for (const [knee, foot] of [
    [p.frontKnee, p.frontFoot],
    [p.backKnee, p.backFoot],
  ]) {
    zones.push(
      ['leg', p.hip, knee, 7 * p.thick],
      ['leg', knee, foot, 7 * p.thick],
      ['leg', foot, [foot[0] + 14 * p.thick, foot[1] + 4], 8 * p.thick],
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
      if (cx * cx + (cy + outlet) ** 2 < 13.5 ** 2 || cx > 35) continue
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
