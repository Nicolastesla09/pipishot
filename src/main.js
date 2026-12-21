import { pauseMenu, results, ranking, publishDialog, srText } from './dialogs.js'
import { cleanName, fetchRank, submitScore, shouldOfferScore } from './world.js'
import { Sounds } from './audio.js'
import {
  career,
  recordWin,
  total,
  characterLevel,
  resetRun,
  canRevive,
  retryRun,
  reloadPenalty,
  srTier,
  recordSr,
  settleAbandoned,
  attemptSnapshot,
  reviveRun,
} from './ranking.js'
import { Game } from './game.js'
import { pickRandomToilet, defaultToilet } from './toilets.js'
import { TANK, clamp, STEP, telemetry, windAt } from './physics.js'
import { icon, logo, emblem, emblemDefs } from './icons.js'
import { draw, worldScale, setZoom, getZoom, setQualityCap, resizedAt } from './stage.js'
import { LANG_NAMES, detectLang, normalizeLang, t, weatherMeta, formatNumber } from './i18n.js'

const $ = (id) => document.getElementById(id)
document.querySelectorAll('[data-icon]').forEach((el) => (el.innerHTML = icon(el.dataset.icon)))
$('logo').src = logo
// Shared gradients for the skill-rank emblems (referenced by url(#srg-...) from every emblem).
document.body.insertAdjacentHTML('afterbegin', emblemDefs)
let game
let paused = false,
  last = performance.now(),
  accumulator = 0

// Reuse the original key so previously earned stars, audio and language settings survive.
const storageKey = 'pipi-duck-1'
let stored
try {
  stored = JSON.parse(localStorage.getItem(storageKey))
} catch {}
const data = career(stored)
let canSave = stored !== undefined
// A saved choice always wins; first visit follows the browser's preferred languages.
let boardCache = stored?.pid === data.pid && Number.isFinite(stored.boardCache?.at)
  && Array.isArray(stored.boardCache?.board?.top) ? stored.boardCache : null
let completed = Number.isSafeInteger(stored?.completed?.score) && stored.completed.score > 0
  ? stored.completed : null
let lang = stored?.lang ? normalizeLang(stored.lang) : detectLang()
const audio = new Sounds(stored?.sound !== false, stored?.haptics !== false)
// Per-stage bookkeeping for skill rating: aim supports at stage start and whether it is a retry.
let stage = { supports0: 0, retried: false }
let attemptDirty = false,
  lastAttemptSave = 0
let lastToilet = null
let lastTelAt = 0
let lastWindText = ''

function save() {
  try {
    localStorage.setItem(
      storageKey,
      JSON.stringify({ ...data, sound: audio.on, haptics: audio.haptics, lang, boardCache, completed }),
    )
    canSave = true
  } catch {
    canSave = false
  }
}

// HUD language pill: keeps aria-pressed in step with `lang` whichever control changed it.
function syncLangPills() {
  const group = $('lang')
  group.setAttribute('aria-label', t(lang, 'language'))
  for (const btn of group.querySelectorAll('button[data-lang]')) {
    btn.setAttribute('aria-pressed', btn.dataset.lang === lang)
    btn.title = LANG_NAMES[btn.dataset.lang]
  }
}

// Tier emblem at the left of the status pill: emblem only, name + SR in the tooltip / aria label.
function updateSrBadge() {
  const el = $('srBadge')
  const tier = srTier(data.sr, lang)
  if (el.dataset.tier !== tier.id) {
    el.innerHTML = emblem(tier.id)
    el.dataset.tier = tier.id
  }
  const label = srText(data.sr, lang)
  el.title = label
  el.setAttribute('aria-label', label)
  el.style.setProperty('--c', tier.color)
}

