import { wrapSpeech } from './wrap.js'
import { t } from './i18n.js'
import { TANK, WIDTH, ORIGIN, REAL_M, targetX, predict, clamp, bowlScale, originOf, standY, bumperTop, weatherOf, isMoving, dimsOf } from './physics.js'
import { MOP_RETURN_TIME, MOP_PASSES } from './mop.js'
import { brushes, stops } from './paint.js'
import { runner } from './runner.js'
import { clampZoom } from './zoom.js'
import { pose, cleaningPose, bodyCollider } from './rig.js'
import { paintRoom, sunlight, foregroundWeather, contact, weatherTint } from './room.js'
import { drawBumpers, obstruction } from './bumpers.js'
import { drawRope } from './circus.js'
import { floorWater, aim, stream } from './water.js'
import { toiletSprite } from './toilets.js'
import { drawBoss, bossHead } from './bossart.js'
import { paintRestroom, drawRestroom } from './bossroom.js'
import { scene, urinalOf } from './urinal.js'
import { drawDog } from './dogart.js'
import { drawPests } from './pests.js'
import { quakeState, lidState, gloomAlpha } from './hazards.js'
import { shakeOffset, drawLid, drawGhost, drawQuakeProps, paintGloom } from './hazardart.js'

const canvas = document.querySelector('#scene')
const atlas = document.querySelector('#rooms')
const room = document.querySelector('#sky')
const upright = document.querySelector('#portrait')
const bowl = document.querySelector('#bowl')
const deck = document.querySelector('.deck')
// Top HUD row (logo, score/goal pill, tools): the scene is framed below its bottom edge.
const banner = document.querySelector('header')
const envHud = document.querySelector('#env-hud') || document.querySelector('#wind')
const backdrop = document.querySelector('#backdrop')
const gloom = document.querySelector('#gloom')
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
  ground,
  roomAbove,
  zoom = 1,
  userZoom = 1,
  zoomMode = 'fit',
  reserve = 0,
  qualityCap = 2,
  sizedAt = 0
let safeTop = 0
let lastGame
export function getZoom() {
  return { mode: zoomMode, factor: userZoom, percent: Math.round(userZoom * 100) }
}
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
function changeRoom(index, level = lastGame?.level) {
  paintedRoom = ''
  paintRoom(background, index ? atlas : h > w * 1.19 ? upright : room, w, h, ground, baseY, index)
  // Rain, snow, storm and humidity darken or veil the room once, on the static layer.
  if (!level?.space) weatherTint(background, w, h, level?.weather)
  gloom.hidden = !level?.ghost
  if (level?.ghost) {
    // Soft darkness needs no detail: a third of the CSS size is plenty.
    gloom.width = Math.max(1, Math.round(w / 3))
    gloom.height = Math.max(1, Math.round(h / 3))
    darkness.setTransform(gloom.width / w, 0, 0, gloom.height / h, 0, 0)
    paintGloom(darkness, w, h, Math.round(ground - baseY * 0.6))
  }
}
// Re-measure the stage. The backing stores are only reallocated when the pixel size
// changes, and the room is only repainted when its inputs (size, dpr, ground) change.
// Layout-only changes (banner/HUD text reflowing) merely refresh cached numbers.
function resize(repaint = false) {
  const nextDpr = Math.min(window.devicePixelRatio, qualityCap)
  const nextW = canvas.clientWidth
  const nextH = canvas.clientHeight
  if (!nextW || !nextH) return
  const meterTop = deck.getBoundingClientRect().top
  const bannerBottom = banner.getBoundingClientRect().bottom
  const nextGround = Math.round(meterTop - clamp(nextH * 0.017, 4, 20))
  roomAbove = nextGround - bannerBottom - 12
  reserve = envHud ? Math.max(0, envHud.getBoundingClientRect().bottom - bannerBottom) : 0
  safeTop = bannerBottom + reserve + 4
  const sized = nextDpr !== dpr || nextW !== w || nextH !== h
  const regrounded = nextGround !== ground
  dpr = nextDpr
  w = nextW
  h = nextH
  ground = nextGround
  if (sized) {
    sizedAt = performance.now()
    canvas.width = background.canvas.width = Math.round(w * dpr)
    canvas.height = background.canvas.height = Math.round(h * dpr)
    background.setTransform(dpr, 0, 0, dpr, 0, 0)
  }
  const portrait = clamp((ground / w - 0.57) / 0.67, 0, 1)
  baseX = Math.min(w / (WIDTH + portrait * 1.86), ground / 3.88)
  baseY = Math.min(baseX * (1.02 + portrait * 0.94), ground / 3.84)
  if (sized || regrounded || repaint) changeRoom(lastGame?.level.room || 0)
  if (lastGame) draw(lastGame)
}
// ResizeObserver can fire dozens of times a second while HUD text changes width;
// coalesce into at most one measurement per frame.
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
for (const el of [canvas, deck, banner, envHud]) if (el) observer.observe(el)
for (const el of [room, atlas, upright, bowl, ...document.querySelectorAll('img[id^="wc-"]')]) el.addEventListener('load', () => scheduleResize(true))
document.fonts.ready.then(() => resize())
resize()
// Lower the pixel-density ceiling (never raised again) when the device cannot keep up.
export function resizedAt() {
  return sizedAt
}
export function setQualityCap(cap) {
  if (cap >= qualityCap) return
  qualityCap = cap
  resize()
}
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
  const fit = clamp(Math.min(w / (baseX * (right - left)), (roomAbove - reserve) / (baseY * peak)), 0.46, 2.6)
  nearBlend = g.motion ? nearBlend + ((g.slowmo ? 1 : 0) - nearBlend) * 0.14 : 0
  if (nearBlend < 0.001) nearBlend = 0
  zoom = fit * userZoom * (1 + 0.28 * nearBlend)
  const sx = baseX * zoom,
    sy = baseY * zoom
  const rimX = targetX(g.level, g.time),
    centre = (left + right) / 2 + (rimX - (left + right) / 2) * 0.55 * nearBlend
  const X = (x) => w * 0.5 + (x - centre) * sx,
    Y = (y) => ground - y * sy
  return { w, h, ground, sx, sy, u: sy, X, Y }
}

