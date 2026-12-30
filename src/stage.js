import { landscapeFx, cabinFx } from './wildart.js'
import { wrapSpeech } from './wrap.js'
import { t } from './i18n.js'
import { TANK, WIDTH, ORIGIN, REAL_M, MAX_TARGET_SCALE, targetX, predict, clamp, bowlScale, originOf, standY, bumperTop, dimsOf } from './physics.js'
import { MOP_RETURN_TIME, MOP_PASSES } from './mop.js'
import { brushes, stops } from './paint.js'
import { runner } from './runner.js'
import { clampZoom } from './zoom.js'
import { arcadeProjection, arenaWidth } from './camera.js'
import { pose, cleaningPose } from './rig.js'
import { paintRoom, sunlight, foregroundWeather, contact, weatherTint } from './room.js'
import { drawBumpers, obstruction } from './bumpers.js'
import { drawRope } from './circus.js'
import { floorWater, aim, stream, films } from './water.js'
import { levelFixture } from './fixtures.js'
import { fixtureSprite } from './fixtureart.js'
import { toiletSprite, hasPicture } from './toilets.js'
import { drawBoss, figureBox, bulbRadius, bulbBeside, spans, sparkle } from './bossart.js'
import { personOf, roleOf, IDEAD, VISIT_BLOCK, IT_SILENCE, IT_STEP } from './boss.js'
import { paintRestroom, drawRestroom } from './bossroom.js'
import { onPicture, sceneNames, picture } from './scenes.js'
import { scene, urinalOf } from './urinal.js'
import { drawDog } from './dogart.js'
import { drawGossipers, drawWhisper, drawPerk, drawSnake, drawSnakeLine } from './officeart.js'
import { isOfficePlace } from './office.js'
import { clubDizzy } from './club.js'
import { drawClubBack, drawClubFront } from './clubart.js'
import { gradeMood, drawMood, shadeAlpha } from './moods.js'
import { drawPests, pestPreviewTime } from './pests.js'
import { drawGhostBehind, drawGhostLunge } from './ghost.js'
import { drawScareBehind, drawScareFront, drawScareColour, drawSmile } from './scares.js'
import { quakeState, lidState, gloomAlpha } from './hazards.js'
import { hauntAt, actNear, shadowGone } from './haunt.js'
import { shakeOffset, drawLid, drawGhost, drawQuakeProps, paintGloom } from './hazardart.js'
import { drawCabin, drawSpecialsBack, drawSpecialsFront } from './trialart.js'
import { drawSilentRoom, drawSilentFront, drawSilentBowl, drawGuide, silentSpan, SILENT_HEIGHT } from './silentart.js'
import { FONT } from './fonts.js'
import { RENDER_QUALITY, renderDpr } from './render-quality.js'
import { aimForecaster } from './aim-forecast.js'

const canvas = document.querySelector('#scene')
const atlas = document.querySelector('#rooms')
const room = document.querySelector('#sky')
const upright = document.querySelector('#portrait')
const bowl = document.querySelector('#bowl')
const family = document.querySelector('#silentFamily')
const deck = document.querySelector('.deck')
// Top HUD row (logo, score/goal pill, tools): the scene is framed below its bottom edge.
const banner = document.querySelector('header')
const envHud = document.querySelector('#env-hud') || document.querySelector('#wind')
const backdrop = document.querySelector('#backdrop')
const gloom = document.querySelector('#gloom')
const moodShade = document.querySelector('#moodshade')
// The scene canvas is transparent: the static room lives on its own layer beneath it,
// so no full-screen background blit happens per frame.
const c = canvas.getContext('2d')
const b = brushes(c)
function layer(w, h) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  return el.getContext('2d')
}
const background = backdrop.getContext('2d')
const darkness = gloom.getContext('2d')
const body = layer(620, 600)
const mopBody = layer(1000, 650)
const projection = layer(160, 160)
const softened = layer(160, 160)
const tiny = layer(56, 56)
const bodyBrush = brushes(body)
const mopBodyBrush = brushes(mopBody)
let w,
  h,
  dpr,
  baseX,
  baseY,
  baseAspect,
  cameraWidth,
  ground,
  roomAbove,
  zoom = 1,
  userZoom = 1,
  zoomMode = 'fit',
  reserve = 0,
  qualityTier = 0,
  plateDpr,
  sizedAt = 0
let safeTop = 0
// ... and lower while the banner is up: nothing is drawn under it.
let ceiling = 0
const toast = document.querySelector('#realityBanner')
let lastGame
let attract = null
// While a replay is on, the stage is not the screen but a small upright film set (see openStudio).
let studio = null
export function getZoom() {
  return { mode: zoomMode, factor: userZoom, percent: Math.round(userZoom * 100) }
}
// The player's own zoom, which a replay leaves aside.
const framing = () => (studio ? 1 : userZoom)
export function setZoom(action) {
  if (action === 'in') {
    userZoom = clamp(Math.round((userZoom + 0.15) * 100) / 100, 0.6, 1.5)
    zoomMode = 'manual'
  } else if (action === 'out') {
    userZoom = clamp(Math.round((userZoom - 0.15) * 100) / 100, 0.6, 1.5)
    zoomMode = 'manual'
  } else if (typeof action === 'object') {
    if (Number.isFinite(action?.factor)) {
      userZoom = clampZoom(action.factor)
      zoomMode = 'manual'
    }
  } else {
    userZoom = 1
    zoomMode = 'fit'
  }
  return getZoom()
}
let paintedRestroom, paintedMood, paintedOfficeScale
function changeRoom(index, level = lastGame?.level, titleFrame, officeScale) {
  paintedRestroom = null
  paintedOfficeScale = officeScale
  paintRoom(background, index ? atlas : h > w * 1.19 ? upright : room, w, h, titleFrame?.ground ?? ground, officeScale ?? titleFrame?.sy ?? baseY, index)
  // Rain, snow, storm and humidity darken or veil the room once, on the static layer.
  if (!level?.space) weatherTint(background, w, h, level?.weather)
  gradeMood(background, w, h, level?.mood, level?.room)
  paintedMood = level?.mood
  if (moodShade) moodShade.hidden = level?.mood !== 'horror'
  gloom.hidden = !level?.ghost
  if (level?.ghost) {
    // Soft darkness needs no detail: a third of the CSS size is plenty.
    gloom.width = Math.max(1, Math.round(w / 3))
    gloom.height = Math.max(1, Math.round(h / 3))
    darkness.setTransform(gloom.width / w, 0, 0, gloom.height / h, 0, 0)
    paintGloom(darkness, w, h, Math.round(ground - baseY * 0.6))
  }
}
function resizeScene(nextDpr) {
  dpr = nextDpr
  sizedAt = performance.now()
  canvas.width = Math.max(1, Math.round(w * dpr))
  canvas.height = Math.max(1, Math.round(h * dpr))
}
// Re-measure the stage. The backing stores are only reallocated when the pixel size
// changes, and the room is only repainted when its inputs (size, dpr, ground) change.
// Warning chips update the overlay measurements without resizing the camera.
function resize(repaint = false) {
  const nextW = studio?.w || canvas.clientWidth
  const nextH = studio?.h || canvas.clientHeight
  if (!nextW || !nextH) return
  const deviceDpr = window.devicePixelRatio || 1
  const quality = RENDER_QUALITY[qualityTier]
  const nextDpr = studio?.dpr || renderDpr(nextW, nextH, deviceDpr, quality.dpr, quality.pixels)
  const nextPlateDpr = studio?.dpr || renderDpr(nextW, nextH, deviceDpr, 2, 3_000_000)
  measureControls()
  const meterTop = studio ? nextH * 0.9 : deck.getBoundingClientRect().top
  const bannerBottom = studio ? nextH * 0.2 : banner.getBoundingClientRect().bottom
  const nextGround = Math.max(1, Math.round(meterTop - clamp(nextH * 0.017, 4, 20)))
  roomAbove = Math.max(1, nextGround - bannerBottom - 12)
  const signs = studio ? null : envHud?.getBoundingClientRect()
  const signsStyle = signs && getComputedStyle(envHud)
  // Reserve a stable strip even while a warning chip is hidden or wraps onto a new line.
  const signsHeight = signsStyle ? Math.max(parseFloat(signsStyle.getPropertyValue('--camera-hud-reserve')) || 0,
    parseFloat(signsStyle.minHeight) || 0) : 0
  reserve = signs ? clamp(signs.top + signsHeight - bannerBottom, 0, roomAbove - 1) : 0
  if (studio) safeTop = bannerBottom + 4
  const viewportChanged = nextW !== w || nextH !== h
  const sized = nextDpr !== dpr || viewportChanged
  const plateSized = nextPlateDpr !== plateDpr || viewportChanged
  const regrounded = nextGround !== ground
  plateDpr = nextPlateDpr
  w = nextW
  h = nextH
  cameraWidth = arenaWidth(w, h)
  ground = nextGround
  if (sized) resizeScene(nextDpr)
  if (plateSized) {
    background.canvas.width = Math.max(1, Math.round(w * plateDpr))
    background.canvas.height = Math.max(1, Math.round(h * plateDpr))
    background.setTransform(plateDpr, 0, 0, plateDpr, 0, 0)
  }
  proportions()
  const shown = attract?.game || lastGame
  const before = attract?.frame
  if (attract) attract.frame = measureAttract()
  const frame = attract?.frame
  const repaintRoom = plateSized || repaint || (frame ? frame.ground !== before?.ground || frame.sy !== before?.sy : regrounded)
  if (shown) return draw(shown, repaintRoom)
  else if (repaintRoom) changeRoom(0)
}
function proportions() {
  const { x, y, aspect } = arcadeProjection(w, h, ground)
  baseX = x
  baseY = y
  baseAspect = aspect
  if (!studio) return
  // The turn keeps the proportions it was played in: the drops were flown in them.
  baseY = Math.min(baseX * studio.aspect, ground / 3.84)
  baseX = baseY / studio.aspect
}
// Coalesce viewport, control deck and room image changes into one measurement per frame.
let pending = 0,
  pendingRepaint = false