function applyLangUI() {
  syncLangPills()
  updateSrBadge()
  document.documentElement.lang = lang
  document.title = t(lang, 'pageTitle')
  $('field').setAttribute('aria-label', t(lang, 'fieldAria'))
  $('scene').setAttribute('aria-label', t(lang, 'sceneAria'))
  document.querySelector('.deck').setAttribute('aria-label', t(lang, 'controlsAria'))
  $('angleLabel').textContent = t(lang, 'angle')
  $('angle').setAttribute('aria-label', t(lang, 'angle'))
  $('angle').title = t(lang, 'angleTitle')
  $('powerLabel').textContent = t(lang, 'power')
  $('power').setAttribute('aria-label', t(lang, 'power'))
  $('dragHint').textContent = t(lang, 'dragHint')
  $('holdHint').textContent = t(lang, 'holdHint')
  $('fireKeyHint').textContent = t(lang, 'fireKeyHint')
  $('drinkKeyHint').textContent = t(lang, 'drinkKeyHint')
  $('supportKeyHint').textContent = t(lang, 'supportKeyHint')
  $('tank').title = t(lang, 'waterLeft')
  $('tank').setAttribute('aria-label', t(lang, 'waterLeft'))
  $('tip').title = t(lang, 'tipTitle')
  $('physics').title = t(lang, 'physicsTitle')
  $('ranking').title = t(lang, 'ranking')
  $('ranking').setAttribute('aria-label', t(lang, 'ranking'))
  $('sound').title = t(lang, 'sound') + ' (M)'
  $('sound').setAttribute('aria-label', t(lang, 'sound'))
  $('pause').title = t(lang, 'menu') + ' (Esc)'
  $('pause').setAttribute('aria-label', t(lang, 'menu'))
  const zoomEl = $('zoom')
  if (zoomEl) {
    zoomEl.setAttribute('aria-label', t(lang, 'zoomAria'))
    const zOut = zoomEl.querySelector('[data-zoom="out"]')
    const zFit = zoomEl.querySelector('[data-zoom="fit"]')
    const zIn = zoomEl.querySelector('[data-zoom="in"]')
    const z = getZoom()
    zOut.setAttribute('aria-label', t(lang, 'zoomOut'))
    zOut.title = t(lang, 'zoomOut') + ' (-)'
    zIn.setAttribute('aria-label', t(lang, 'zoomIn'))
    zIn.title = t(lang, 'zoomIn') + ' (+)'
    zFit.setAttribute('aria-label', t(lang, 'zoomFit'))
    zFit.title = t(lang, 'zoomFit') + ' (0)'
    zFit.textContent = z.mode === 'fit' ? t(lang, 'zoomFit') : z.percent + '%'
    zFit.setAttribute('aria-pressed', z.mode === 'fit')
  }
  if (game) {
    const score = data.run?.score || 0
    const streak = data.run?.streak || 0
    $('runScore').textContent = t(lang, 'runBadge', { score: formatNumber(score, lang) })
    if (score !== lastScore) {
      if (lastScore !== undefined) popScore()
      lastScore = score
    }
    const stEl = $('runStreak')
    stEl.hidden = streak < 1
    stEl.textContent = t(lang, 'streakShort', { n: streak })
    $('runBadge').setAttribute(
      'aria-label',
      t(lang, 'selectAria', { score: formatNumber(score, lang), streak }),
    )
    $('angle').setAttribute('aria-valuetext', t(lang, 'angleUnit', { n: game.angle }))
    $('power').setAttribute('aria-valuetext', t(lang, 'powerUnit', { n: game.power }))
  }
}

let lastScore
function popScore() {
  if (!game?.motion) return
  const badge = $('runBadge')
  badge.classList.remove('pop')
  requestAnimationFrame(() => badge.classList.add('pop'))
}
$('runBadge').addEventListener('animationend', () => $('runBadge').classList.remove('pop'))

function applyZoom(mode) {
  const z = setZoom(mode)
  const zoomEl = $('zoom')
  if (zoomEl) {
    const zFit = zoomEl.querySelector('[data-zoom="fit"]')
    zFit.textContent = z.mode === 'fit' ? t(lang, 'zoomFit') : z.percent + '%'
    zFit.setAttribute('aria-pressed', z.mode === 'fit')
  }
  if (game) draw(game)
}

function setLanguage(next) {
  const code = normalizeLang(next)
  if (code === lang && game) return
  lang = code
  if (game) game.setLang(lang)
  save()
  applyLangUI()
  if (game) {
    lastBottles = -1
    lastSupports = -1
    lastSupportActive = false
    lastRating = -1
    $('tip').querySelector('span').dataset.dirty = '1'
    updateEnvHUD(true)
    lastClock = null
    updateHUD()
    if (currentDialog) show(currentDialog, true)
    draw(game)
  }
}

function adjust(angle, power) {
  const a = $('angle'),
    p = $('power')
  game.angle = clamp(Math.round(angle), +a.min, +a.max)
  game.power = clamp(Math.round(power), +p.min, +p.max)
  a.value = game.angle
  p.value = game.power
  for (const input of [a, p]) {
    const frac = (input.value - input.min) / (input.max - input.min)
    input.style.setProperty('--v', frac * 100 + '%')
  }
  $('degrees').textContent = a.value + '°'
  $('percent').textContent = p.value + '%'
  a.setAttribute('aria-valuetext', t(lang, 'angleUnit', { n: a.value }))
  p.setAttribute('aria-valuetext', t(lang, 'powerUnit', { n: p.value }))
}

const modal = document.querySelector('dialog')
const fire = $('fire')
const scene = $('scene')
let drag,
  trigger,
  currentDialog,
  lastBottles = -1,
  lastSupports = -1,
  lastSupportActive = false,
  lastSpent = -1,
  lastRating = -1

function soundButton() {
  $('sound').innerHTML = icon(audio.on ? 'sound' : 'mute')
  $('sound').setAttribute('aria-pressed', audio.on)
}