// Boss stages: the whole men's room, with the door in the middle. A near miss pushes in on the drain,
// never so far that the painted room would show its edge.
function urinalMetrics(g) {
  const room = scene(g.level, ORIGIN.x, REAL_M)
  const left = room.wallLeft - 0.15,
    right = room.wallRight + 0.15,
    peak = 2.34
  const fit = clamp(Math.min(w / (baseX * (right - left)), (roomAbove - reserve) / (baseY * peak)), 0.46, 2.6)
  nearBlend = g.motion ? nearBlend + ((g.slowmo ? 1 : 0) - nearBlend) * 0.14 : 0
  if (nearBlend < 0.001) nearBlend = 0
  const still = fit * userZoom,
    push = 1 + 0.08 * nearBlend
  zoom = still * push
  const sx = baseX * zoom,
    sy = baseY * zoom
  const centre = room.door + Math.min((g.level.x - room.door) * 0.55 * nearBlend, ((push - 1) * w) / 2 / sx)
  const X = (x) => w * 0.5 + (x - centre) * sx,
    Y = (y) => ground - y * sy
  // The camera at rest, which the static layer is painted for.
  const x0 = (x) => w * 0.5 + (x - room.door) * baseX * still,
    y0 = (y) => ground - y * baseY * still
  const rest = { w, h, ground, sx: baseX * still, sy: baseY * still, u: baseY * still, X: x0, Y: y0 }
  return { w, h, ground, sx, sy, u: sy, X, Y, rest, push, shift: (centre - room.door) * sx }
}

// The men's room is painted once on the static layer; a near-miss push-in just scales that layer.
let paintedRoom = ''
function restroom(m, g) {
  const { rest } = m
  const key = [g.level.boss.variant, g.level.urinal, g.level.x, g.level.drain, g.level.scale, w, h, dpr, ground, rest.sx, rest.sy].join()
  if (key !== paintedRoom) {
    paintedRoom = paintRestroom(background, rest, g.level) ? key : ''
  }
  const transform = m.push > 1
    ? `matrix(${m.push}, 0, 0, ${m.push}, ${w / 2 - (w / 2) * m.push - m.shift}, ${ground * (1 - m.push)})`
    : ''
  backdrop.style.transformOrigin = transform ? '0 0' : ''
  backdrop.style.transform = transform
}