function scheduleResize(repaint = false) {
  if (repaint) pendingRepaint = true
  if (pending) return
  pending = requestAnimationFrame(() => {
    const r = pendingRepaint
    pending = 0
    pendingRepaint = false
    resize(r)
  })
}
const observer = new ResizeObserver(() => scheduleResize())
for (const el of [canvas, deck, banner]) observer.observe(el)
window.addEventListener('resize', () => scheduleResize())

const attractObserver = new ResizeObserver(() => scheduleResize())
function measureAttract() {
  const { game, top, play } = attract
  const fieldTop = canvas.closest('#field').getBoundingClientRect().top
  const playTop = play.getBoundingClientRect().top - fieldTop
  const clearTop = top.getBoundingClientRect().bottom - fieldTop + clamp(h * 0.014, 6, 12)
  const floor = Math.round(clamp(playTop - clamp(h * 0.035, 12, 24), 1, h))
  const runnerX = originOf(game.level).x
  const gap = game.level.x - runnerX
  const wide = (w * 0.86) / (gap + 2.65)
  const sy = Math.min(Math.max(1, floor - clearTop) / 3.08, wide * 2.05)
  // The runner and his ribbon scale uniformly with sy. The classic bowl extends
  // 1.1 scaled units right of its opening, with width capped by bowlScale.
  const runnerOverhang = sy * 1.2
  const bowlOverhang = 1.1
  const side = Math.min(w * 0.045, 32)
  const sx = Math.min(wide, sy / 0.84, (w - 2 * side - runnerOverhang) / (gap + bowlOverhang * MAX_TARGET_SCALE))
  game.level.scale = bowlScale(sy / sx, game.level)
  const span = runnerOverhang + (gap + bowlOverhang * game.level.scale) * sx
  const anchor = (w - span) / 2 + runnerOverhang
  const X = (x) => anchor + (x - runnerX) * sx,
    Y = (y) => floor - y * sy
  return { w, h, ground: floor, sx, sy, u: sy, X, Y }
}
export function openAttractStage(game) {
  const gate = document.querySelector('#accountGate')
  const top = gate.querySelector('.gate-top')
  const play = gate.querySelector('.gate-play')
  attract = { game, top, play, previous: lastGame }
  lastGame = game
  for (const el of [gate, top, play, play.closest('.gate-sheet')]) if (el) attractObserver.observe(el)
  resize(true)
}
export function closeAttractStage() {
  attractObserver.disconnect()
  lastGame = attract.previous
  attract = null
  resize(true)
}

// The controls lying over the scene, in canvas pixels: no bubble goes under them. They are read from
// layout only when the stage resizes or one of them comes, goes or changes size.
let controls = []
const controlEls = document.querySelectorAll('#srBadge, #runBadge, .stat.goal, #ranking, #sound, #hold, #pause, #lang, #zoom, #env-hud > *')
function measureControls() {
  if (studio) return (controls = [])
  safeTop = Math.max(banner.getBoundingClientRect().bottom, envHud?.getBoundingClientRect().bottom ?? 0) + 4
  // The field, not the canvas: the canvas is slid up while a result sheet is open.
  const o = canvas.closest('#field').getBoundingClientRect()
  controls = [...controlEls]
    .map((el) => el.getBoundingClientRect())
    .filter((r) => r.width && r.height)
    .map((r) => [r.left - o.left, r.top - o.top, r.right - o.left, r.bottom - o.top])
}
const controlObserver = new ResizeObserver(measureControls)
for (const el of [canvas, envHud, ...controlEls]) if (el) controlObserver.observe(el)
for (const el of [room, atlas, upright, bowl, family, ...document.querySelectorAll('img[id^="wc-"]')]) el.addEventListener('load', () => scheduleResize(true))
onPicture((name) => lastGame && sceneNames(lastGame.level).includes(name) && scheduleResize(true))
document.fonts.ready.then(() => resize())
resize()
export function resizedAt() {
  return sizedAt
}
export function setRenderQuality(tier) {
  if (tier === qualityTier) return
  qualityTier = tier
  if (!studio && w && h) {
    const { dpr: cap, pixels } = RENDER_QUALITY[tier]
    const nextDpr = renderDpr(w, h, window.devicePixelRatio || 1, cap, pixels)
    if (nextDpr !== dpr) resizeScene(nextDpr)
  }
}
const currentQuality = () => RENDER_QUALITY[studio ? 0 : qualityTier]
export function worldScale() {
  return baseX
}

// Reality Check: the camera moves in on a life-size room. Frame the man and the toilet, and push in
// a little further on the rim during a near miss.
let nearBlend = 0
function realMetrics(g) {
  const left = originOf(g.level, 0).x - 1.25,
    right = g.level.x + 1,
    peak = 2.22 // his head and a little air; a very high lob may pass behind the read-outs
  const fit = clamp(Math.min(cameraWidth / (baseX * (right - left)), (roomAbove - reserve) / (baseY * peak)), 0.46, 2.6)
  nearBlend = g.motion ? nearBlend + ((g.slowmo ? 1 : 0) - nearBlend) * 0.14 : 0
  if (nearBlend < 0.001) nearBlend = 0
  zoom = fit * framing() * (1 + 0.28 * nearBlend)
  const sx = baseX * zoom,
    sy = baseY * zoom
  const rimX = targetX(g.level, g.time),
    centre = (left + right) / 2 + (rimX - (left + right) / 2) * 0.55 * nearBlend
  const X = (x) => w * 0.5 + (x - centre) * sx,
    Y = (y) => ground - y * sy
  return { w, h, ground, sx, sy, u: sy, X, Y }
}

const stageBase = () => [baseX, baseY]
// Boss stages: the whole men's room, with the door in the middle. A near miss pushes in on the drain,
// never so far that the painted room would show its edge.
// The campaign stands back so he is about as big as elsewhere; further than 0.55 bares the room's edge.
const ROOM_FIT = 0.72,
  ROOM_FIT_MIN = 0.55
function urinalMetrics(g) {
  const room = scene(g.level, ORIGIN.x, REAL_M)
  const left = room.wallLeft - 0.15,
    right = room.wallRight + 0.15,
    peak = 2.34
  // A trial's men's room keeps one scale both ways too.
  const even = Math.min(cameraWidth / (right - left), (roomAbove - reserve) / peak)
  const [baseX, baseY] = g.level.fixed ? [even, even] : stageBase()
  const fit = clamp(Math.min(cameraWidth / (baseX * (right - left)), (roomAbove - reserve) / (baseY * peak)), 0.46, 2.6)
  nearBlend = g.motion ? nearBlend + ((g.slowmo ? 1 : 0) - nearBlend) * 0.14 : 0
  if (nearBlend < 0.001) nearBlend = 0
  const still = fit * (g.level.fixed ? framing() : Math.max(ROOM_FIT_MIN, ROOM_FIT * framing())),
    push = 1 + 0.08 * nearBlend
  zoom = still * push
  const sx = baseX * zoom,
    sy = baseY * zoom
  const centre = room.door + Math.min((g.level.x - room.door) * 0.55 * nearBlend, ((push - 1) * cameraWidth) / 2 / sx)
  const X = (x) => w * 0.5 + (x - centre) * sx,
    Y = (y) => ground - y * sy
  // The camera at rest, which the static layer is painted for.
  const x0 = (x) => w * 0.5 + (x - room.door) * baseX * still,
    y0 = (y) => ground - y * baseY * still
  const rest = { w, h, ground, sx: baseX * still, sy: baseY * still, u: baseY * still, X: x0, Y: y0 }
  // The campaign draws its water as thick as on a plain stage on this screen, however near the camera is.
  const jet = g.level.fixed
    ? undefined
    : 0.9 * baseY * clamp((roomAbove - reserve) / (baseY * 2.97), 0.46, 1) * framing() * push
  return { w, h, ground, sx, sy, u: sy, jet, X, Y, rest, push, shift: (centre - room.door) * sx }
}

// The men's room is painted once on the static layer; a near-miss push-in just scales that layer.
function restroom(m, g) {
  const { rest } = m
  const { level } = g
  const { variant, look } = level.boss
  const { urinal, x, drain, scale, mood } = level
  const last = paintedRestroom
  if (!last || last.variant !== variant || last.look !== look || last.urinal !== urinal ||
    last.x !== x || last.drain !== drain || last.scale !== scale || last.mood !== mood ||
    last.ground !== ground || last.sx !== rest.sx || last.sy !== rest.sy) {
    const grade = (c) => gradeMood(c, w, h, mood, look, true)
    paintedRestroom = paintRestroom(background, rest, level, grade)
      ? { variant, look, urinal, x, drain, scale, mood, ground, sx: rest.sx, sy: rest.sy }
      : null
  }
  const transform = m.push > 1
    ? `matrix(${m.push}, 0, 0, ${m.push}, ${w / 2 - (w / 2) * m.push - m.shift}, ${ground * (1 - m.push)})`
    : ''
  const origin = transform ? '0 0' : ''
  if (backdrop.style.transformOrigin !== origin) backdrop.style.transformOrigin = origin
  if (backdrop.style.transform !== transform) backdrop.style.transform = transform
}