function updateHUD() {
  updateStageHUD()
  if (game.spent !== lastSpent) {
    const water = (100 * (TANK - game.spent)) / TANK
    $('tank').querySelector('span').textContent = Math.ceil(water) + '%'
    $('tank').setAttribute('aria-valuenow', Math.ceil(water))
    $('tank').querySelector('.liquid div').style.width = water + '%'
    if (game.spent >= TANK) stop()
    lastSpent = game.spent
  }
  if (game.bottles !== lastBottles) {
    const drinkEl = $('drink')
    const dInfo = game.drinkInfo
    const slots = Math.max(3, game.bottles)
    if (drinkEl.children.length !== slots) {
      drinkEl.innerHTML = Array.from({ length: slots }, () => '<i>' + icon('bottle') + '</i>').join('')
    }
    for (const [i, bottle] of [...drinkEl.children].entries()) {
      bottle.classList.toggle('empty', i >= game.bottles)
    }
    drinkEl.style.setProperty('--drink-color', dInfo.color)
    drinkEl.setAttribute(
      'aria-label',
      t(lang, 'drinkAria', { n: game.bottles, name: dInfo.name, effect: dInfo.effect }),
    )
    drinkEl.title = t(lang, 'drinkTitle', {
      n: game.bottles,
      name: dInfo.name,
      effect: dInfo.effect,
    })
    lastBottles = game.bottles
  }
  const supActive = game.supportActive
  if (game.supports !== lastSupports || supActive !== lastSupportActive) {
    const sup = $('support')
    sup.querySelector('span').textContent = supActive ? 'ON' : String(game.supports)
    sup.classList.toggle('active', supActive)
    sup.classList.toggle('empty', game.supports <= 0 && !supActive)
    sup.setAttribute('aria-label', t(lang, 'supportAria', { n: game.supports }))
    sup.title = t(lang, 'supportTitle', { n: game.supports })
    lastSupports = game.supports
    lastSupportActive = supActive
  }
  const tip = $('tip')
  const status = tip.closest('.status')
  const tipSpan = tip.querySelector('span')
  const amount = game.accuracy + ' / ' + game.level.goals[0] + '%'
  if (tipSpan.textContent !== amount || tipSpan.dataset.dirty === '1') {
    tipSpan.textContent = amount
    delete tipSpan.dataset.dirty
    tip.setAttribute('aria-label', t(lang, 'tipAria', { acc: game.accuracy, goal: game.level.goals[0] }))
    const goal = game.level.goals[0]
    const reached = !!game.rating || game.accuracy >= goal
    tip.classList.toggle('won', reached)
    status.classList.toggle('won', reached)
    $('goalFill').style.setProperty('--p', Math.min(1, game.accuracy / goal).toFixed(3))
  }
  if (game.time >= game.noticeEnd) {
    $('notice').textContent = ''
    game.noticeEnd = undefined
  }
  if (game.rating !== lastRating) {
    lastRating = game.rating
  }
}

let lastClock = null,
  lastDrunk = null,
  lastMop = null,
  lastWc = null,
  lastFire = null
let releaseToFire = false
// Guard-dog clock, drunk tag and the Scrub button of the cleaning phase.
function updateStageHUD() {
  const active = !game.ended && !game.mop && !game.cleared && game.spent < TANK
  const block = active ? game.shotBlock : ''
  if (block && trigger != null) releaseToFire = true
  const waiting = !!block
  const fireKey = waiting ? 'fireWait' : releaseToFire && active ? 'fireRelease' : 'fire'
  const fireLabel = t(lang, fireKey)
  if (fireLabel !== lastFire) {
    $('fireText').textContent = fireLabel
    fire.setAttribute('aria-label', fireLabel)
    fire.classList.toggle('waiting', fireKey !== 'fire')
    if (fireKey !== 'fire') fire.setAttribute('aria-disabled', 'true')
    else fire.removeAttribute('aria-disabled')
    fire.querySelector('i').innerHTML = icon(waiting ? 'lock' : 'spray')
    lastFire = fireLabel
  }
  const left = game.mop ? null : game.timeLeft
  const sign = $('wcSign')
  const state = game.timeUp ? 'expired' : !active ? 'inactive' : waiting ? 'wait' : 'clear'
  const signText = t(lang, state === 'wait' ? 'fireWait' : state === 'expired' ? 'timeUpNote' : 'wcClear')
  const wcKey = left === null ? '' : state + ':' + lang
  if (wcKey !== lastWc) {
    sign.hidden = left === null
    sign.dataset.state = state
    $('wcIcon').innerHTML = state === 'clear' ? '✓' : icon('lock')
    const status = $('wcStatus')
    status.textContent = state === 'inactive' ? '' : signText
    status.title = state === 'wait' ? t(lang, block) : ''
    lastWc = wcKey
  }
  const clockEl = $('clock')
  const clockText = left === null ? '' : (left < 5 ? left.toFixed(1) : Math.ceil(left)) + 's'
  if (clockText !== lastClock) {
    clockEl.textContent = clockText ? '⏱ ' + clockText : ''
    clockEl.setAttribute('aria-label', t(lang, 'clockLabel') + ': ' + clockText)
    clockEl.classList.toggle('warn', left !== null && left < 5)
    lastClock = clockText
  }
  const drunkText = game.drunkLevel ? '🍺 ' + t(lang, 'drunk_' + game.drunkText) : ''
  if (drunkText !== lastDrunk) {
    $('drunkTag').hidden = !drunkText
    $('drunkTag').textContent = drunkText
    lastDrunk = drunkText
  }
  const mop = game.mop
  const key = mop ? lang + mop.done + (!game.mopReady ? 'b' : 'i') : ''
  if (key !== lastMop) {
    for (const id of ['angle', 'power', 'drink', 'support']) $(id).disabled = !!mop
    $('fire').hidden = !!mop
    $('mop').hidden = !mop
    if (mop) {
      $('mopText').textContent = !game.mopReady ? t(lang, 'mopBusy') : t(lang, 'mopBtn', { n: mop.done })
      $('mop').disabled = !game.mopReady
      $('mop').title = t(lang, 'mopHint')
      $('mop').setAttribute('aria-label', t(lang, 'mopHint'))
    }
    lastMop = key
  }
}