function metrics(g) {
  if (g.level.urinal) return urinalMetrics(g)
  if (g.level.reality) return realMetrics(g)
  // Static camera framing based strictly on stage geometry so dragging sliders
  // or firing never shifts or pumps the scene.
  let stagePeak = 2.85
  if (g.level.lift) stagePeak = Math.max(stagePeak, g.level.lift + 2.15)
  if (g.level.wall) stagePeak = Math.max(stagePeak, g.level.wall[1] + 0.65)
  if (g.level.bumpers) {
    for (const bm of g.level.bumpers) stagePeak = Math.max(stagePeak, bumperTop(bm) + 0.35)
  }
  // Tightrope: the raised stickman (head about 1.9 m above the wire) must stay in frame.
  if (g.level.rope) stagePeak = Math.max(stagePeak, standY(g.level) + 2.1)
  const hudReserve = reserve + (g.level.rope ? 18 : 0)
  const fitScale = clamp((roomAbove - hudReserve) / (baseY * (stagePeak + 0.12)), 0.46, 1)
  const targetZoom = fitScale * userZoom
  zoom = lastGame === g && g.motion ? zoom + (targetZoom - zoom) * 0.22 : targetZoom
  if (Math.abs(zoom - targetZoom) < 0.001) zoom = targetZoom
  const sx = baseX * zoom,
    sy = baseY * zoom
  const X = (x) => w * 0.5 + (x - WIDTH * 0.5) * sx,
    Y = (y) => ground - y * sy
  return { w, h, ground, sx, sy, u: sy, X, Y }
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
function floorLight(img, light, shade) {
  const [image, x, y, width, height, foot] = img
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
function drawActor(m, g, t, p, actorTime) {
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
  const img = [layer.canvas, x - factor * 200, foot - factor * top, factor * width, factor * top, foot]
  if (stand) {
    // Far above the floor: no mirror image, only a faint soft shadow down on the tiles.
    contact(b, x - u * 0.1, Y(0), u * 0.8, u * 0.07, 0.2)
  } else {
    floorLight(img, 0.25, 0.27)
    contact(b, x - u * 0.1, foot, u * 0.69, u * 0.085, 0.43)
    for (const [fx, fy] of [p.backFoot, p.frontFoot])
      contact(b, x + (fx + 6) * factor, foot, factor * 23, factor * 4, Math.min(0.85, 8.5 / -fy))
  }
  c.drawImage(...img.slice(0, 5))
  return p
}
// A comic speech bubble whose tail points down at (anchorX, anchorY). `lane` = [from, to] keeps it in
// that part of the screen.
function drawBubble(b, m, g, speech, anchorX, anchorY, lane, fill = '#fffffff2') {
  const { text, until, started = 0 } = speech
  const age = g.time - started
  const remain = until - g.time
  const alpha = clamp(Math.min(age / 0.16, remain / 0.32), 0, 1)
  if (alpha <= 0.02) return
  const { u, w } = m
  const [from, to] = lane || [10, w - 10]
  const fontSize = Math.round(clamp(u * 0.135, 11, 14))
  c.save()
  c.globalAlpha = alpha
  c.font = `800 ${fontSize}px "Be Vietnam Pro", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", "Noto Sans SC", sans-serif`
  const padX = 11,
    padY = 7
  const rows = wrapSpeech(text, Math.min(to - from, 270) - padX * 2, (s) => c.measureText(s).width)
  const lineH = fontSize + 4
  const bw = Math.min(to - from, Math.max(...rows.map((r) => c.measureText(r).width)) + padX * 2)
  const bh = fontSize + padY * 2 + (rows.length - 1) * lineH
  const above = anchorY - bh - 12
  const sideX = Math.min(anchorX + 54, w - bw - 10)
  const beside = m.h <= 560 && m.w > m.h && g.level.rope &&
    above < safeTop && sideX >= anchorX + 30
  const bx = beside ? sideX : clamp(anchorX - bw * 0.25, from, to - bw)
  const by = Math.max(safeTop, above)
  const tailX = clamp(anchorX, bx + 14, bx + bw - 14)
  const tail = beside
    ? [[bx + 1, by + 8], [bx - 9, by + 13], [bx + 1, by + 18]]
    : [[tailX - 6, by + bh - 1], [tailX + 2, by + bh + 9], [tailX + 8, by + bh - 1]]

  // Drop shadow & comic speech bubble
  c.shadowColor = '#04121966'
  c.shadowBlur = 10
  c.shadowOffsetY = 3
  b.box(bx, by, bw, bh, 12, fill, '#10242c', 2)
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
  c.textBaseline = 'middle'
  rows.forEach((row, i) =>
    c.fillText(row, bx + padX, by + padY + fontSize * 0.5 + i * lineH + 0.5, bw - padX * 2))
  c.restore()
  bubbles.push([bx, by, bx + bw, by + bh + 9])
}
// Where the last frame's bubbles were, so the goal tag can step out of their way.
let bubbles = []
// A small tag over the toilet saying how much it takes to pass. The canvas keeps its text and box in
// `data-goal-tag`, so the browser checks can read it.
function drawGoalTag(m, g, tx) {
  let text = ''
  if (!g.mop && !g.ended) {
    const goal = g.level.goals[0]
    const done = !!g.rating || g.accuracy >= goal
    // Until something lands it spells the goal out, larger and in gold.
    const fresh = !done && !g.accuracy
    text = fresh ? t(g.lang, 'goalTag', { goal }) : (done ? '✓ ' : '') + g.accuracy + ' / ' + goal + '%'
    const tight = g.level.urinal && m.w < 700 // phones: the stickman stands right beside the urinal
    const size = tight ? 11 : Math.round(clamp(m.u * (fresh ? 0.16 : 0.13), fresh ? 12 : 11, fresh ? 17 : 14))
    c.save()
    c.font = `900 ${size}px "Be Vietnam Pro", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", "Noto Sans SC", sans-serif`
    const bw = Math.max(tight ? 56 : 64, Math.ceil(c.measureText(text).width) + (tight ? 12 : 18)),
      bh = size + 15
    // Above the highest porcelain of the urinal, or above the tank of the toilet.
    const top = g.level.urinal
      ? m.Y(Math.max(...urinalOf(g.level.urinal).back.map((p) => p[1])) / REAL_M)
      : m.Y((g.level.lift || 0) + dimsOf(g.level).rim * 2.1)
    // On a men's-room stage it starts at the wall, clear of the stickman's head.
    const at = g.level.urinal ? tx + (urinalOf(g.level.urinal).wall / REAL_M) * g.level.scale : tx
    const edge = tight ? 2 : 8
    const x = Math.round(clamp(m.X(at) - (g.level.urinal ? 0 : bw / 2), edge, m.w - bw - edge))
    let y = Math.round(clamp(top - bh - 8, safeTop, m.ground - bh))
    // On phones the aim and the stream cross that spot: hang it above his speech instead, if there is room.
    const high = Math.round(m.Y(2.06) - bh - 64)
    if (tight && high >= safeTop) y = high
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
    text = JSON.stringify({ text, x, y, width: bw, height: bh })
  }
  if (canvas.dataset.goalTag !== text) canvas.dataset.goalTag = text
}
// The boss's question and the stickman's remarks. When both are up they take a half of the screen each.
function drawSpeech(m, g, p) {
  bubbles = []
  const ask = g.ask && !g.cleared && g.time < g.ask.until ? g.ask : null
  const own = g.speech?.text && g.time < g.speech.until ? g.speech : null
  const half = m.w / 2
  if (ask) {
    const [x, y] = bossHead(m, g)
    drawBubble(b, m, g, ask, x, y - 30 * (m.u / 100), own && m.w < 700 ? [8, half - 4] : null, '#fff3c4f7')
  }
  if (!own) return
  const { X, Y, u } = m
  const factor = u / 100
  drawBubble(b, m, g, own,
    X(p.mop?.x ?? originOf(g.level, g.time).x) + p.head[0] * factor,
    Y(p.mop?.y ?? standY(g.level)) + (p.head[1] - 42) * factor,
    ask && m.w < 700 ? [half + 4, m.w - 8] : null)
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
  c.font = `900 ${Math.round(clamp(m.u * 0.13, 13, 18))}px "Be Vietnam Pro", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", "Noto Sans SC", sans-serif`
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
function drawCachedFloorLight(sprite, x, y, width, height, foot, light, shade) {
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
  c.save()
  c.translate(x, foot)
  c.scale(1, -0.83)
  c.globalAlpha = light
  c.drawImage(cached.mirrorCv, 0, y - foot, width, height)
  c.restore()
}
function drawBowl(m, g, t, tx, lift) {
  const level = g.level,
    toiletId = g.toilet
  const sprite = toiletSprite(toiletId, bowl, !!level.lid)
  if (!sprite || !(sprite.naturalWidth || sprite.width)) return
  const { X, Y, u, sx } = m
  const dims = dimsOf(level)
  const rimY = Y(lift + dims.rim),
    foot = Y(lift)
  // Calibrated to the projected opening (260,342) and base (y=590) of the 640px render.
  const k = (foot - rimY) / 248
  // A life-size bowl is the same porcelain, its width set by the opening in metres.
  const xfactor = k * (sx / u) * bowlScale(u / sx) * (dims.kx / dims.ky)
  const img = [sprite, X(tx) - 260 * xfactor, rimY - 342 * k, 640 * xfactor, 640 * k, foot]
  if (!lift) {
    drawCachedFloorLight(sprite, img[1], img[2], img[3], img[4], foot, 0.31, 0.24)
  }
  contact(b, X(tx) + 86 * xfactor, foot - 5 * k, 256 * xfactor, 47 * k, 0.56)
  contact(b, X(tx) + 88 * xfactor, foot - 7 * k, 190 * xfactor, 21 * k, 0.92)
  c.drawImage(...img.slice(0, 5))
  // Anything attached to the bowl is drawn in the sprite's own 640 px space.
  const inSprite = (paint) => {
    c.save()
    c.translate(img[1], img[2])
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
  const waterX = X(tx)
  const wide = sx * dims.kx
  const highlightX = waterX + wide * (0.16 * Math.sin(t * 2) - 0.1)
  b.oval(highlightX, rimY + 2 * k, 0.106 * wide, 1.2 * k, '#e3ffffcf')
  b.oval(waterX + 0.25 * wide, rimY, 0.06 * wide, 1.6 * k, '#fff9')
  // Reality Check: the water that counts.
  if (level.reality) {
    const rx = dims.drain * sx * level.scale
    b.oval(waterX, rimY, rx, Math.max(1.5, rx * 0.2), '#7fe0ff55', 0, '#1f8fd0', 1.6)
  }
}
function mopSparkle(b, m, p, t) {
  if (!p.mop?.contact) return
  const { X, Y, u } = m
  const x = X(p.mop.tipX)
  for (let i = 0; i < 5; i++) {
    const phase = (t * 2 + i * 0.23) % 1
    const dx = Math.sin(i * 5) * u * 0.11
    const y = Y(phase * 0.19)
    b.oval(x + dx, y, u * 0.033, u * 0.033,
      'rgba(221,250,255,' + (0.75 * (1 - phase)).toFixed(2) + ')', 0, '#ffffff77', 1)
  }
}
let cachedForecastKey = null,
  cachedForecast = null,
  cachedForecastGame = null
export function draw(g) {
  if (!baseX) return
  const moved = !!lastGame?.level.urinal !== !!g.level.urinal
  if (moved) backdrop.style.transformOrigin = backdrop.style.transform = ''
  if (moved || lastGame?.level.room !== g.level.room || lastGame?.level.weather !== g.level.weather)
    changeRoom(g.level.room, g.level)
  g.aspect = baseY / baseX
  g.level.scale = bowlScale(g.aspect)
  const m = metrics(g)
  lastGame = g
  const level = g.level,
    tx = targetX(level, g.time),
    lift = level.lift || 0
  const showAim = !g.ended && g.spent < TANK && !g.mop && !g.shotBlock && (!g.firing || g.supportActive)
  let forecast = null
  if (showAim) {
    const w = weatherOf(level)
    const isStatic =
      !level.move &&
      !level.gust &&
      !level.rope &&
      !level.drunk &&
      !level.quake &&
      !level.lid &&
      level.tremble == null &&
      !w.swayAmp &&
      !w.gustAdd &&
      !(level.bumpers?.some(isMoving))
    const key = isStatic
      ? `${g.index}|${g.angle}|${g.power}|${g.stamina}|${level.windShift || 0}|${level.xShift || 0}|${g.activeSwayScale}|${g.activeSpeedBuff}|${g.activeWindShield}|${g.aspect}`
      : null
    if (key && key === cachedForecastKey && cachedForecastGame === g && cachedForecast) {
      forecast = cachedForecast
    } else {
      forecast = predict(
        level,
        g.time,
        g.angle,
        g.power,
        g.stamina,
        bodyCollider(g),
        g.activeSwayScale ?? g.evolution?.swayScale ?? 1,
        g.activeSpeedBuff ?? 1,
        g.activeWindShield ?? 1,
      )
      cachedForecastKey = key
      cachedForecast = key ? forecast : null
      cachedForecastGame = key ? g : null
    }
  }
  const t = g.motion ? g.time : 0
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, canvas.width, canvas.height)
  // A quake shakes the whole scene, backdrop included (slightly enlarged so no edge shows).
  const [qx, qy] = level.quake ? shakeOffset(level, g.time, g.motion) : [0, 0]
  const shake = qx || qy ? `translate(${qx}px, ${qy}px) scale(1.025)` : ''
  if (level.urinal) restroom(m, g)
  else if (backdrop.style.transform !== shake) backdrop.style.transform = gloom.style.transform = shake
  if (level.ghost) gloom.style.opacity = gloomAlpha(g.time, !g.motion).toFixed(2)
  c.setTransform(dpr, 0, 0, dpr, qx * dpr, qy * dpr)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  sunlight(b, m, t, level.room, level)
  floorWater(b, m, g)
  // On elevated rooms the final fade cuts back to the wire under cover.
  const returning = g.mop?.done === MOP_PASSES
  const returnProgress = returning ? clamp(g.mop.hold / MOP_RETURN_TIME, 0, 1) : 0
  const actorTime = returnProgress >= 0.5 ? 0 : g.time
  const p = g.mop && returnProgress < 0.5 ? cleaningPose(g, g.time) : pose(g, actorTime)
  if (level.rope) drawRope(b, m, g, t, p.mop?.y)
  drawBumpers(b, m, level, g, t)
  if (level.wall) obstruction(b, m, level.wall[0], 0.48, level.wall[1], true, level.room)
  if (lift) obstruction(b, m, tx + 0.16 * level.scale, 1.78 * level.scale, lift, false, level.room)
  if (level.urinal) drawRestroom(b, m, g, t)
  else drawBowl(m, g, t, tx, lift)
  if (level.quake) drawQuakeProps(b, m, level, g.time, g.motion)
  if (!g.mop) drawDog(b, m, g, t)
  drawBoss(b, m, g)
  drawActor(m, g, t, p, actorTime)
  mopSparkle(b, m, p, t)
  drawPests(b, m, g, t)
  foregroundWeather(b, m, t, level)
  // Under the aim arc and the stream, so it never hides them.
  drawGoalTag(m, g, tx)
  if (!g.ended && g.spent < TANK && !g.mop && !g.shotBlock) {
    if (showAim && forecast) aim(b, m, g, forecast, t, p.shotAngle)
  }
  stream(b, m, g)
  if (g.trickPop && g.time < g.trickPop.until && g.motion) {
    const tp = g.trickPop
    const life = clamp((g.time - tp.started) / (tp.until - tp.started), 0, 1)
    const tx = m.X(tp.x)
    const ty = m.Y(tp.y) - life * 32
    c.save()
    c.globalAlpha = life < 0.2 ? life / 0.2 : 1 - (life - 0.2) / 0.8
    c.font = `900 ${Math.round(clamp(m.u * 0.16, 13, 18))}px "Be Vietnam Pro", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", "Noto Sans SC", sans-serif`
    c.textAlign = 'center'
    c.strokeStyle = '#0e1116dd'
    c.lineWidth = 4
    c.strokeText(tp.text, tx, ty)
    c.fillStyle = '#e5c35c'
    c.fillText(tp.text, tx, ty)
    c.restore()
  }
  if (g.soClose && g.time < g.soClose.until) drawSoClose(m, g)
  if (!g.mop) drawSpeech(m, g, p)
  if (returning) {
    c.fillStyle = 'rgba(5,15,20,' + Math.sin(Math.PI * returnProgress).toFixed(3) + ')'
    c.fillRect(0, 0, w, h)
  }
}