// 3 AM: one scale both ways, so the picture is the collision geometry on every screen.
function silentMetrics(g) {
  const [left, right] = silentSpan(g.level)
  zoom = framing()
  // On its side the chips sit left of the room, not over it.
  const s = Math.min(cameraWidth / (right - left), (roomAbove - (w > h ? 0 : reserve)) / SILENT_HEIGHT) * framing()
  const X = (x) => w * 0.5 + (x - (left + right) / 2) * s,
    Y = (y) => ground - y * s
  return { w, h, ground, sx: s, sy: s, u: s, X, Y }
}

// A trial's room, seen whole at one scale both ways, for the same reason. `view`: [left, right, height].
function fixedMetrics(g) {
  const [left, right, height] = g.level.view
  const s = Math.min(cameraWidth / (right - left), (roomAbove - reserve) / height) * framing()
  zoom = framing()
  const X = (x) => w * 0.5 + (x - (left + right) / 2) * s,
    Y = (y) => ground - y * s
  return { w, h, ground, sx: s, sy: s, u: s, X, Y }
}

function metrics(g) {
  if (g.level.silent) return silentMetrics(g)
  if (g.level.fixed && !g.level.urinal) return fixedMetrics(g)
  if (g.level.urinal) return urinalMetrics(g)
  if (g.level.reality) return realMetrics(g)
  // Static camera framing based strictly on stage geometry so dragging sliders
  // or firing never shifts or pumps the scene.
  let stagePeak = 2.85
  if (g.level.lift) stagePeak = Math.max(stagePeak, g.level.lift + 2.15)
  const fixture = levelFixture(g.level)
  if (fixture) stagePeak = Math.max(stagePeak, (g.level.lift || 0) + fixture.top + 0.75)
  if (g.level.wall) stagePeak = Math.max(stagePeak, g.level.wall[1] + 0.65)
  if (g.level.bumpers) {
    for (const bm of g.level.bumpers) stagePeak = Math.max(stagePeak, bumperTop(bm) + 0.35)
  }
  // Tightrope: the raised stickman (head about 1.9 m above the wire) must stay in frame.
  if (g.level.rope) stagePeak = Math.max(stagePeak, standY(g.level) + 2.1)
  const hudReserve = reserve + (g.level.rope ? 18 : 0)
  const fitScale = clamp((roomAbove - hudReserve) / (baseY * (stagePeak + 0.12)), 0.46, 1)
  const targetZoom = fitScale * framing()
  zoom = lastGame === g && g.motion ? zoom + (targetZoom - zoom) * 0.22 : targetZoom
  if (Math.abs(zoom - targetZoom) < 0.001) zoom = targetZoom
  const sx = baseX * zoom,
    sy = baseY * zoom
  const X = (x) => w * 0.5 + (x - WIDTH * 0.5) * sx,
    Y = (y) => ground - y * sy
  return { w, h, ground, sx, sy, u: sy, targetU: baseY * targetZoom, X, Y }
}