function pressMop() {
  if (paused || !game.mop) return
  game.mopPress()
  updateStageHUD()
}

function triggerSupport() {
  if (paused || game.ended || game.spent === TANK) return
  const used = game.useSupport()
  const notice = $('notice')
  notice.textContent = used
    ? t(lang, 'supportUsed')
    : game.supportActive
      ? t(lang, 'supportAlready')
      : t(lang, 'supportEmpty')
  game.noticeEnd = game.time + 1.8
  if (used && game.motion)
    $('support').animate?.([{ scale: '1.22' }, { scale: '1' }], {
      duration: 280,
      easing: 'ease-out',
    })
  updateHUD()
  draw(game)
}

function drink() {
  if (paused || game.ended || game.spent === TANK) return
  const dInfo = game.drinkInfo
  const used = game.drink()
  const notice = $('notice')
  notice.textContent = used
    ? t(lang, 'drinkGain', { name: dInfo.name, effect: dInfo.effect })
    : game.bottles
      ? t(lang, 'drinkFull')
      : t(lang, 'drinkEmpty')
  game.noticeEnd = game.time + 1.8
  if (used && game.motion) {
    $('tank').animate?.([{ filter: 'brightness(1.75)' }, { filter: 'brightness(1)' }], {
      duration: 450,
    })
  }
  updateHUD()
  draw(game)
}

function updateEnvHUD(force = false) {
  const now = performance.now()
  if (!force && now - lastTelAt < 75) return
  lastTelAt = now
  const weather = game.level.weather || 'calm'
  const wMeta = weatherMeta(weather, lang)
  const wSpeed = windAt(game.level, game.time, game.activeWindShield ?? 1)
  const hasWind =
    Math.abs(game.level.wind || 0) > 0 ||
    Math.abs(game.level.gust || 0) > 0 ||
    Math.abs(game.level.windShift || 0) > 0
  const showEnv = hasWind || weather !== 'calm'
  const windEl = $('wind')
  windEl.hidden = !showEnv
  if (showEnv) {
    const dir = wSpeed >= 0 ? '→' : '←'
    const label = hasWind
      ? (weather !== 'calm' && weather !== 'wind' ? wMeta.label + ' ' : '') +
        dir +
        ' ' +
        Math.abs(wSpeed).toFixed(1) +
        ' m/s'
      : wMeta.label
    if (force || label !== lastWindText) {
      windEl.innerHTML = '<i>' + icon(wMeta.icon) + '</i>' + label
      lastWindText = label
    }
  }
  const tel = telemetry(game)
  $('speedLabel').textContent = tel.live ? 'v' : 'v₀'
  $('speedValue').textContent = tel.v.toFixed(1) + ' m/s'
  $('accelValue').textContent = tel.a.toFixed(1) + ' m/s²'
  audio.ambientWeather(paused ? 'calm' : weather, wSpeed)
}

function start(index, keepToilet = false, mop = false) {
  disarmNewRun()
  $('notice').textContent = ''
  stop()
  if (modal.open) modal.close()
  document.activeElement?.blur()
  const toilet =
    mop?.toilet || (keepToilet && lastToilet
      ? lastToilet
      : lastToilet === null
        ? defaultToilet(index)
        : pickRandomToilet(lastToilet))
  lastToilet = toilet
  game = new Game(index, !matchMedia('(prefers-reduced-motion: reduce)').matches, toilet, {
    seed: data.seed,
    orderVersion: data.run.orderVersion,
    lang,
    points: total(data),
    bottles: data.run.bottles,
    supports: data.run.supports,
    mop,
  })
  game.feedback = (event) => {
    audio.play(event)
  }
  stage = { supports0: game.supports, retried: !!data.run.retried }
  paused = false
  drag = null
  currentDialog = null
  lastBottles = lastSupports = lastSpent = lastRating = -1
  lastSupportActive = false
  lastClock = lastDrunk = lastMop = lastWc = lastFire = null
  adjust(game.angle, game.power)
  applyLangUI()
  updateEnvHUD(true)
  updateHUD()
  draw(game)
  const note = mop
    ? t(lang, 'revivedNote')
    : ''
  if (note) {
    $('notice').textContent = note
    game.noticeEnd = game.time + 3.4
  }
}

// Retry the current stage: same stage and toilet, inventory as it is now, streak lost.
function retryStage() {
  const res = retryRun(data, game)
  if (!res.ok) {
    $('notice').textContent = t(lang, res.reason === 'ended' ? 'retryEndedNote' : 'retryUsedNote')
    game.noticeEnd = game.time + 2.2
    return
  }
  // The attempt thrown away here is settled as a loss, so a retry never dodges an SR drop.
  const abandoned = settleAbandoned(data)
  save()
  start(res.index, true)
  if (abandoned) srNotice(abandoned.delta)
}

function srNotice(delta, prefix = '') {
  if (!delta) return
  $('notice').textContent =
    prefix + t(lang, 'srAbandonNote', { n: (delta > 0 ? '+' : '\u2212') + Math.abs(delta) })
  game.noticeEnd = game.time + 3.5
}

// New run wipes the score, so from the menu it takes two taps within 3 s.
let newRunArmed = false,
  newRunTimer = 0
function disarmNewRun() {
  clearTimeout(newRunTimer)
  newRunArmed = false
}
function confirmNewRun() {
  if (newRunArmed) {
    disarmNewRun()
    startNewRun()
    return
  }
  newRunArmed = true
  newRunTimer = setTimeout(() => {
    newRunArmed = false
    if (currentDialog === 'pause') show('pause', true)
  }, 3000)
  show('pause', true)
}

function startNewRun() {
  disarmNewRun()
  // Abandoning a stage in progress through New Run settles that attempt as a loss too.
  settleAbandoned(data)
  rememberCompletedRun()
  resetRun(data)
  save()
  start(0, false)
}

function stop() {
  trigger = null
  releaseToFire = false
  game?.tap(false)
  audio.flow(0)
  fire.classList.remove('held')
}

function shoot(source) {
  if (trigger !== null || paused || game.spent >= TANK) return
  trigger = source
  game.tap(true)
  updateStageHUD()
  if (game.firing) {
    fire.classList.add('held')
    audio.flow(game.activePower)
  }
}

let world
let worldSeq = 0
let publishing = false
let proposal
let publishOrigin
let nameError = false
let editingNickname = false

function rememberCompletedRun() {
  const { score, streak } = data.run
  if (score > (completed?.score || 0)) {
    completed = { score, streak }
    save()
  }
}

function acceptBoard(board) {
  if (!board || board.error) return
  const { projectedRank, ...confirmed } = board
  boardCache = { at: Date.now(), board: confirmed }
  save()
}

function rankView(deviceOpen) {
  return {
    cache: boardCache, nameError, editingName: editingNickname, deviceOpen,
    candidate: manualCandidate(), busy: publishing,
  }
}

function manualCandidate() {
  if (!data.name) return null
  const score = Math.max(completed?.score || 0, data.bestScore)
  const board = world && !world.error ? world : boardCache?.board
  if (score > (board?.myScore || 0)) {
    return { score, streak: completed?.score === score ? completed.streak : data.bestStreak }
  }
  if (board?.myScore > 0 && data.name !== board.myName) {
    return { score: board.myScore, streak: 0 }
  }
  return null
}

async function refreshWorld(candidate) {
  const seq = ++worldSeq
  const board = await fetchRank(data.pid, candidate)
  if (seq !== worldSeq) return
  world = board
  acceptBoard(board)
  if (currentDialog === 'ranking') show('ranking', true)
  return board
}

function offerScore(candidate, origin) {
  if (publishing || !candidate) return
  proposal = { ...candidate, name: data.name }
  publishOrigin = origin
  show('publish')
}

function closeOffer() {
  proposal = null
  if (publishOrigin === 'newrun') startNewRun()
  else show(publishOrigin || 'result')
}

async function confirmPublish() {
  if (currentDialog !== 'publish' || publishing || !proposal?.name) return
  const candidate = proposal
  publishing = true
  show('publish', true)
  const board = await submitScore({ pid: data.pid, ...candidate })
  publishing = false
  if (board && !board.error) {
    ++worldSeq
    world = board
    acceptBoard(board)
    if (proposal === candidate && currentDialog === 'publish') {
      proposal = null
      if (publishOrigin === 'newrun') startNewRun()
      show('ranking')
    }
    await refreshWorld()
  } else if (proposal === candidate && currentDialog === 'publish') {
    proposal.error = board?.error || 0
    show('publish', true)
  } else if (currentDialog === 'ranking') {
    show('ranking', true)
  }
}