// The floor is satin stone. Reflections lose definition with distance.
// Composite on a small surface to keep the soft shadows inexpensive at high DPI.
const mirrorFade = stops(projection.createLinearGradient(0, 0, 0, 160), [
  [0, '#0000'],
  [0.38, '#0000'],
  [0.59, '#0002'],
  [0.76, '#0006'],
  [0.95, '#000f'],
  [1, '#000f'],
])
function floorLight(image, x, y, width, height, foot, light, shade, reflection) {
  const s = projection
  // Soft edges without a per-frame CSS blur filter: shrink twice, then let the
  // bilinear upscale smear the silhouette.
  s.clearRect(0, 0, 160, 160)
  s.drawImage(image, 0, 0, 160, 160)
  tiny.clearRect(0, 0, 56, 56)
  tiny.drawImage(s.canvas, 0, 0, 56, 56)
  softened.clearRect(0, 0, 160, 160)
  softened.drawImage(tiny.canvas, 0, 0, 160, 160)
  s.clearRect(0, 0, 160, 160)
  s.drawImage(softened.canvas, 0, 0)
  s.globalCompositeOperation = 'source-in'
  s.fillStyle = '#201809'
  s.fillRect(0, 0, 160, 160)
  s.globalCompositeOperation = 'source-over'
  c.save()
  c.translate(x, foot)
  c.transform(1, 0, -0.71, -0.125, 0, 0)
  c.globalAlpha = shade
  c.drawImage(s.canvas, 0, y - foot, width, height)
  c.restore()
  if (!reflection) return
  s.clearRect(0, 0, 160, 160)
  s.drawImage(softened.canvas, 0, 0)
  s.globalCompositeOperation = 'destination-in'
  s.fillStyle = mirrorFade
  s.fillRect(0, 0, 160, 160)
  s.globalCompositeOperation = 'source-over'
  c.save()
  c.translate(x, foot)
  c.scale(1, -0.83)
  c.globalAlpha = light
  c.drawImage(s.canvas, 0, y - foot, width, height)
  c.restore()
}
let contactSprite
function stageContact(x, y, rx, ry, strength) {
  if (studio) return contact(b, x, y, rx, ry, strength)
  if (!contactSprite) {
    const sprite = layer(96, 96)
    contact(brushes(sprite), 48, 48, 48, 48, 1)
    contactSprite = sprite.canvas
  }
  const alpha = c.globalAlpha
  c.globalAlpha = alpha * strength
  c.drawImage(contactSprite, x - rx, y - ry, 2 * rx, 2 * ry)
  c.globalAlpha = alpha
}
function drawActor(m, g, t, p, actorTime, bare, quality) {
  const { X, Y, u } = m
  const layer = p.mop ? mopBody : body
  const top = layer.canvas.height / 2.5
  const width = layer.canvas.width / 2.5
  layer.setTransform(2.5, 0, 0, 2.5, 500, layer.canvas.height)
  layer.clearRect(-200, -top, width, top)
  runner(p.mop ? mopBodyBrush : bodyBrush, p, t)
  const stand = p.mop?.y ?? standY(g.level)
  const x = X(p.mop?.x ?? originOf(g.level, actorTime).x)
  const foot = Y(stand)
  const factor = u / 100
  const left = x - factor * 200
  const high = factor * top
  const wide = factor * width
  const y = foot - high
  if (stand) {
    // Far above the floor: no mirror image, only a faint soft shadow down on the tiles.
    stageContact(x - u * 0.1, Y(0), u * 0.8, u * 0.07, 0.2 * (1 - bare))
  } else {
    // Nothing at all under him once his shadow has walked off.
    if (bare < 1) {
      const shadow = 1 - bare
      if (quality.projectedShadows) floorLight(layer.canvas, left, y, wide, high, foot, 0.25 * shadow, 0.27 * shadow, quality.reflections)
      stageContact(x - u * 0.1, foot, u * 0.69, u * 0.085, 0.43 * shadow)
      if (quality.projectedShadows) {
        const [bx, by] = p.backFoot
        const [fx, fy] = p.frontFoot
        stageContact(x + (bx + 6) * factor, foot, factor * 23, factor * 4, Math.min(0.85, 8.5 / -by) * shadow)
        stageContact(x + (fx + 6) * factor, foot, factor * 23, factor * 4, Math.min(0.85, 8.5 / -fy) * shadow)
      }
    }
  }
  c.drawImage(layer.canvas, left, y, wide, high)
}
// A comic speech bubble whose tail points down at (anchorX, anchorY). `lane` = [from, to] keeps it in
// that part of the screen.
// `timer` (0..1 left) draws a bar under the text for the seconds he is costing.
// With `right`, it must stay left of that, centred on the speaker: false if the text will not fit there.
// A `whisper` (the horror mood) is italic in a dashed bubble.
function drawBubble(b, m, g, speech, anchorX, anchorY, fill = '#fffffff2', timer = 0, right = 0, whisper = false) {
  const { text, until, started = 0 } = speech
  const age = g.talk - started
  const remain = until - g.talk
  const alpha = clamp(Math.min(age / 0.16, remain / 0.32), 0, 1)
  if (alpha <= 0.02) return true
  const { u, w } = m
  let [from, to] = [8, right ? Math.min(w - 8, right) : w - 8]
  if (right && to - from < 130) return false
  // His remarks are small; what a boss or visitor says matters, so it is a size up.
  const phone = w < 700 || m.h < 500
  let fontSize = (phone ? 12 : Math.round(clamp(u * 0.105, 13, 14))) + (speech === g.ask ? 1 : 0)
  c.save()
  c.globalAlpha = alpha
  c.font = `${whisper ? 'italic ' : ''}700 ${fontSize}px ${FONT}`
  // The narrowest screens, and a column of four (the IT man), are set tighter to fit over a head.
  const tight = w < 360 || text.split('\n').length > 2
  const padX = 9,
    padY = tight ? 4 : 5
  const measure = (s) => c.measureText(s).width
  let lines = text.split('\n')
  const wrap = (width) => lines.flatMap((line) => wrapSpeech(line, width - padX * 2, measure))
  let room = Math.min(to - from, phone ? 244 : 280),
    rows = wrap(room)
  // At most three lines (the IT man's four are four): widen the bubble instead.
  while (rows.length > Math.max(3, text.split('\n').length) && room < to - from) {
    room = Math.min(to - from, room + 24)
    rows = wrap(room)
  }
  let lineH = fontSize + (tight ? 2 : 3)
  let bw, bh, above
  const size = () => {
    bw = Math.min(to - from, Math.max(...rows.map((r) => measure(r))) + padX * 2)
    bh = fontSize + padY * 2 + (rows.length - 1) * lineH + (timer ? 9 : 0)
    above = anchorY - bh - 10
  }
  size()
  // A tall man leaves little over his head. A column then goes two sentences to a line, and on the
  // narrowest screens the words are set a little smaller, short of the stickman's face.
  if (above < ceiling - 8 && m.h >= 400 && (lines.length > 2 || w < 360)) {
    if (lines.length > 2) lines = lines.flatMap((line, i) => (i % 2 ? [] : [line + (lines[i + 1] ? ' ' + lines[i + 1] : '')]))
    to = right ? Math.min(w - 8, right + 0.3 * u) : w - 8
    room = Math.min(to - from, 280)
    if (w < 360) {
      const small = Math.min(fontSize, 12)
      c.font = c.font.replace(fontSize + 'px', small + 'px')
      fontSize = small
      lineH = small + 2
    }
    rows = wrap(room)
    size()
  }
  // Tall visitors leave little over their heads: wider, with a line less.
  if (g.level.boss?.kind === 'visit' && above < ceiling && rows.length > 1) {
    room = Math.min(to - from, 400)
    rows = wrap(room)
    size()
  }
  if (right && rows.length > Math.max(3, text.split('\n').length)) {
    c.restore()
    return false
  }
  const sideX = Math.min(anchorX + 54, w - bw - 10)
  const beside = m.h <= 560 && m.w > m.h && g.level.rope &&
    above < ceiling && sideX >= anchorX + 30
  // On a low screen there may be no room over a head: then it goes behind him, where nothing is,
  // wrapped narrower if need be.
  // In company the speaker may stand well back: behind him then means a full nose's length.
  const company = g.level.boss?.group && g.askUp && !g.cleared && figureBox(m, g)
  const reach = Math.max(40 * (u / 100) + 2, company ? company.nose - company.x + 2 : 0)
  let behind = false
  if (!beside && g.level.boss && above < ceiling - 8) {
    const free = anchorX - reach - from
    const narrow = free >= 120 ? wrap(Math.min(room, free)) : null
    if (narrow && narrow.length <= Math.max(3, text.split('\n').length)) {
      rows = narrow
      size()
      behind = bw <= free
    }
  }
  let bx, by
  const place = () => {
    bx = beside ? sideX : behind ? anchorX - reach - bw : clamp(anchorX - bw * (right ? 0.5 : 0.25), from, to - bw)
    by = Math.max(ceiling, anchorY - bh - 10)
  }
  place()
  // Never under a control: it slides sideways; failing that it takes one more line; failing that too
  // it drops below them.
  const under = (x) => controls.filter(([l, t, r, bottom]) => x < r + 4 && x + bw > l - 4 && by < bottom + 4 && by + bh + 9 > t - 4)
  const slide = () => [bx, ...controls.flatMap(([l, , r]) => [l - 4 - bw, r + 4])]
    .filter((x) => x >= 8 && x + bw <= w - 8 && !under(x).length)
    .sort((p, q) => Math.abs(p - bx) - Math.abs(q - bx))[0]
  const home = bx
  if (under(bx).length) {
    let x = slide()
    if (x === undefined) {
      let narrow = rows
      for (let width = bw - 12; width >= 120 && narrow.length <= rows.length; width -= 12) narrow = wrap(width)
      if (narrow.length > rows.length) {
        rows = narrow
        size()
        place()
        x = slide()
      }
    }
    if (x === undefined) by = Math.max(...under(bx).map((box) => box[3])) + 4
    else bx = x
  }
  bx = clamp(bx, from, Math.max(from, to - bw))
  // The tail stays with the speaker, leaning towards him if the bubble had to move.
  const moved = Math.abs(bx - home) > 0.5
  const tailX = clamp(anchorX, bx + 11, bx + bw - 11)
  // Where there is little room left over his head, the tail is shorter.
  const tip = clamp(anchorY, by + bh + 3, by + bh + 7)
  const side = moved && bx + bw > anchorX ? null : beside ? 'left' : behind ? 'right' : null
  const tail = side === 'left'
    ? [[bx + 1, by + 6], [bx - 7, by + 10], [bx + 1, by + 14]]
    : side === 'right'
    ? [[bx + bw - 1, by + 6], [bx + bw + 7, by + 12], [bx + bw - 1, by + 15]]
    : [[tailX - 5, by + bh - 1], [clamp(anchorX, tailX - 19, tailX + 19) + 2, tip], [tailX + 6, by + bh - 1]]

  // Drop shadow & comic speech bubble
  c.shadowColor = '#04121966'
  c.shadowBlur = currentQuality().blurredShadows ? 10 : 0
  c.shadowOffsetY = 3
  if (whisper) c.setLineDash([4, 4])
  b.box(bx, by, bw, bh, 9, fill, '#10242c', 2)
  c.setLineDash([])
  c.shadowBlur = 0
  c.shadowOffsetY = 0
  // Comic tail
  c.beginPath()
  c.moveTo(...tail[0])
  c.lineTo(...tail[1])
  c.lineTo(...tail[2])
  c.closePath()
  c.fillStyle = fill
  c.fill()
  c.strokeStyle = '#10242c'
  c.lineWidth = 2
  c.beginPath()
  c.moveTo(...tail[0])
  c.lineTo(...tail[1])
  c.lineTo(...tail[2])
  c.stroke()
  // Text
  c.fillStyle = '#10242c'
  c.textAlign = 'left'
  c.textBaseline = 'middle'
  rows.forEach((row, i) =>
    c.fillText(row, bx + padX, by + padY + fontSize * 0.5 + i * lineH + 0.5, bw - padX * 2))
  if (timer) {
    b.box(bx + padX, by + bh - 9, bw - padX * 2, 4, 2, '#10242c33')
    b.box(bx + padX, by + bh - 9, (bw - padX * 2) * timer, 4, 2, '#d5482f')
  }
  c.restore()
  bubbles.push([bx, by, bx + bw, tip])
  return true
}
// Where the last frame's bubbles were, so the goal tag can step out of their way.
let bubbles = []
let goalBox = null