async function offerFinishedRun(gameAtFinish) {
  const { score, streak } = data.run
  if (score <= 0) return
  const board = await refreshWorld(score)
  if (game === gameAtFinish && currentDialog === 'result' && shouldOfferScore(board, score)) {
    offerScore({ score, streak, estimate: board.projectedRank }, 'result')
  }
}
let checkingNewRun = false
async function endOrRestart() {
  if (checkingNewRun) return
  const oldGame = game
  const { score, streak } = data.run
  if (currentDialog === 'result' && canRevive(data, game) && score > 0) {
    checkingNewRun = true
    rememberCompletedRun()
    const board = await refreshWorld(score)
    checkingNewRun = false
    if (game !== oldGame || currentDialog !== 'result') return
    if (shouldOfferScore(board, score)) {
      offerScore({ score, streak, estimate: board.projectedRank }, 'newrun')
      return
    }
  }
  startNewRun()
}
function show(mode, keep = false) {
  // keep: re-render in place (language/sound/haptics toggles) without losing scroll or focus.
  if (!keep) disarmNewRun()
  const scroll = keep ? modal.scrollTop : 0
  const deviceOpen = keep && !!modal.querySelector('.device-fold[open]')
  const oldName = keep && mode === 'ranking' ? $('nameInput') : null
  const draft = oldName?.value
  const editingName = !!oldName && document.activeElement === oldName
  const selection = editingName ? [oldName.selectionStart, oldName.selectionEnd] : null
  const focused = keep ? document.activeElement?.closest?.('#panel [data-action]')?.dataset.action : null
  paused = true
  drag = null
  game.interruptStream()
  stop()
  audio.ambientWeather('calm', 0)
  currentDialog = mode
  const screen = {
    pause: () => pauseMenu(game, audio.haptics, lang, data, audio.on, newRunArmed, { zoom: getZoom() }),
    ranking: () => ranking(data, canSave, lang, world, rankView(deviceOpen)),
    result: () => results(game, data, lang),
    publish: () => publishDialog(proposal, publishing, lang),
  }
  $('panel').innerHTML = (screen[mode] || screen.ranking)()
  modal.dataset.mode = mode
  if (!modal.open) modal.showModal()
  const again = focused && [...$('panel').querySelectorAll('[data-action]')].find((el) => el.dataset.action === focused)
  const newName = $('nameInput')
  if (oldName && newName) newName.value = draft
  if (selection && newName) {
    $('nameInput').focus({ preventScroll: true })
    $('nameInput').setSelectionRange(...selection)
  } else if (again) again.focus({ preventScroll: true })
  else $('panel').querySelector('.big').focus({ preventScroll: true })
  modal.scrollTop = scroll
}

function closeNameEditor() {
  editingNickname = false
  nameError = false
  show('ranking', true)
  modal.querySelector('[data-action="open-name"]').focus()
}

function resume() {
  if (currentDialog === 'publish') {
    closeOffer()
    return
  }
  if (game.ended) {
    if (currentDialog !== 'result') show('result')
    return
  }
  disarmNewRun()
  modal.close()
  paused = false
  currentDialog = null
  updateEnvHUD(true)
}

function action(name) {
  audio.play('click')
  if (name.startsWith('lang:')) {
    setLanguage(name.slice(5))
    return
  }
  if (name.startsWith('zoom:')) {
    applyZoom(name.slice(5))
    show('pause', true)
    return
  }
  if (name === 'sound' && !$('sound').matches(':focus-visible')) $('sound').blur()
  switch (name) {
    case 'sound':
      audio.toggle()
      save()
      soundButton()
      updateEnvHUD(true)
      if (currentDialog === 'pause') show('pause', true)
      break
    case 'haptics':
      audio.toggleHaptics()
      save()
      show('pause', true)
      break
    case 'reset':
    case 'retry':
      retryStage()
      break
    case 'newrun':
      if (currentDialog === 'pause') confirmNewRun()
      else endOrRestart()
      break
    case 'ranking':
    case 'edit-name':
      proposal = null
      nameError = false
      editingNickname = name === 'edit-name'
      world = undefined
      show('ranking')
      if (editingNickname) $('nameInput').focus()
      refreshWorld()
      break
    case 'open-name':
      editingNickname = true
      show('ranking', true)
      $('nameInput').focus()
      break
    case 'cancel-name':
      closeNameEditor()
      break
    case 'refresh-rank':
      refreshWorld()
      break
    case 'offer-score':
      offerScore(manualCandidate(), 'ranking')
      break
    case 'confirm-score':
      confirmPublish()
      break
    case 'cancel-score':
      closeOffer()
      break
    case 'pause':
      show(name)
      break
    case 'revive': {
      const res = reviveRun(data, game)
      if (!res.ok) break
      save()
      start(res.index, true, data.run.cleaning)
      break
    }
    case 'resume':
      resume()
      break
    case 'next':
      start(data.run.round, false)
      break
  }
}