// The line a full, steady stream takes with the current aim, for keeping the goal tag clear of it.
// Sway and a draining tank shift it only a little, so it is worked out once per setting.
let flight = null
function flightPath(g) {
  const key = `${g.index}|${g.angle}|${g.power}|${g.level.windShift || 0}|${g.level.xShift || 0}`
  if (flight?.game !== g || flight.key !== key)
    flight = { game: g, key, path: predict(g.level, g.time, g.angle, g.power, 100).path }
  return flight.path
}
// The spot nearest to (cx, cy) where a tag of that size is crossed neither by the stream nor by a
// speech bubble: it only ever steps up from a candidate, and may step sideways.
function clearSpot(m, g, cx, cy, bw, bh, edge) {
  const path = flightPath(g)
  const pad = Math.max(10, m.u * 0.1)
  const rise = (x) => {
    let y = cy
    for (let pass = 0; pass < 6; pass++) {
      const before = y
      for (let i = 1; i < path.length; i++) {
        const x1 = m.X(path[i - 1].x),
          x2 = m.X(path[i].x)
        const left = Math.max(x - pad, Math.min(x1, x2)),
          right = Math.min(x + bw + pad, Math.max(x1, x2))
        if (left > right) continue
        const y1 = m.Y(path[i - 1].y),
          y2 = m.Y(path[i].y)
        const at = (px) => (x2 === x1 ? y1 : y1 + ((y2 - y1) * (px - x1)) / (x2 - x1))
        const low = at(left),
          high = at(right)
        if (Math.max(low, high) + pad > y && Math.min(low, high) - pad < y + bh) y = Math.min(low, high) - pad - bh
      }
      for (const [left, above, right, below] of bubbles)
        if (x < right && x + bw > left && y < below && y + bh > above) y = above - bh - 4
      if (y === before) break
    }
    return y
  }
  let best = null
  for (const shift of [0, 0.6, -0.6, 1.2, -1.2, 2, -2]) {
    const x = Math.round(clamp(cx + shift * bw, edge, m.w - bw - edge))
    const y = Math.round(rise(x))
    // Running out of screen costs far more than standing to one side.
    const cost = Math.abs(x - cx) * 1.5 + Math.abs(y - cy) + (y < ceiling ? 1e4 + ceiling - y : 0)
    if (!best || cost < best.cost) best = { x, y: Math.max(ceiling, y), cost }
  }
  return best
}
// A small tag over the toilet saying how much it takes to pass. The canvas keeps its text and box in
// `data-goal-tag`, so the browser checks can read it.
function drawGoalTag(m, g, tx) {
  let text = ''
  goalBox = null
  if (!g.mop && !g.ended) {
    const goal = g.level.goals[0]
    const done = !!g.rating || g.accuracy >= goal
    // Until something lands it spells the goal out, larger and in gold.
    const fresh = !done && !g.accuracy
    text = fresh ? t(g.lang, 'goalTag', { goal }) : (done ? '✓ ' : '') + g.accuracy + ' / ' + goal + '%'
    const tight = g.level.urinal && m.w < 700 // phones: the stickman stands right beside the urinal
    const size = tight ? 11 : Math.round(clamp(m.u * (fresh ? 0.16 : 0.13), fresh ? 12 : 11, fresh ? 17 : 14))
    c.save()
    c.font = `900 ${size}px ${FONT}`
    const bw = Math.max(tight ? 56 : 64, Math.ceil(c.measureText(text).width) + (tight ? 12 : 18)),
      bh = size + 15
    // Above the highest porcelain of the urinal or fixture, or above the tank of the toilet.
    const fixture = levelFixture(g.level)
    const top = fixture
      ? m.Y((g.level.lift || 0) + fixture.top + 0.42)
      : g.level.urinal
      ? m.Y(Math.max(...urinalOf(g.level.urinal).back.map((p) => p[1])) / REAL_M)
      : m.Y((g.level.lift || 0) + dimsOf(g.level).rim * 2.1)
    // On a men's-room stage it starts at the wall, clear of the stickman's head.
    const at = g.level.urinal ? tx + (urinalOf(g.level.urinal).wall / REAL_M) * g.level.scale : tx
    const edge = tight ? 2 : 8
    let x = Math.round(clamp(m.X(at) - (g.level.urinal ? 0 : bw / 2), edge, m.w - bw - edge))
    let y = Math.round(clamp(top - bh - 8, ceiling, m.ground - bh))
    // On phones the aim and the stream cross that spot: hang it above his speech instead, if there is room.
    const high = Math.round(m.Y(2.06) - bh - 64)
    if (tight && high >= ceiling) y = high
    if (fixture) ({ x, y } = clearSpot(m, g, x, y, bw, bh, edge))
    else
      for (const [left, above, right, below] of bubbles)
        if (x < right && x + bw > left && y < below && y + bh > above) y = Math.round(below + 4)
    c.globalAlpha = 0.88
    b.box(x, y, bw, bh, bh / 2, '#12171e', done ? '#5ec9a8' : fresh ? '#e2b84a' : '#4a8296', 1.5)
    b.box(x + 10, y + bh - 8, bw - 20, 3, 1.5, '#ffffff33')
    const part = Math.min(1, g.accuracy / goal)
    if (part > 0) b.box(x + 10, y + bh - 8, (bw - 20) * part, 3, 1.5, done ? '#70d4b5' : '#7cb7c9')
    c.fillStyle = done ? '#8ee0c4' : fresh ? '#ffd976' : '#e6f6f8'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(text, x + bw / 2, y + (bh - 6) / 2 + 1)
    c.restore()
    goalBox = [x, y, x + bw, y + bh]
    text = JSON.stringify({ text, x, y, width: bw, height: bh })
  }
  if (canvas.dataset.goalTag !== text) canvas.dataset.goalTag = text
}
// What the boss or a visitor says, or else the stickman's remark: one bubble at a time. Then the name
// tag of whoever has just walked in. The canvas keeps the boxes in `data-speech` for the browser checks.
function drawSpeech(m, g, p) {
  bubbles = []
  const { X, Y, u } = m
  const factor = u / 100
  const head = () => [
    X(p.mop?.x ?? originOf(g.level, g.time).x) + p.head[0] * factor,
    Y(p.mop?.y ?? standY(g.level)) + (p.head[1] - 42 * p.headScale) * factor,
  ]
  let said = null
  if (g.confident) sparkle(b, m, g, ...head())
  const him = g.level.boss ? figureBox(m, g) : null
  const tagged = him ? nameTag(g) : 0
  if (!g.cleared && g.askUp) {
    const visit = g.level.boss.kind === 'visit'
    // Right over his own head, above the name tag or Mr. Idead's light bulb.
    const bulb = personOf(g.level.boss) === IDEAD && !bulbBeside(m, him.top)
    const over = him.top - (tagged ? 22 : 0) - (bulb ? bulbRadius(u) * 2.6 : 0)
    const state = visit && g.bossState
    const timer = state?.looking ? clamp((state.until - g.time) / VISIT_BLOCK, 0, 1) : 0
    // Clear of the stickman's head; where there is no room for that, above both heads instead.
    // Where room is short (the narrowest screens, the IT man's column) it may reach over the headband's
    // tails, which still leaves the face clear.
    const right = head()[0] - (g.ask.lines || m.w < 360 ? 0.5 : STICK_REACH) * u
    if (!drawBubble(b, m, g, g.ask, him.x, over, '#fff3c4f7', timer, right))
      drawBubble(b, m, g, g.ask, him.x, Math.min(over, head()[1]), '#fff3c4f7', timer)
    if (g.ask.chirp && bubbles[0]) notes(g, bubbles[0])
    said = { who: 'visitor', text: g.ask.text }
  } else if (g.talking && !(quiet && g.ended && !studio)) {
    let [x, y] = head()
    if (tagged && m.w < 400) y = Math.min(y, him.top - 22) // no room beside a name tag: over it
    drawBubble(b, m, g, g.speech, x, y, undefined, 0, 0, g.level.mood === 'horror')
    said = { who: 'stickman', text: g.speech.text }
  }
  if (said && bubbles[0]) said.box = bubbles[0].map(Math.round)
  const tag = tagged ? drawNameTag(m, g, him, tagged) : null
  if (g.level.gossip || g.level.snake) {
    drawPerk(b, m, g, ...head())
    // Not among `bubbles`: the goal tag stays where it is, and the whisper goes round it.
    const taken = goalBox ? [...bubbles, goalBox] : bubbles
    const line = g.level.snake && drawSnakeLine(b, m, g, ceiling, taken)
    if (line) bubbles.push(line)
    else drawWhisper(b, m, g, ceiling, taken)
  }
  const data = him
    ? JSON.stringify({
        said, tag, head: head().map(Math.round), u: Math.round(u), people: g.level.boss.group ? spans : undefined,
        him: [him.x, him.top, him.nose].map(Math.round), by: g.askUp ? g.ask.by : undefined, back: Math.round(head()[0] - STICK_REACH * u),
      })
    : ''
  if (canvas.dataset.speech !== data) canvas.dataset.speech = data
}
// Little notes beside a flatterer's words.
function notes(g, [left, top, right]) {
  const t = g.motion ? g.time : 0
  c.save()
  c.fillStyle = '#ffe36a'
  c.strokeStyle = '#3b2a05'
  c.lineWidth = 3
  c.font = '900 17px "Plus Jakarta Sans", "Noto Sans Symbols 2", sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  for (const [i, x] of [left + 4, right - 4, right - 26].entries()) {
    const y = top - 6 - 5 * Math.sin(t * 5 + i * 2.2)
    c.strokeText(i % 2 ? '\u266b' : '\u266a', x, y)
    c.fillText(i % 2 ? '\u266b' : '\u266a', x, y)
  }
  c.restore()
}
// How far behind the middle of his head the stickman's headband and biggest ear reach, in units.
const STICK_REACH = 0.85
// Who has just walked in, and his rank, for the first few seconds: how strongly it shows (0..1).
function nameTag(g) {
  if (g.cleared || g.ended) return 0
  const state = g.bossState
  const since = g.level.boss.kind === 'visit' ? state.visit && g.time - state.visit.door : g.time
  return since === null || since === undefined || since > 3 ? 0 : clamp((3 - since) / 0.3, 0, 1)
}
// A small tag just above his head.
function drawNameTag(m, g, him, alpha) {
  const { group } = g.level.boss
  const text = t(g.lang, group ? (group === 'devs' ? 'roleDevs' : 'roleFlat') : 'role' + roleOf(personOf(g.level.boss)))
  c.save()
  c.font = '900 13px ' + FONT
  let rows = [text],
    bw = c.measureText(text).width + 14,
    bh = 20
  let x = Math.round(clamp((him.mid ?? him.x) - bw / 2, 4, m.w - bw - 4)),
    y = Math.round((him.crown ?? him.top) - bh - 2)
  // On a low screen a bubble can reach down to there: then the tag goes behind his chest.
  const met = bubbles.filter(([left, top, right, bottom]) => x < right && x + bw > left && y < bottom && y + bh > top)
  if (met.length) {
    // A company's tag is wide and their heads high: it goes over the words where there is room.
    const over = Math.round(Math.min(...met.map((box) => box[1]))) - bh - 2
    if (group && over >= ceiling) y = over
    else {
      // Too wide for the room behind him: a company's tag goes on two lines there.
      if (group && bw > him.x - 4) {
        rows = text.split(/ (?=& |y )|(?=和)/)
        bw = Math.max(...rows.map((row) => c.measureText(row).width)) + 14
        bh = 6 + 14 * rows.length
      }
      x = Math.round(Math.max(4, him.x - (him.nose - him.x) - bw))
      y = Math.round(him.top + (him.nose - him.x) * 2)
      // A long greeting can hang that low too: then under it.
      if (group)
        for (const [left, top, right, bottom] of met)
          if (x < right && x + bw > left && y < bottom && y + bh > top) y = Math.round(bottom) + 2
    }
  }
  c.globalAlpha = alpha
  b.box(x, y, bw, bh, 10, '#12171ef2', '#ffd23f', 1.5)
  c.fillStyle = '#ffe9a3'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  rows.forEach((row, i) => c.fillText(row, x + bw / 2, y + 10.5 + i * 14))
  c.restore()
  return { text, box: [x, y, x + Math.round(bw), y + bh] }
}
// "Block all": the lights go dim once, for a moment. Never with motion off.
function drawBlocked(m, g) {
  if (!g.motion || !g.ask?.lines || !g.visit) return
  const v = g.bossState?.visit
  if (!v) return
  const k = (g.time - v.stop - IT_SILENCE - 2 * IT_STEP) / 0.8
  if (k <= 0 || k >= 1) return
  c.fillStyle = 'rgba(3,6,10,' + (0.55 * Math.sin(Math.PI * k)).toFixed(3) + ')'
  c.fillRect(0, 0, m.w, m.h)
}
// A ring closing on the drain hole, and a word about it.
function drawSoClose(m, g) {
  const { x, y, started, until } = g.soClose
  const life = clamp((g.time - started) / (until - started), 0, 1)
  const hx = m.X(x),
    hy = m.Y(y),
    r = dimsOf(g.level).drain * m.sx * g.level.scale
  c.save()
  c.globalAlpha = life < 0.7 ? 1 : (1 - life) / 0.3
  const k = g.motion ? 1 + 2.2 * Math.max(0, 1 - life * 3) : 1.3
  b.oval(hx, hy, r * k + 3, (r * k + 3) * 0.45, null, 0, '#ffd23f', 2.5)
  c.font = `900 ${Math.round(clamp(m.u * 0.13, 13, 18))}px ${FONT}`
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.lineWidth = 4
  c.strokeStyle = '#0e1116dd'
  c.fillStyle = '#ffd23f'
  const text = t(g.lang, 'soClose')
  const tx = clamp(hx, 8 + c.measureText(text).width / 2, m.w - 8 - c.measureText(text).width / 2)
  const ty = m.Y(y + 0.28) - (g.motion ? life * 6 : 0)
  c.strokeText(text, tx, ty)
  c.fillText(text, tx, ty)
  c.restore()
}
const bowlLightCache = new WeakMap()
let stopped // the picture held while he smiles
function drawCachedFloorLight(sprite, x, y, width, height, foot, light, shade, reflection) {
  let cached = bowlLightCache.get(sprite)
  if (!cached) {
    const shadowCv = document.createElement('canvas')
    shadowCv.width = shadowCv.height = 160
    const s = shadowCv.getContext('2d')
    s.drawImage(sprite, 0, 0, 160, 160)
    const t = document.createElement('canvas')
    t.width = t.height = 56
    const tc = t.getContext('2d')
    tc.drawImage(shadowCv, 0, 0, 56, 56)
    const soft = document.createElement('canvas')
    soft.width = soft.height = 160
    const sc = soft.getContext('2d')
    sc.drawImage(t, 0, 0, 160, 160)
    s.clearRect(0, 0, 160, 160)
    s.drawImage(soft, 0, 0)
    s.globalCompositeOperation = 'source-in'
    s.fillStyle = '#201809'
    s.fillRect(0, 0, 160, 160)
    const mirrorCv = document.createElement('canvas')
    mirrorCv.width = mirrorCv.height = 160
    const mc = mirrorCv.getContext('2d')
    mc.drawImage(soft, 0, 0)
    mc.globalCompositeOperation = 'destination-in'
    mc.fillStyle = mirrorFade
    mc.fillRect(0, 0, 160, 160)
    cached = { shadowCv, mirrorCv }
    bowlLightCache.set(sprite, cached)
  }
  c.save()
  c.translate(x, foot)
  c.transform(1, 0, -0.71, -0.125, 0, 0)
  c.globalAlpha = shade
  c.drawImage(cached.shadowCv, 0, y - foot, width, height)
  c.restore()
  if (!reflection) return
  c.save()
  c.translate(x, foot)
  c.scale(1, -0.83)
  c.globalAlpha = light
  c.drawImage(cached.mirrorCv, 0, y - foot, width, height)
  c.restore()
}
function drawBowl(m, g, t, tx, lift, quality) {
  const level = g.level,
    toiletId = g.toilet
  const sprite = toiletSprite(toiletId, bowl, !!level.lid, hasPicture(toiletId) ? picture('toilet-' + toiletId) : null)
  if (!sprite || !(sprite.naturalWidth || sprite.width)) return
  const { X, Y, u, sx } = m
  const dims = dimsOf(level)
  const rimY = Y(lift + dims.rim),
    foot = Y(lift)
  // Calibrated to the projected opening (260,342) and base (y=590) of the 640px render.
  const k = (foot - rimY) / 248
  // A life-size bowl is the same porcelain, its width set by the opening in metres.
  const xfactor = k * (sx / u) * level.scale * (dims.kx / dims.ky)
  const x = X(tx)
  const left = x - 260 * xfactor
  const top = rimY - 342 * k
  const width = 640 * xfactor
  const height = 640 * k
  if (!lift && quality.projectedShadows) {
    drawCachedFloorLight(sprite, left, top, width, height, foot, 0.31, 0.24, quality.reflections)
  }
  stageContact(x + 86 * xfactor, foot - 5 * k, 256 * xfactor, 47 * k, 0.56)
  stageContact(x + 88 * xfactor, foot - 7 * k, 190 * xfactor, 21 * k, 0.92)
  c.drawImage(sprite, left, top, width, height)
  // Anything attached to the bowl is drawn in the sprite's own 640 px space.
  const inSprite = (paint) => {
    c.save()
    c.translate(left, top)
    c.scale(xfactor, k)
    paint()
    c.restore()
  }
  if (level.ghost) inSprite(() => drawGhost(c, level, g.time))
  if (level.lid) {
    inSprite(() => drawLid(c, toiletId, level, g.time, g.motion))
    if (lidState(level, g.time).shut > 0.5) return
  }
  if (level.ghost) return
  // Specular light on the surface stays inside the porcelain lip.
  const waterX = x
  const wide = sx * dims.kx * level.scale
  const highlightX = waterX + wide * (0.16 * Math.sin(t * 2) - 0.1)
  b.oval(highlightX, rimY + 2 * k, 0.106 * wide, 1.2 * k, '#e3ffffcf')
  b.oval(waterX + 0.25 * wide, rimY, 0.06 * wide, 1.6 * k, '#fff9')
  // Reality Check: the water that counts.
  if (level.reality) {
    const rx = dims.drain * sx * level.scale
    b.oval(waterX, rimY, rx, Math.max(1.5, rx * 0.2), '#7fe0ff55', 0, '#1f8fd0', 1.6)
  }
}
// Where the rim of the bowl is on screen, and how wide.
function bowlMouth(m, level, fixture, tx) {
  const lift = level.lift || 0
  if (fixture) {
    const [[x0, y0], [x1, y1]] = fixture.mouth
    return { x: m.X(tx + ((x0 + x1) / 2) * level.scale), y: m.Y(lift + (y0 + y1) / 2), wide: (x1 - x0) * m.sx * level.scale }
  }
  const dims = dimsOf(level)
  return { x: m.X(tx), y: m.Y(lift + dims.rim), wide: m.sx * dims.kx * level.scale }
}
// A fixture is drawn in two layers, so the stream goes into it: this is where either one lands.
function fixtureBox(m, level, f, tx) {
  const { x0, y0, x1, y1 } = f.sprite,
    lift = level.lift || 0
  const left = m.X(tx + x0 * level.scale),
    top = m.Y(lift + y1)
  return [left, top, m.X(tx + x1 * level.scale) - left, m.Y(lift + y0) - top]
}
function drawFixtureBack(m, g, f, tx, t) {
  const level = g.level
  const sprite = fixtureSprite(f.id)
  if (!sprite) return
  const box = fixtureBox(m, level, f, tx)
  const foot = m.Y(level.lift || 0),
    mid = box[0] + box[2] / 2
  stageContact(mid, foot - 2, box[2] * 0.62, m.u * 0.1, 0.56)
  stageContact(mid, foot - 3, box[2] * 0.45, m.u * 0.045, 0.9)
  c.drawImage(sprite.back, ...box)
  if (!f.pool) return
  // The level in the pot, seen through its mouth and under the near lip: it creeps up as it fills.
  const [[x0, y0], [x1, y1]] = f.mouth
  const rise = 0.07 * Math.min(1, (g.tally.film + g.tally.absorbed) / TANK)
  const cx = m.X(tx + ((x0 + x1) / 2) * level.scale),
    cy = m.Y((level.lift || 0) + (y0 + y1) / 2 - 0.06 + rise),
    rx = ((x1 - x0) / 2) * 0.84 * m.sx * level.scale
  b.oval(cx, cy, rx, m.u * 0.045, '#ffc31a88', 0, '#ffe66ecc', 1.5)
  b.oval(cx + rx * 0.35 * Math.sin(2 * t), cy - m.u * 0.008, rx * 0.16, m.u * 0.007, '#fffbe0cc')
}
function drawFixtureFront(m, g, f, tx, t) {
  const level = g.level
  const sprite = fixtureSprite(f.id)
  if (!sprite) return
  const box = fixtureBox(m, level, f, tx)
  c.drawImage(sprite.front, ...box)
  const { X, Y, u, sx } = m
  const lift = level.lift || 0
  if (f.id === 'waterfall') {
    // The film of water running down the glass.
    const tall = 0.48
    for (let i = 0; i < 7; i++) {
      const phase = (t * (0.9 + 0.13 * (i % 3)) + i * 0.37) % 1
      const px = -0.26 + i * 0.085,
        top = 1.16 + i * 0.012 - phase * tall
      b.stroke(`M${X(tx + px * level.scale)} ${Y(lift + top)} v${u * 0.09}`, '#e9fdff88', Math.max(1, u * 0.012))
    }
  }
  if (level.ghost) {
    // The same space the toilet's ghost is drawn in (640 px sprite, opening at 260,342).
    const k = (Y(lift) - Y(lift + 0.81)) / 248,
      xfactor = k * (sx / u) * level.scale
    c.save()
    c.translate(X(tx) - 260 * xfactor, Y(lift + 0.81) - 342 * k)
    c.scale(xfactor, k)
    drawGhost(c, level, g.time)
    c.restore()
  }
}
function mopSparkle(b, m, p, t, density) {
  if (!p.mop?.contact) return
  const { X, Y, u } = m
  const x = X(p.mop.tipX)
  for (let i = 0; i < Math.round(5 * density); i++) {
    const phase = (t * 2 + i * 0.23) % 1
    const dx = Math.sin(i * 5) * u * 0.11
    const y = Y(phase * 0.19)
    b.oval(x + dx, y, u * 0.033, u * 0.033,
      'rgba(221,250,255,' + (0.75 * (1 - phase)).toFixed(2) + ')', 0, '#ffffff77', 1)
  }
}
// The other player's turn, running beside this one: only its water, pale, behind his own. It is drawn
// on a sheet of its own so that it can be tinted, and touches nothing.
let ghost = null
export function setGhost(g) {
  ghost = g
}
const veil = layer(1, 1)
const veilBrush = brushes(veil)
function drawGhostStream(m) {
  if (!ghost.drops.length) return
  if (veil.canvas.width !== Math.round(w) || veil.canvas.height !== Math.round(h)) {
    veil.canvas.width = Math.round(w)
    veil.canvas.height = Math.round(h)
  }
  veil.globalCompositeOperation = 'source-over'
  veil.clearRect(0, 0, w, h)
  veil.lineJoin = veil.lineCap = 'round'
  stream(veilBrush, m, ghost)
  veil.globalAlpha = 1
  veil.globalCompositeOperation = 'source-atop'
  veil.fillStyle = '#9ecbffcc'
  veil.fillRect(0, 0, w, h)
  c.save()
  c.globalAlpha *= 0.55
  c.drawImage(veil.canvas, 0, 0, w, h)
  c.restore()
}
const forecastAim = aimForecaster()
// Where his head and the feet of the pair stand, in the canvas's CSS pixels: what a result sheet
// must leave in view.
let figure = null
export const figureSpan = () => figure
// Over a result sheet the card quotes him: no bubble says it a second time.
let quiet = false
export function setQuiet(on) {
  if (quiet === on) return
  quiet = on
  if (lastGame && !studio) draw(lastGame)
}
export function draw(g, repaintRoom = false) {
  if (!baseX) return
  const titleFrame = attract?.game === g ? attract.frame : null
  const moved = !!lastGame?.level.urinal !== !!g.level.urinal
  if (moved) backdrop.style.transformOrigin = backdrop.style.transform = ''
  if (!studio && !titleFrame) {
    g.aspect = g.level.silent || g.level.fixed ? 1 : baseAspect
    g.level.scale = bowlScale(g.aspect, g.level)
  } else if (studio && studio.aspect !== g.aspect) {
    studio.aspect = g.aspect
    proportions()
    repaintRoom = true
  }
  const m = titleFrame || metrics(g)
  const officeScale = !g.level.urinal && isOfficePlace(g.level.room) ? Math.min(m.u, m.targetU ?? m.u) : undefined
  // While zoom eases in, magnify the cached plate. On a zoom out, paint at the new scale first
  // so the easing stays inside the image. Repaint at rest to keep the full-size plate sharp.
  const officeRefit = officeScale !== paintedOfficeScale && (
    !paintedOfficeScale || officeScale < paintedOfficeScale || m.u === (m.targetU ?? m.u)
  )
  if (repaintRoom || moved || (attract && (attract.game === g) !== (attract.game === lastGame)) ||
    lastGame?.level.room !== g.level.room || lastGame?.level.weather !== g.level.weather || paintedMood !== g.level.mood || officeRefit) {
    changeRoom(g.level.room, g.level, titleFrame, officeScale)
  }
  lastGame = g
  const level = g.level,
    tx = targetX(level, g.time),
    lift = level.lift || 0
  const special = level.specialRule || g.trial?.rule
  const over = g.silent && (g.silent.outcome || g.silent.met)
  const showAim = !studio && !g.demo && !g.ended && !over && g.spent < TANK && !g.mop && !g.shotBlock && (!g.firing || g.supportActive)
  // 3 AM shows the launch direction only.
  const forecast = showAim && !g.silent ? forecastAim(g) : null
  const quality = currentQuality()
  const act = g.cast ? hauntAt(level, g.time, g.motion, g.cast) : null
  // On the other side everything in the room is a touch slower.
  const t = !g.motion ? 0 : act?.act === 'other' && act.phase === 'turn' ? act.start + act.t * 0.6 : g.time
  const hush = actNear(level, g.time, g.motion, g.cast)
  const smiling = act?.act === 'smile' && !g.ended
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, canvas.width, canvas.height)
  // While he smiles the picture stands still; only his head and the aim are live.
  // A quake shakes the whole scene, backdrop included (slightly enlarged so no edge shows).
  const [qx, qy] = level.quake && !smiling ? shakeOffset(level, g.time, g.motion) : [0, 0]
  const dizzy = level.club && !level.quake && !smiling && !level.urinal && g.motion ? clubDizzy(level, g.time) : null
  const shake = qx || qy
    ? `translate(${qx}px, ${qy}px) scale(1.025)`
    : dizzy
      ? `translate(${dizzy.dx.toFixed(2)}px, ${dizzy.dy.toFixed(2)}px) rotate(${dizzy.roll.toFixed(2)}deg) scale(1.06)`
      : ''
  if (level.urinal) restroom(m, g)
  else {
    let transform = shake
    let origin = dizzy ? '50% 50%' : ''
    const stretch = paintedOfficeScale ? m.u / paintedOfficeScale : 1
    if (stretch > 1) {
      const centredShake = shake ? `translate(${w / 2}px, ${h / 2}px) ${shake} translate(${-w / 2}px, ${-h / 2}px) ` : ''
      transform = `${centredShake}matrix(${stretch}, 0, 0, ${stretch}, ${w / 2 * (1 - stretch)}, ${m.ground * (1 - stretch)})`
      origin = '0 0'
    }
    if (backdrop.style.transform !== transform) backdrop.style.transform = transform
    if (backdrop.style.transformOrigin !== origin) backdrop.style.transformOrigin = origin
    if (gloom.style.transform !== shake) gloom.style.transform = shake
  }
  if (level.ghost && !smiling) gloom.style.opacity = gloomAlpha(g.time, !g.motion).toFixed(2)
  if (smiling && stopped?.game === g && stopped.from === act.from && stopped.el.width === canvas.width && stopped.el.height === canvas.height) {
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.drawImage(stopped.el, 0, 0)
    c.setTransform(dpr, 0, 0, dpr, 0, 0)
    drawSmile(c, m, g, stopped.p, act)
    if (showAim) aim(b, m, g, forecast, t, stopped.p.shotAngle)
    return m
  }
  if (!smiling) stopped = null
  if (dizzy) {
    const cx = w * 0.5, cy = h * 0.5
    c.setTransform(dpr, 0, 0, dpr, (cx + dizzy.dx) * dpr, (cy + dizzy.dy) * dpr)
    c.rotate((dizzy.roll * Math.PI) / 180)
    c.scale(1.03, 1.03)
    c.translate(-cx, -cy)
  } else c.setTransform(dpr, 0, 0, dpr, qx * dpr, qy * dpr)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  c.textAlign = 'left'
  c.textBaseline = 'alphabetic'
  // No sinking light in the men's room: its sheet would dim the urinals too.
  // It holds still while an act plays: the act has its own light.
  const held = level.urinal || (g.cast && hauntAt(level, g.time, g.motion, g.cast))
  if (moodShade && level.mood === 'horror') moodShade.style.opacity = held ? '0' : shadeAlpha(level.mood, g.time, g.motion).toFixed(2)
  drawMood(c, m, g, hush, quality.particles)
  if (!g.silent) sunlight(b, m, t, level.room, level, quality.particles)
  if (level.cabin) drawCabin(b, m)
  floorWater(b, m, g)
  if (level.inertia && picture('room-' + level.room)) cabinFx(c, m, level.inertia, t, baseY)
  if (level.wild || level.encounter) landscapeFx(b, m, g, t, quality.particles)
  if (g.silent) drawSilentRoom(b, m, g, family)
  // On elevated rooms the final fade cuts back to the wire under cover.
  const returning = g.mop?.done === MOP_PASSES
  const returnProgress = returning ? clamp(g.mop.hold / MOP_RETURN_TIME, 0, 1) : 0
  const actorTime = returnProgress >= 0.5 ? 0 : g.time
  const p = g.mop && returnProgress < 0.5 ? cleaningPose(g, g.time) : pose(g, actorTime)
  // Below the read-outs at the top, so her head is never behind them.
  const fixture = levelFixture(level)
  const mouth = g.cast && bowlMouth(m, level, fixture, tx)
  drawScareBehind(c, m, g, p, safeTop, backdrop, mouth)
  drawGhostBehind(c, m, g, p, safeTop)
  // Behind him and every obstacle.
  if (level.club && !g.mop) drawClubBack(b, m, g, p, tx, t)
  if (!g.mop) drawGossipers(b, m, g)
  if (level.rope) drawRope(b, m, g, t, p.mop?.y)
  drawBumpers(b, m, level, g, t)
  if (level.wall) obstruction(b, m, level.wall[0], 0.48, level.wall[1], true, level.room)
  if (lift) obstruction(b, m, tx + 0.16 * level.scale, 1.78 * level.scale, lift, false, level.room)
  if (level.urinal) drawRestroom(b, m, g, t)
  else if (fixture) drawFixtureBack(m, g, fixture, tx, t)
  else drawBowl(m, g, t, tx, lift, quality)
  if (g.silent) drawSilentBowl(b, m, g, tx)
  if (special) drawSpecialsBack(b, m, g, t)
  if (level.quake) drawQuakeProps(b, m, level, g.time, g.motion)
  if (!g.mop) drawDog(b, m, g, t)
  drawBoss(b, m, g)
  drawScareColour(c, m, g)
  if (!g.mop) drawSnake(b, m, g, p)
  drawActor(m, g, t, p, actorTime, shadowGone(level, g.time, g.motion, g.cast), quality)
  mopSparkle(b, m, p, t, quality.particles)
  if (!studio && !titleFrame) {
    const stand = m.Y(standY(level))
    figure = { top: stand + ((p.head[1] - 36 * p.headScale) * m.u) / 100, bottom: Math.max(stand, m.Y(lift)) }
  }
  drawPests(b, m, g, t, picture)
  foregroundWeather(b, m, t, level, quality.particles)
  if (level.club && !g.mop) drawClubFront(b, m, g, t)
  // Her rush at the screen covers the room and everyone in it; the toilet goes back in front, and the
  // tag, the aim and the stream are drawn after, so the shot is still seen.
  const jumped = drawScareFront(c, m, g, p, safeTop, mouth)
  if (drawGhostLunge(c, m, g, safeTop) || jumped) {
    if (fixture) drawFixtureBack(m, g, fixture, tx, t)
    else drawBowl(m, g, t, tx, lift, quality)
  }
  if (g.silent) drawSilentFront(b, m, g)
  ceiling = toast && !toast.hidden && !studio && !titleFrame ? Math.max(safeTop, toast.offsetTop + toast.offsetHeight + 4) : safeTop
  // Under the aim arc and the stream, so it never hides them.
  // 3 AM has its clock there, and the goal in the pill above.
  if (!g.silent && !g.demo) drawGoalTag(m, g, tx)
  // The first still picture is taken without the aim.
  if (showAim && !smiling) aim(b, m, g, forecast, t, p.shotAngle)
  // After the alarm, the last drops no longer count. Fade both streams before the faces appear.
  const alarm = g.silent?.outcome === 'alarm'
  const opacity = alarm ? (g.motion ? Math.max(0, 1 - g.silent.over / 0.18) : 0) : 1
  if (opacity > 0) {
    if (alarm) c.globalAlpha = opacity
    if (ghost && (g.silent || g.trial) && !studio) drawGhostStream(m)
    stream(b, m, g, fixture && (() => {
      films(b, m, g)
      drawFixtureFront(m, g, fixture, tx, t)
    }), quality.particles)
    if (alarm) c.globalAlpha = 1
  }
  if (!fixture && g.films.length) films(b, m, g)
  if (special) drawSpecialsFront(b, m, g, t)
  if (!hush && g.trickPop && g.time < g.trickPop.until && g.motion) {
    const tp = g.trickPop
    const life = clamp((g.time - tp.started) / (tp.until - tp.started), 0, 1)
    const tx = m.X(tp.x)
    const ty = m.Y(tp.y) - life * 32
    c.save()
    c.globalAlpha = life < 0.2 ? life / 0.2 : 1 - (life - 0.2) / 0.8
    c.font = `900 ${Math.round(clamp(m.u * 0.16, 13, 18))}px ${FONT}`
    c.textAlign = 'center'
    c.strokeStyle = '#0e1116dd'
    c.lineWidth = 4
    c.strokeText(tp.text, tx, ty)
    c.fillStyle = '#e5c35c'
    c.fillText(tp.text, tx, ty)
    c.restore()
  }
  if (!hush && g.soClose && g.time < g.soClose.until) drawSoClose(m, g)
  drawBlocked(m, g)
  const guide = g.silent && !studio ? drawGuide(b, m, g, safeTop) : ''
  if (canvas.dataset.guide !== guide) canvas.dataset.guide = guide
  // Near an act not even the word at the end is put over his head.
  if (!g.mop && !g.demo && !(hush && g.endQuote)) drawSpeech(m, g, p)
  if (returning) {
    c.fillStyle = 'rgba(5,15,20,' + Math.sin(Math.PI * returnProgress).toFixed(3) + ')'
    c.fillRect(0, 0, w, h)
  }
  if (smiling) {
    const el = stopped?.el || document.createElement('canvas')
    el.width = canvas.width
    el.height = canvas.height
    el.getContext('2d').drawImage(canvas, 0, 0)
    stopped = { game: g, from: act.from, el, p }
    drawSmile(c, m, g, p, act)
    if (showAim) aim(b, m, g, forecast, t, p.shotAngle)
  }
  return m
}