document.addEventListener('pointerdown', () => audio.unlock(), true)
$('lang').onclick = (e) => {
  const btn = e.target.closest('button[data-lang]')
  if (!btn) return
  action('lang:' + btn.dataset.lang)
  btn.blur()
}
$('zoom').onclick = (e) => {
  const btn = e.target.closest('button[data-zoom]')
  if (btn) {
    audio.play('click')
    applyZoom(btn.dataset.zoom)
    btn.blur()
  }
}
// Secondary touches do not necessarily produce a click while the primary
// pointer is captured by the fire button.
$('drink').onpointerdown = (e) => {
  if (e.button !== 0) return
  e.preventDefault()
  drink()
}
$('drink').onclick = (e) => {
  if (!e.detail && !e.pointerType) drink()
}
$('support').onpointerdown = (e) => {
  if (e.button !== 0) return
  e.preventDefault()
  triggerSupport()
}
$('support').onclick = (e) => {
  if (!e.detail && !e.pointerType) triggerSupport()
}
for (const id of ['ranking', 'sound', 'pause']) $(id).onclick = () => action(id)
$('mop').onclick = pressMop
$('runBadge').onclick = () => action('ranking')
$('srBadge').onclick = () => action('ranking')
modal.addEventListener('cancel', (e) => {
  e.preventDefault()
  if (currentDialog === 'ranking' && editingNickname) closeNameEditor()
  else resume()
})
modal.addEventListener('submit', (e) => {
  if (e.target.id !== 'nameForm') return
  e.preventDefault()
  const name = cleanName($('nameInput').value)
  if (name.length < 2) {
    nameError = true
    show('ranking', true)
    $('nameInput').focus()
    return
  }
  data.name = name
  save()
  closeNameEditor()
})
modal.onclick = (e) => {
  if (e.target === modal) resume()
  else {
    const button = e.target.closest('[data-action]')
    if (button) action(button.dataset.action)
  }
}
for (const id of ['angle', 'power']) {
  $(id).oninput = () => adjust($('angle').value, $('power').value)
}
scene.onpointerdown = (e) => {
  if (paused || game.mop || drag || e.button !== 0) return
  scene.setPointerCapture(e.pointerId)
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, angle: game.angle, power: game.power }
  scene.style.cursor = 'grabbing'
}
scene.onpointermove = (e) => {
  if (!drag || e.pointerId !== drag.id) return
  const s = clamp(worldScale() * 0.033, 2.45, 5)
  adjust(drag.angle - (e.clientY - drag.y) / s, drag.power + (e.clientX - drag.x) / s)
}
scene.onlostpointercapture = () => {
  drag = null
  scene.style.cursor = ''
}
fire.onpointerdown = (e) => {
  if (e.button !== 0 || paused) return
  e.preventDefault()
  fire.setPointerCapture(e.pointerId)
  shoot(e.pointerId)
}
fire.onpointerup =
  fire.onpointercancel =
  fire.onlostpointercapture =
    (e) => {
      if (trigger === e.pointerId) stop()
    }
fire.oncontextmenu = (e) => e.preventDefault()
fire.onclick = (e) => {
  if (e.detail === 0 && e.pointerType !== 'touch' && trigger === null) {
    shoot('assist')
    setTimeout(() => {
      if (trigger === 'assist') stop()
    }, 300)
  }
}
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return
  audio.unlock()
  if (paused) {
    if (e.code === 'KeyP' && !e.repeat && currentDialog === 'pause') resume()
    if (e.repeat && e.code === 'Space') e.preventDefault()
    return
  }
  if (game.mop && (!e.target.closest('button') || e.target.closest('#mop')) &&
    (e.code === 'Space' || e.code === 'Enter')) {
    e.preventDefault()
    if (!e.repeat) pressMop()
    return
  }
  if (e.code === 'Space' || (e.code === 'Enter' && e.target === fire)) {
    if (e.target.closest('button') && e.target !== fire && e.target.matches(':focus-visible')) return
    e.preventDefault()
    if (!e.repeat) shoot(e.code)
    return
  }
  const arrows = { ArrowUp: [1, 0], ArrowDown: [-1, 0], ArrowRight: [0, 1], ArrowLeft: [0, -1] }
  if (arrows[e.code] && !game.mop) {
    if (e.target.tagName === 'INPUT') return
    e.preventDefault()
    const [a, p] = arrows[e.code]
    adjust(game.angle + a, game.power + p)
  }
  if (e.repeat) return
  if (e.code === 'Escape' || e.code === 'KeyP') {
    e.preventDefault()
    action('pause')
  }
  if (e.code === 'KeyB') drink()
  if (e.code === 'KeyH') triggerSupport()
  if (e.key === '+' || e.key === '=') applyZoom('in')
  if (e.key === '-' || e.key === '_') applyZoom('out')
  if (e.key === '0') applyZoom('fit')
  if (e.code === 'KeyM') action('sound')
  if (e.code === 'KeyR') action('reset')
})
document.addEventListener('keyup', (e) => {
  if (trigger === e.code) stop()
})
function loseFocus() {
  if (!paused && (game.firing || game.drops.length || game.level.move || game.level.timeLimit || game.mop)) show('pause')
  game.interruptStream()
  stop()
  drag = null
}
window.addEventListener('blur', loseFocus)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) loseFocus()
})
// Persist the latest accuracy of the running attempt when the page goes away.
const flushAttempt = () => {
  if (attemptDirty && data.attempt) {
    save()
    attemptDirty = false
  }
}
window.addEventListener('pagehide', flushAttempt)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) flushAttempt()
})