// ---- The studio ---------------------------------------------------------------------------------
// A replay is drawn by the same code as the game, on a 9:16 set of its own size, whatever the shape
// of the screen. Meanwhile the page hides the stage itself (body.studio).
const SET = { w: 360, h: 640, dpr: 2.5 }
export function openStudio(g) {
  studio = { ...SET, aspect: g.aspect }
  lastGame = g
  document.body.classList.add('studio')
  resize(true)
}
export function closeStudio(g) {
  if (!studio) return
  studio = null
  lastGame = g
  document.body.classList.remove('studio')
  backdrop.style.transform = backdrop.style.transformOrigin = gloom.style.transform = ''
  resize(true)
}
// Render one wide still using the replay camera. No simulation ticks, live input
// or changes to the player's aim. Restore the stage before the browser paints.
export function challengeFrame(game, scene) {
  if (studio || attract || !baseX) return null
  const shot = Object.create(scene)
  shot.level = { ...scene.level }
  shot.level.scale ??= bowlScale(shot.aspect, shot.level)
  shot.demo = true
  if (shot.level.pest) shot.time = pestPreviewTime(shot.level.pest)
  const previousZoom = zoom
  const out = layer(1200, 630)
  try {
    studio = { w: out.canvas.width, h: out.canvas.height, dpr: 1, aspect: shot.aspect }
    lastGame = shot
    zoom = 1
    const frame = resize(true)
    film(out, frame, {})
    return out.canvas
  } finally {
    zoom = previousZoom
    closeStudio(game)
  }
}