function finish() {
  data.run.active = false
  game.sr = recordSr(data, {
    level: game.level,
    index: game.index,
    accuracy: game.accuracy,
    goals: game.level.goals,
    time: game.time - (game.began ?? game.time),
    supportsUsed: Math.max(0, stage.supports0 - game.supports),
    retried: stage.retried,
  })
  attemptDirty = false
  updateSrBadge()
  if (game.rating) {
    game.score = recordWin(data, game, lang)
  } else {
    // Run over: persist zeroed inventory until player starts a New Run.
    data.run.bottles = game.bottles
    data.run.supports = game.supports
  }
  game.rankPoints = total(data)
  game.evolution = characterLevel(game.rankPoints, lang)
  save()
  audio.play(game.rating ? 'win' : 'lose')
  show('result')
  if (!game.rating && !canRevive(data, game) && !data.run.worldOffered) {
    data.run.worldOffered = true
    rememberCompletedRun()
    save()
    offerFinishedRun(game)
  }
}
// Frame-time governor: if the device cannot hold ~45 fps, step the canvas pixel density
// down (2 -> 1.5 -> 1.25 -> 1). It never steps back up, which avoids oscillation.
const QUALITY_STEPS = [1.5, 1.25, 1]
let quality = 2,
  govFrom = performance.now() + 2000,
  govSum = 0,
  govCount = 0,
  govSlow = 0,
  govWindow = 0
function govern(now, dt) {
  if (document.hidden || paused || dt > 250 || now < govFrom || resizedAt() + 2000 > now) {
    // Warm-up, pause, tab switch or a recent resize: restart the measurement window.
    govSum = govCount = govSlow = govWindow = 0
    return
  }
  if (!govWindow) govWindow = now
  govSum += dt
  govCount++
  if (dt > 40) govSlow++
  if (now - govWindow < 1500) return
  const average = govSum / govCount,
    slowShare = govSlow / govCount
  govSum = govCount = govSlow = govWindow = 0
  // A steady 30 Hz cadence (battery saver) is smooth, not overloaded: require real drops.
  if (average <= 22 || slowShare < 0.1) return
  const effective = Math.min(window.devicePixelRatio, quality)
  const next = QUALITY_STEPS.find((step) => step < effective - 0.01)
  if (!next) return
  quality = next
  govFrom = now + 2000
  setQualityCap(next)
}
// Persist "this stage is in progress" as soon as it is really played (water fired or an aim support
// used) and keep the saved inventory current, so a reload cannot be used as a free retry.
function syncActiveRun(now) {
  const run = data.run
  if (game.ended || game.mop || game.cleared) return
  let dirty = false
  if (!run.active) {
    if (game.spent <= 0 && !game.supportActive && !game.level.timeLimit) return
    run.active = true
    dirty = true
  } else if (run.bottles !== game.bottles || run.supports !== game.supports) dirty = true
  if (dirty) {
    run.bottles = game.bottles
    run.supports = game.supports
  }
  // Snapshot of the attempt (accuracy so far, supports used) so a reload can be settled as a loss.
  const used = Math.max(0, stage.supports0 - game.supports)
  if (!data.attempt || data.attempt.acc !== game.accuracy || data.attempt.used !== used) {
    data.attempt = attemptSnapshot(game, used, stage.retried)
    attemptDirty = true
  }
  if (dirty || (attemptDirty && now - lastAttemptSave > 1000)) {
    save()
    attemptDirty = false
    lastAttemptSave = now
  }
}
function frame(now) {
  govern(now, now - last)
  accumulator += Math.min(0.1, (now - last) / 1000)
  last = now
  if (!paused) {
    while (accumulator >= STEP) {
      game.step()
      accumulator -= STEP
    }
    syncActiveRun(now)
    updateHUD()
    updateEnvHUD(false)
    if (!game.firing) fire.classList.remove('held')
    audio.flow(game.firing ? Math.round(game.activePower) : 0)
    draw(game)
    if (game.mop && data.run.cleaning && game.mop.done !== data.run.cleaning.done) {
      data.run.cleaning.done = game.mop.done
      save()
    }
    if (game.mop?.complete) {
      data.run.cleaning = null
      save()
      game.endMop()
      lastSpent = lastBottles = -1
      $('notice').textContent = t(lang, 'mopReady')
      game.noticeEnd = game.time + 2.2
      updateHUD()
    }
    if (game.ended) finish()
  } else accumulator = 0
  requestAnimationFrame(frame)
}
soundButton()
applyLangUI()
// A page that was closed or reloaded in the middle of a stage pays for it (see reloadPenalty).
// The abandoned attempt is settled in SR first (from the accuracy it had reached), then the run
// penalty applies as before.
const abandonedOnLoad = settleAbandoned(data)
const reloaded = reloadPenalty(data)
if (reloaded || abandonedOnLoad || !stored?.seed || !stored?.run) save()
start(data.run.round || 0, false, data.run.cleaning)
if (reloaded) {
  $('notice').textContent = t(lang, reloaded === 'retry' ? 'reloadRetryNote' : 'reloadLostNote')
  game.noticeEnd = game.time + 4
  if (abandonedOnLoad?.delta)
    $('notice').textContent +=
      ' · ' + t(lang, 'srAbandonNote', { n: (abandonedOnLoad.delta > 0 ? '+' : '\u2212') + Math.abs(abandonedOnLoad.delta) })
}
requestAnimationFrame(frame)