// Copy what was just drawn into `out`, framed by a camera that moves in on (x, y), in the room's own
// units, as `push` goes from 0 to 1. It never looks past the edge of the set.
// `pair`: [left, right] of what must stay in the shot, him and the toilet, in metres.
export function film(out, m, { x, y, zoom = 1, push = 0, pair }) {
  const [near, far] = pair ? pair.map((at) => clamp(m.X(at), 0, w)) : [0, 0]
  const k = Math.min(1 + (zoom - 1) * push, pair ? Math.max(1, w / (far - near)) : Infinity)
  const vw = w / k,
    vh = h / k
  const aimX = x === undefined ? w / 2 : m.X(x),
    aimY = y === undefined ? ground - h * 0.2 : m.Y(y)
  const aim = w / 2 + (aimX - w / 2) * push - vw / 2
  const left = clamp(pair ? clamp(aim, far - vw, near) : aim, 0, w - vw),
    top = clamp(h / 2 + (aimY - h / 2) * push - vh / 2, 0, h - vh)
  const s = out.canvas.width / vw
  const camera = () => out.setTransform(s, 0, 0, s, -left * s, -top * s)
  out.save()
  camera()
  out.fillStyle = '#0e1116'
  out.fillRect(0, 0, w, h)
  // The room's layer may be shaken or pushed in by a style of its own.
  for (const el of [backdrop, gloom]) {
    if (el.hidden) continue
    camera()
    out.globalAlpha = el === gloom ? Number(gloom.style.opacity || 1) : 1
    if (el.style.transform) {
      const at = el.style.transformOrigin ? 0 : 1
      const own = new DOMMatrix(el.style.transform)
      out.translate((at * w) / 2, (at * h) / 2)
      out.transform(own.a, own.b, own.c, own.d, own.e, own.f)
      out.translate((-at * w) / 2, (-at * h) / 2)
    }
    out.drawImage(el, 0, 0, w, h)
  }
  camera()
  if (moodShade && !moodShade.hidden) {
    out.globalAlpha = Number(moodShade.style.opacity || 0)
    out.fillStyle = '#000'
    out.fillRect(0, 0, w, h)
  }
  out.globalAlpha = 1
  out.drawImage(canvas, 0, 0, w, h)
  out.restore()
}
