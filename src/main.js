import { groupTile, lobbyControls, versusCard, streamerCard } from './lobby.js'
import { Party, lastParty, partyAvailable, partyCard } from './party.js'
import { AUTH_REQUIRED, disableGoogleAutoSelect, googleButton, logout, preloadGoogle, session, setNickname } from './auth.js'
import { pauseMenu, holdCard, silentPause, replayDialog, metDialog, dareDialog, results, ranking, publishDialog, pauseWorldRank, srText } from './dialogs.js'
import { cleanName, fetchRank, submitScore, shouldOfferScore } from './world.js'
import { standing } from './titles.js'
import { st } from './share-i18n.js'
import { cardFile, copyText, downloadFile, gameLink, scoreLink, shareText } from './share.js'
import { dareLink, dareOf, dareRef, fetchDare, nightOf, publishDare, rivalOf } from './challenge.js'
import { Theatre } from './clip.js'
import { rt } from './replay-i18n.js'
import { modesDialog, trialCard, trialGoal, trialName, trialPause, trialShort } from './modes.js'
import { stageInvite, tt } from './trial-i18n.js'
import { openDuel } from './duelplay.js'
import { duo } from './duo-i18n.js'
import { bothDone, newPass, swapTurns, takeTurn, whoPlays } from './pass.js'
import { handCard, passPick, passResult, player } from './duocards.js'
import { cleanRoom, hearRival, rivalMay, Room, roomLink, roomRef } from './online.js'
import { roomCard, roomResult } from './roomcards.js'
import { decode, encode, isCustom, shuffle } from './custom.js'
import { loadDraft, makerCard, saveDraft } from './maker.js'
import { loadStream, saveStream, shownBoard, shownName } from './streamer.js'
import { activeBrews, BREWS, DRINK_IDS } from './bar.js'
import { keepBest, loadProgress, saveProgress } from './progress.js'
import { signOf } from './specials.js'
import { dayAfter, dayCode, dayOf, isStageCode, randomStage, trialOf, trialResult } from './trial.js'
import { stageImage } from './challenge-scenes.js'
import { validId } from './dare.js'
import { campaignCode, parseStageCode } from './stage-codes.js'
import { readStageResult, stagePointsText, stageResultOf, stageResultQuery, stageResultText, writeStageResult } from './stage-result.js'
import { beginTry, bestOf, dailyText, loadBook, saveBook, settleTry, streakOf, TRIES, triesLeft, triesOf } from './daily.js'
import { dayKey } from './reality.js'
import { Sounds } from './audio.js'
import {
  career,
  recordWin,
  total,
  characterLevel,
  resetRun,
  rememberStage,
  canRevive,
  retryRun,
  reloadPenalty,
  srTier,
  recordSr,
  settleAbandoned,
  attemptSnapshot,
  reviveRun,
  BOTTLE_TYPES,
  setBottles,
} from './ranking.js'
import { Game, SLOWMO } from './game.js'
import { pickRandomToilet, defaultToilet, toiletForRoom, toiletPool } from './toilets.js'
import { isOldPlace } from './places.js'
import { campaignLength, levelAt, ROOM_COUNT } from './levels.js'
import { cardFor, finishTurn } from './director.js'
import { TANK, clamp, STEP, windAt } from './physics.js'
import { gravityMps2, toMps } from './units.js'
import { bandOf, speedColor } from './bio.js'
import { quakeState } from './hazards.js'
import { hauntAt, haunts, schedule, dealCast, countStage, meet, standIn, picturesOf, forcedCast } from './haunt.js'
import { icon, logo, emblem, emblemDefs } from './icons.js'
import { clampZoom, wheelZoom, ZOOM_MIN, ZOOM_MAX } from './zoom.js'
import { draw, challengeFrame, setGhost, worldScale, setZoom, getZoom, setRenderQuality, resizedAt, figureSpan, setQuiet } from './stage.js'
import { renderGovernor } from './render-quality.js'
import { pickChatter } from './character.js'
import { director } from './comedy.js'
import { cueForCategory } from './voices.js'
import { langMenu } from './langmenu.js'
import { preload, sceneNames, picture, loaded } from './scenes.js'
import { starterLevel, finishStarter, STARTER_STAGES, STARTER_DONE, COACH_SECONDS } from './starter.js'
import { detectLang, normalizeLang, t, weatherMeta, formatNumber, oneDecimal, fixtureName, HTML_LANG } from './i18n.js'
import { part } from './lang/index.js'
import { setFont } from './fonts.js'
import './install.js'
import { rasterise } from './plates.js'
import { startAttract, stopAttract } from './attract.js'

const $ = (id) => document.getElementById(id)
const launch = $('launch')
let launching = true
document.querySelectorAll('[data-icon]').forEach((el) => (el.innerHTML = icon(el.dataset.icon)))
$('logo').src = logo
// Shared gradients for the skill-rank emblems (referenced by url(#srg-...) from every emblem).
document.body.insertAdjacentHTML('afterbegin', emblemDefs)
rasterise()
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
let account = null
let guestOffer = null
let pendingClaim = false
let gateReturnDialog = null
let runOwner = typeof stored?.runOwner === 'string' ? stored.runOwner : null
let accountWorld = stored?.accountWorld || null
const rankCache = () => AUTH_REQUIRED && account ? accountWorld?.cache : boardCache
const ownName = () => (AUTH_REQUIRED ? account?.name || '' : data.name)
// What cards show: in Streamer Mode never his name.
const stream = loadStream()
const displayData = () => (AUTH_REQUIRED || stream.on ? { ...data, name: shownName(ownName(), stream, lang) } : data)
const eligibleRun = () => {
  if (!AUTH_REQUIRED) return true
  if (!account) return !runOwner || runOwner === 'guest'
  return !runOwner || runOwner === 'guest' || runOwner === account.id
}
const guestBestScore = () => Math.max(completed?.score || 0, data.run?.score || 0, data.bestScore || 0)
let lang = stored?.lang ? normalizeLang(stored.lang) : detectLang()
const audio = new Sounds(stored?.sound !== false, stored?.haptics !== false)
// Per-stage bookkeeping for skill rating: aim supports at stage start and whether it is a retry.
let stage = { supports0: 0, retried: false }
const supportsUsed = () => Math.max(0, stage.supports0 - game.supports)
// The campaign stage set aside, untouched, while he plays something else. Null when that was opened by link.
let home = null
// Playing outside the campaign: 3 AM, or a trial (the daily puzzle and the other modes).
const NIGHT = '3am'
const apart = () => !!(game?.silent || game?.trial)
// What the address asks for: a code to play at once, or null.
function linkedMode() {
  const query = new URLSearchParams(location.search)
  if (query.get('mode') === NIGHT) return NIGHT
  if (query.get('mode') === 'daily') return dayCode(dayKey())
  const code = query.get('play')
  // A stage he built opens again after a reload. Anybody else needs the link that proves it can be done.
  if (isCustom(code) && code !== loadDraft()) return null
  // A puzzle of a day still to come stays shut.
  return trialOf(code) && !(dayOf(code) > dayKey()) ? code : null
}
const linked = linkedMode()
const unproven = !linked && isCustom(new URLSearchParams(location.search).get('play'))
// The daily puzzle: his book, and the go under way ({ day, n }, n < 0 in practice), if water has flowed.
let book = loadBook(),
  go = null
// Standalone special stages still keep their own best scores.
const progress = loadProgress()
// The run he has been dared to beat: { dare, night }, where the link came from, and its ghost.
let dare = null,
  dareFrom = null,
  rival = null,
  met = { state: 'loading' },
  pass = null, // two people taking turns on this device (src/pass.js)
  room = null, // two people on two devices (src/online.js) ...
  roomRound = 0, // ... and the round of it that is on screen
  roomView = {}, // what its card shows beside the room itself: { busy, error, code, seconds }
  roomTimer = 0,
  ghostOn = true,
  made = null, // the link made from the last turn: { game, state, link }
  building = loadDraft(), // the challenge he is building (src/maker.js)
  lastTurn = null, // the last finished turn worth seeing again ...
  replayed = null // ... and the one on show
let attemptDirty = false,
  lastAttemptSave = 0
let lastToilet = null
let lastWindAt = 0

function save() {
  try {
    localStorage.setItem(
      storageKey,
      JSON.stringify({ ...data, sound: audio.on, haptics: audio.haptics, lang, boardCache, completed, runOwner, accountWorld }),
    )
    canSave = true
  } catch {
    canSave = false
  }
}

// SR badge hidden: ranking is strictly Best Single-Run Score and World Top.
function updateSrBadge() {
  const el = $('srBadge')
  if (!el) return
  el.hidden = true
  el.innerHTML = ''
}

function applyLangUI() {
  hudLang.sync(lang)
  updateSrBadge()
  document.documentElement.lang = HTML_LANG[lang]
  setFont(lang)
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
  $('ranking').title = t(lang, 'ranking')
  $('ranking').setAttribute('aria-label', t(lang, 'ranking'))
  $('sound').title = t(lang, 'sound') + ' (M)'
  $('sound').setAttribute('aria-label', t(lang, 'sound'))
  $('hold').title = t(lang, 'pause') + ' (P)'
  $('hold').setAttribute('aria-label', t(lang, 'pause') + ' (P)')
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
  $('cam').textContent = duo(lang, 'cam')
  $('skipStarter').textContent = t(lang, 'starterSkip')
  $('skipStarter').hidden = game?.starter === undefined || data.starter === STARTER_DONE
  $('notice').classList.toggle('coach', game?.starter !== undefined)
  document.body.classList.toggle('silent', !!game?.silent)
  document.body.classList.toggle('trial', !!game?.trial)
  $('noise').hidden = !game?.silent
  $('noiseLabel').textContent = t(lang, 'noiseLabel')
  if (game?.silent) {
    $('runScore').textContent = t(lang, 'silentMode')
    $('runStreak').hidden = true
    $('runBadge').setAttribute('aria-label', t(lang, 'silentTitle'))
    $('angle').setAttribute('aria-valuetext', t(lang, 'angleUnit', { n: game.angle }))
    $('power').setAttribute('aria-valuetext', t(lang, 'powerUnit', { n: game.power }))
    // The guidance is painted in the room; screen readers get it from the play field.
    $('scene').setAttribute('aria-label', t(lang, 'silentGuide'))
    if (game.noticeEnd === undefined) $('notice').textContent = ''
  } else if (game?.trial) {
    const name = pass ? player(lang, whoPlays(pass)) : trialShort(game.code, lang)
    $('runScore').textContent = name
    $('runStreak').hidden = true
    $('runBadge').setAttribute('aria-label', name)
    $('angle').setAttribute('aria-valuetext', t(lang, 'angleUnit', { n: game.angle }))
    $('power').setAttribute('aria-valuetext', t(lang, 'powerUnit', { n: game.power }))
  } else if (game?.starter !== undefined) {
    const pill = t(lang, 'starterPill', { n: game.starter + 1 })
    $('runScore').textContent = pill
    $('runStreak').hidden = true
    $('runBadge').setAttribute('aria-label', pill)
    $('angle').setAttribute('aria-valuetext', t(lang, 'angleUnit', { n: game.angle }))
    $('power').setAttribute('aria-valuetext', t(lang, 'powerUnit', { n: game.power }))
  } else if (game) {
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

const upright = matchMedia('(max-width: 740px) and (orientation: portrait)')
// On upright phones weather shares the zoom row. Streamer Mode reserves that corner for the camera.
function placeWind() {
  const next = upright.matches && !stream.on ? $('zoom') : $('speed')
  if (next.previousElementSibling !== $('wind')) next.before($('wind'))
}
upright.addEventListener('change', placeWind)

// On a phone held upright the top line may not run under the logo or the buttons: its icons go first,
// then its letters shrink.
const statusLine = document.querySelector('.status')
function fitStatus() {
  statusLine.classList.remove('tight')
  statusLine.style.fontSize = statusLine.style.maxWidth = ''
  if (!upright.matches) return
  const room = document.querySelector('.tools').getBoundingClientRect().left - Math.max(0, $('logo').getBoundingClientRect().right) - 8
  const over = () => statusLine.offsetWidth > room
  if (over()) statusLine.classList.add('tight')
  for (let size = parseFloat(getComputedStyle(statusLine).fontSize); size > 8.5 && over(); size -= 0.5)
    statusLine.style.fontSize = size - 0.5 + 'px'
  if (over()) statusLine.style.maxWidth = room + 'px'
}
const statusWidth = new ResizeObserver(fitStatus)
for (const el of [statusLine, $('logo'), document.querySelector('header')]) statusWidth.observe(el)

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
  audio.cancelVoices()
  if (game) game.setLang(lang)
  save()
  applyLangUI()
  if (game) {
    lastBottles = -1
    lastSupports = -1
    lastSupportActive = false
    $('tip').querySelector('span').dataset.dirty = '1'
    updateEnvHUD(true)
    lastClock = null
    updateHUD()
    // A rule or a drink that is still up says itself again.
    const banner = $('realityBanner')
    if (!banner.hidden && banner.classList.contains('rule')) sayRule()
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
  p.classList.toggle('coach-power', game.starter === 1 && game.power < 64)
  for (const input of [a, p]) {
    const frac = (input.value - input.min) / (input.max - input.min)
    input.style.setProperty('--v', frac * 100 + '%')
  }
  $('degrees').textContent = a.value + '°'
  $('percent').textContent = p.value + '%'
  a.setAttribute('aria-valuetext', t(lang, 'angleUnit', { n: a.value }))
  p.setAttribute('aria-valuetext', t(lang, 'powerUnit', { n: p.value }))
}

const modal = $('panel').parentElement
const fire = $('fire')
const scene = $('scene')
let drag,
  trigger,
  currentDialog,
  lastBottles = -1,
  lastSupports = -1,
  lastSupportActive = false,
  lastSpent = -1

const tankEl = $('tank')
const tankValue = tankEl.querySelector('span')
const tankFill = tankEl.querySelector('.liquid div')

function setIcon(el, name) {
  if (el.dataset.icon === name) return
  el.dataset.icon = name
  el.innerHTML = icon(name)
}

function soundButton() {
  setIcon($('sound'), audio.on ? 'sound' : 'mute')
  $('sound').setAttribute('aria-pressed', audio.on)
}

function updateHUD() {
  updateStageHUD()
  tankEl.classList.toggle('evaporating', !!game.evaporating)
  if (game.spent !== lastSpent) {
    const water = (100 * (TANK - game.spent)) / TANK
    const percent = String(Math.ceil(water))
    const fill = Math.round(water * 10) / 10 + '%'
    const p = game.stamina
    if (tankEl.getAttribute('aria-valuenow') !== percent) {
      tankValue.textContent = percent + '%'
      tankEl.setAttribute('aria-valuenow', percent)
    }
    if (tankFill.style.width !== fill) tankFill.style.width = fill
    tankEl.classList.toggle('low-pressure', p < 60 && p >= 28)
    tankEl.classList.toggle('sputter', p < 28)
    if (game.spent >= TANK) stop()
    lastSpent = game.spent
  }
  if (game.bottles !== lastBottles) {
    const drinkEl = $('drink')
    const dInfo = game.drinkInfo
    const slots = Math.max(3, game.bottles)
    drinkEl.innerHTML = '<span class="bottle-slots" aria-hidden="true">' +
      Array.from({ length: slots }, (_, i) => {
        const type = game.bottleTypes[i]
        const { color, icon: glyph } = BOTTLE_TYPES[type || 'classic']
        return '<i class="' + (type ? i === 0 ? 'next' : '' : 'empty') +
          '" style="--drink-color:' + color + '">' + icon(glyph) + '</i>'
      }).join('') + '</span>' +
      (dInfo ? '<small aria-hidden="true">' + t(lang, 'nextBottleShort', {
        name: dInfo.name,
        n: formatNumber(dInfo.waterRefill * 100 / TANK, lang),
      }) + '</small>' : '')
    drinkEl.style.setProperty('--drink-color', dInfo?.color || '#4fc3f7')
    const label = dInfo ? t(lang, 'drinkAria', {
      n: game.bottles, name: dInfo.name, effect: dInfo.effect,
    }) : t(lang, 'drinkEmpty')
    drinkEl.setAttribute('aria-label', label)
    drinkEl.title = label
    lastBottles = game.bottles
  }
  if (game.silent) updateNoise()
  updateBar()
  updateRival()
  const supActive = game.supportActive
  if (game.supports !== lastSupports || supActive !== lastSupportActive) {
    const sup = $('support')
    sup.querySelector('span').textContent = supActive ? t(lang, 'supportOn') : String(game.supports)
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
}

// The noise meter of 3 AM, with its mark where the hallway light comes on.
function updateNoise() {
  const el = $('noise')
  const n = Math.round(game.silent.noise)
  const changed = el.getAttribute('aria-valuenow') !== String(n)
  if (changed) {
    el.setAttribute('aria-valuenow', n)
    el.querySelector('b').textContent = n
    el.querySelector('.fill').style.width = n + '%'
  }
  if (changed || el.dataset.lang !== lang) {
    el.dataset.lang = lang
    el.setAttribute('aria-label', t(lang, 'noiseAria', { n }))
  }
  el.classList.toggle('lit', game.silent.lit)
}
// The ghost's own noise: a number on its button and a mark on the meter. In a trial, its percentage.
let lastRival = ''
function updateRival() {
  const on = !!rival && apart()
  const s = on && rival.game.silent
  const n = !on ? 0 : s ? Math.round(s.outcome ? s.peak : s.noise) : rival.game.accuracy
  const end = !on ? '' : s ? s.outcome && (s.outcome === 'win' ? 'won' : 'lost') : rival.game.rating ? 'won' : rival.game.ended ? 'lost' : ''
  const key = on ? [n, end, ghostOn, lang].join() : ''
  if (key === lastRival) return
  lastRival = key
  document.body.classList.toggle('dared', on)
  $('rival').hidden = !on
  const mark = $('noise').querySelector('em')
  mark.hidden = !on || !ghostOn
  if (!on) return
  mark.style.left = n + '%'
  $('rival').querySelector('span').textContent = n + (s ? '' : '%') + (end === 'won' ? ' \u2713' : end ? ' \u2717' : '')
  $('rival').setAttribute('aria-pressed', ghostOn)
  $('rival').setAttribute('aria-label', rt(lang, 'ghostShow'))
  $('rival').title = rt(lang, 'ghostShow')
}
function toggleGhost() {
  ghostOn = !ghostOn
  setGhost(ghostOn ? rival?.game : null)
  updateRival()
  if (currentDialog === 'met' || currentDialog === 'hand') show(currentDialog, true)
  else draw(game)
}

let lastClock = null,
  lastDrunk = null,
  lastMop = null,
  lastWc = null,
  lastFire = null
let releaseToFire = false
// Guard-dog clock, drunk tag and the Scrub button of the cleaning phase.
function updateStageHUD() {
  const active = !game.ended && !game.mop && !game.cleared && game.spent < TANK && !game.silent?.outcome
  const block = active ? game.shotBlock : ''
  if (block && trigger != null) releaseToFire = true
  const waiting = !!block
  // Say why he has stopped, while he is busy overhearing.
  if ((block === 'eavesdropWait' || block === 'breathWait') && game.noticeEnd === undefined) {
    $('notice').textContent = t(lang, block)
    game.noticeEnd = game.time + 3.8
  }
  const fireKey = waiting ? 'fireWait' : releaseToFire && active ? 'fireRelease' : 'fire'
  const releaseCue = game.starter === 2 && active && trigger != null && (waiting || game.bossState?.warning)
  const fireLabel = releaseCue ? duo(lang, 'releaseNow') : t(lang, fireKey)
  if (fireLabel !== lastFire) {
    $('fireText').textContent = fireLabel
    fire.setAttribute('aria-label', fireLabel)
    fire.classList.toggle('waiting', releaseCue || fireKey !== 'fire')
    if (fireKey !== 'fire') fire.setAttribute('aria-disabled', 'true')
    else fire.removeAttribute('aria-disabled')
    setIcon(fire.querySelector('i'), waiting ? 'lock' : 'spray')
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
    const glyph = $('wcIcon')
    if (state === 'clear') {
      if (glyph.textContent !== '✓') glyph.textContent = '✓'
      delete glyph.dataset.icon
    } else setIcon(glyph, 'lock')
    const status = $('wcStatus')
    status.textContent = state === 'inactive' ? '' : signText
    status.title = state === 'wait' ? (block === 'soakWait' ? tt(lang, block) : t(lang, block)) : ''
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
  if (game.bar || game.silent || paused || game.ended || game.spent === TANK) return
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

// The open bar: one button for each drink. A working drink's button empties as its time runs out.
let lastBar = ''
function updateBar() {
  const el = $('bar')
  if (el.hidden !== !game.bar) {
    el.hidden = !game.bar
    document.body.classList.toggle('open-bar', !!game.bar)
  }
  if (!game.bar) return
  if (el.dataset.lang !== lang) {
    el.dataset.lang = lang
    el.setAttribute('aria-label', tt(lang, 'name_free'))
    el.innerHTML = DRINK_IDS.map((id, i) => {
      const label = tt(lang, 'd_' + id) + ': ' + tt(lang, 'e_' + id)
      return '<button type="button" class="stepped" data-brew="' + id + '" style="--drink-color:' + BREWS[id].color + '" title="' + label + '" aria-label="' + label +
        '" aria-keyshortcuts="' + ((i + 1) % 10) + '"><em aria-hidden="true"></em>' + icon('d_' + id) + '<span>' + tt(lang, 'd_' + id) + '</span></button>'
    }).join('')
    lastBar = ''
  }
  const list = activeBrews(game.level, game.time)
  const key = list.map((it) => it.id + Math.ceil((it.until - game.time) * 5)).join()
  if (key === lastBar) return
  lastBar = key
  for (const button of el.children) {
    const it = list.find((it) => it.id === button.dataset.brew)
    const left = it ? (it.until - game.time) / (it.until - it.from) : 0
    button.classList.toggle('on', !!it)
    button.classList.toggle('ending', !!it && it.until - game.time < 1.5)
    const fill = 'scaleX(' + Number(left.toFixed(3)) + ')'
    if (button.firstChild.style.transform !== fill) button.firstChild.style.transform = fill
  }
}
function serve(id) {
  if (paused || !game.bar) return
  const drink = game.serve(id)
  if (!drink) return
  // The mystery bottle says at once what was in it.
  const pair = activeBrews(game.level, game.time).map((it) => it.id)
  const kick = pair.includes('coffee') && pair.includes('energy')
  ruleBanner(() => {
    const name = tt(lang, 'd_' + drink.id)
    const extra = (kick ? ' ' + tt(lang, 'kickback') : '') + (drink.out ? ' ' + tt(lang, 'pushedOut', { name: tt(lang, 'd_' + drink.out) }) : '')
    return [tt(lang, 'e_' + drink.id) + extra, drink.secret ? tt(lang, 'itWas', { name }) : name]
  }, 3500)
  if (game.motion) $('tank').animate?.([{ filter: 'brightness(1.75)' }, { filter: 'brightness(1)' }], { duration: 450 })
  updateHUD()
  draw(game)
}

function drink() {
  if (game.bar || game.silent || paused || game.ended || game.spent === TANK) return
  const used = game.drink()
  if (used && game.starter === undefined && !game.trial) {
    setBottles(data.run, game.bottleTypes)
    save()
  }
  const dInfo = game.lastDrink
  const notice = $('notice')
  const drinkLine = used ? pickChatter('drink', lang) : ''
  notice.textContent = used
    ? '“' + drinkLine + '” ' + dInfo.effect
    : game.bottles
      ? t(lang, 'drinkFull')
      : t(lang, 'drinkEmpty')
  if (used && drinkLine) audio.playVoiceCue(cueForCategory('drink', drinkLine, lang, { priority: 2 }))
  game.noticeEnd = game.time + 1.8
  if (used && game.motion) {
    $('tank').animate?.([{ filter: 'brightness(1.75)' }, { filter: 'brightness(1)' }], {
      duration: 450,
    })
  }
  updateHUD()
  draw(game)
}

const windEl = $('wind')
const windIcon = windEl.querySelector('i')
const windVane = windEl.querySelector('.wind-dir')
const windText = windEl.querySelector('span')
const windBars = windEl.querySelector('.wind-bars')

function updateEnvHUD(force = false) {
  updatePhysicsHUD(force)
  const now = performance.now()
  if (!force && now - lastWindAt < 75) return
  lastWindAt = now
  // Ambient rain adds slippery ground but does not change the wind physics.
  const climate = game.level.weather || 'calm'
  const weather = game.level.wetGround && (climate === 'calm' || climate === 'wind') ? 'rain' : climate
  const wSpeed = windAt(game.level, game.time, game.activeWindShield ?? 1)
  const hasWind =
    game.level.encounter === 'snowman' ||
    Math.abs(game.level.wind || 0) > 0 ||
    Math.abs(game.level.gust || 0) > 0 ||
    Math.abs(game.level.windShift || 0) > 0
  const showEnv = hasWind || weather !== 'calm'
  windEl.toggleAttribute('hidden', !showEnv)
  if (showEnv) {
    const wMeta = weatherMeta(weather, lang)
    const absW = Math.abs(wSpeed)
    const dir = wSpeed >= 0 ? 'right' : 'left'
    const lvl = !hasWind ? 0 : absW >= 4 ? 3 : absW >= 2 ? 2 : absW >= 0.4 ? 1 : 0
    windEl.classList.toggle('grav-only', weather === 'lowgrav' && !hasWind)
    windEl.classList.toggle('wind-mild', lvl === 1)
    windEl.classList.toggle('wind-strong', lvl === 2)
    windEl.classList.toggle('wind-gale', lvl === 3)
    windVane.toggleAttribute('hidden', !lvl)
    windBars.toggleAttribute('hidden', !lvl)
    if (lvl) {
      if (windVane.dataset.dir !== dir) windVane.dataset.dir = dir
      if (windBars.dataset.lvl !== String(lvl)) windBars.dataset.lvl = lvl
    }
    setIcon(windIcon, wMeta.icon)
    const text = hasWind
      ? (weather === 'calm' || weather === 'wind' || weather === 'lowgrav' ? '' : wMeta.label + ' · ') +
        t(lang, 'windLabel') + ' ' + decimal(toMps(absW)) + THIN + 'm/s'
      : wMeta.label
    if (windEl.title !== text) {
      windText.textContent = text
      windEl.title = text
      windEl.setAttribute('aria-label', text)
    }
  }
  audio.ambientWeather(paused ? 'calm' : weather, wSpeed)
  updateQuakeHUD()
  updateHaunt()
}

// Numbers on screen are SI, from the single unit system in units.js.
const THIN = '\u2009'
const decimal = (n) => oneDecimal(n, lang)
let lastPhysAt = 0
let lastPhys = ''
// Called every frame; the DOM is written at about 15 Hz and only when the text changes. The velocity
// chip exists only on life-size stages, where the number is a life-size one.
function updatePhysicsHUD(force = false) {
  const now = performance.now()
  if (!force && now - lastPhysAt < 64) return
  lastPhysAt = now
  const el = $('speed')
  const showSpeed = !!game.level.reality && !game.mop
  el.toggleAttribute('hidden', !showSpeed)
  const live = showSpeed && game.firing && game.exitMps > 0
  // Kept in the layout while nothing flows, so the row does not jump.
  el.classList.toggle('idle', !live)
  if (live) {
    const value = decimal(game.exitMps)
    const text = value + lang
    if (text !== lastPhys) {
      lastPhys = text
      const label = t(lang, 'velocityLabel') + ' ' + value + THIN + 'm/s'
      el.textContent = 'v ' + value + THIN + 'm/s'
      el.dataset.band = bandOf(game.exitMps)
      el.style.setProperty('--v-color', speedColor(game.exitMps))
      el.title = label
      el.setAttribute('aria-label', label)
    }
  }
  const low = game.level.weather === 'lowgrav'
  const grav = $('grav')
  grav.toggleAttribute('hidden', !low)
  if (low) {
    const g = decimal(gravityMps2(game.level)) + THIN + 'm/s\u00b2'
    const label = t(lang, 'gravityLabel') + ' ' + g
    if (grav.title !== label) {
      grav.querySelector('span').textContent = 'g ' + g
      grav.title = label
      grav.setAttribute('aria-label', label)
    }
  }
}

// Reality Check and boss stages: a big banner before the stage. It never blocks input and leaves by itself.
let bannerTimer = 0
const RULE_MS = 6000
// Special stages and trials show their rules above the room.
let ruleWords = null
// Where the signs at the top end, the webcam's corner among them when it is up there.
const hudBottom = () => Math.max(...['header', '#env-hud'].map((s) => document.querySelector(s)?.getBoundingClientRect().bottom || 0))
// A hazard may appear after the intro and wrap to a new row on a phone.
new ResizeObserver(() => {
  const banner = $('realityBanner')
  if (!banner.hidden && !banner.classList.contains('beside'))
    banner.style.top = Math.round(hudBottom() + 4) + 'px'
}).observe($('env-hud'))

function sayRule() {
  const [text, title] = ruleWords()
  $('realityBanner').querySelector('b').textContent = title
  $('realityBanner').querySelector('span').textContent = text
}
function ruleBanner(words, ms = RULE_MS) {
  const el = $('realityBanner')
  clearTimeout(bannerTimer)
  el.classList.remove('boss', 'beside')
  el.classList.add('rule')
  ruleWords = words
  sayRule()
  el.style.animationDuration = ms + 'ms'
  el.querySelector('em').textContent = ''
  const under = hudBottom()
  el.style.top = Math.round(under + 4) + 'px'
  el.style.maxWidth = ''
  void el.offsetWidth // restart the animation
  el.hidden = false
  bannerTimer = setTimeout(() => (el.hidden = true), ms)
}
function realityBanner() {
  const el = $('realityBanner')
  clearTimeout(bannerTimer)
  el.hidden = true
  if (!game.level.reality || game.mop || game.starter !== undefined || game.trial) return
  const boss = !!game.level.boss
  el.classList.remove('rule')
  el.style.animationDuration = ''
  el.classList.toggle('boss', boss)
  const title = game.level.boss?.kind === 'visit' ? 'visitProTitle' : 'bossProTitle'
  el.querySelector('b').textContent = t(lang, boss ? title : 'realityCheck')
  el.querySelector('span').textContent = t(lang, boss ? 'bossProMode' : 'realityScale')
  el.querySelector('em').textContent = t(lang, 'realityBonus')
  // A slim toast right under the HUD, so the men's room stays in view.
  const under = hudBottom()
  el.style.top = Math.round(under + 4) + 'px'
  el.classList.remove('beside')
  el.style.maxWidth = ''
  void el.offsetWidth // restart the animation
  el.hidden = false
  // On a short landscape screen there is no height to spare: it sits in the HUD row, after the chips.
  if (innerHeight <= 560 && innerWidth > innerHeight) {
    const row = $('env-hud').getBoundingClientRect()
    const used = Math.max(0, ...[...$('env-hud').children].map((chip) => chip.getBoundingClientRect().right))
    el.classList.add('beside')
    el.style.maxWidth = Math.floor(row.right - used - 8) + 'px' // long wording wraps to two rows
    el.style.top = Math.round(row.top) + 'px'
  }
  bannerTimer = setTimeout(() => (el.hidden = true), 2800)
}

const signEl = $('sign')
const signIcon = signEl.querySelector('i')
const signFill = signEl.querySelector('em')
const signText = signEl.querySelector('span')
let lastSign = ''
function updateSign() {
  const s = (game.level.encounter || game.level.wild || game.level.wetGround || game.level.specialRule || game.trial?.rule) && !game.mop && !game.ended && !game.cleared
    ? signOf(game.level, game.time) : null
  signEl.toggleAttribute('hidden', !s)
  if (!s) return
  const key = s.key + ':' + lang
  if (key !== lastSign) {
    signText.textContent = tt(lang, 'sg_' + s.key)
    lastSign = key
  }
  setIcon(signIcon, s.icon)
  if (signEl.dataset.state !== s.state) signEl.dataset.state = s.state
  const fill = 'scaleX(' + Math.round(s.fill * 20) / 20 + ')'
  if (signFill.style.transform !== fill) signFill.style.transform = fill
}
// A shudder in the hand when something comes at the screen, once for each time. An act is met once it
// has begun; one whose pictures have not come by then gives way to another.
let lastLunge = '',
  lastAct = null
function updateHaunt() {
  if (paused || game.ended) return
  if (game.cast && haunts(game.level)) updateCast()
  const h = hauntAt(game.level, game.time, game.motion, game.cast)
  if (h?.phase !== 'lunge') return
  const key = game.index + ':' + h.round
  if (key === lastLunge) return
  lastLunge = key
  audio.vibrate([60, 40, 140], 0)
}
function updateCast() {
  for (const act of schedule(game.level, game.cast, game.motion).acts) {
    const entry = game.cast[act.slot + (game.cast[0] === '@')]
    if (act.from > game.time + 0.3) break
    if (act.from > game.time) {
      if (picturesOf(entry).some((name) => !picture(name))) game.recast(act.slot, standIn(data.scares, game.cast))
    } else if (game.time < act.end && !(lastAct?.game === game && lastAct.from === act.from)) {
      lastAct = { game, from: act.from }
      if (game.cast[0] === '@') continue
      data.scares = meet(data.scares, entry)
      save()
    }
  }
}
// #scare=ID on localhost: that act, 3 s into any stage.
const scareFromHash = () =>
  ['localhost', '127.0.0.1'].includes(location.hostname) ? forcedCast(new URLSearchParams(location.hash.slice(1)).get('scare') || '') : undefined
// The acts for a horror stage about to be made.
function castFor(planned) {
  const forced = scareFromHash()
  if (forced) return forced
  if (!haunts(planned)) return undefined
  const cast = dealCast(data.scares)
  data.scares = countStage(data.scares)
  return cast
}
let lastQuake = null
function updateQuakeHUD() {
  updateSign()
  const q = game.level.quake
  const state = q ? quakeState(game.level, game.time) : null
  audio.rumble(state && !paused && !game.ended ? state.env : 0)
  const key = q ? state.phase + lang : ''
  if (key === lastQuake) return
  lastQuake = key
  const el = $('quake')
  el.hidden = !q
  if (!q) return
  el.dataset.phase = state.phase
  const label = t(lang, state.phase === 'burst' ? 'quakeNow' : state.phase === 'warn' ? 'quakeWarn' : 'quakeCalm')
  el.title = label
  el.setAttribute('aria-label', label)
  el.querySelector('span').textContent = label
}

// Local testing only: #fixture=trough puts every arcade stage on that fixture.
const testFixture = () =>
  ['localhost', '127.0.0.1'].includes(location.hostname)
    ? new URLSearchParams(location.hash.slice(1)).get('fixture')
    : null

// For pictures of the office places: #room=70 puts every arcade stage there, #snake has the snake look in.
function officeFromHash() {
  if (!['localhost', '127.0.0.1'].includes(location.hostname)) return {}
  const hash = new URLSearchParams(location.hash.slice(1))
  const room = Number(hash.get('room'))
  return { ...(room >= 0 && hash.get('room') && room < ROOM_COUNT && { place: room }), ...(hash.has('snake') && { snake: true }) }
}

// For trying visit stages: #visit or #visit=6 (who drops by), on localhost only.
function visitFromHash() {
  if (!['localhost', '127.0.0.1'].includes(location.hostname)) return undefined
  const found = location.hash.match(/^#visit(?:=([0-7]|1[1-5]|devs|flatter))?$/)
  return found ? (found[1] === undefined ? true : /\d/.test(found[1]) ? Number(found[1]) : found[1]) : undefined
}

// Play Starter step `starter` instead of a campaign stage. Nothing it does reaches the career.
const startStarter = (step, startPaused = false) => start(step, false, false, startPaused, step)
// The stage that comes now: the next Starter step while one is left, else the run's own.
const startNext = () => (data.starter < STARTER_DONE ? startStarter(data.starter) : start(data.run.round || 0, false))
const starterLosses = [0, 0, 0]
let lastFlow = -Infinity
function skipStarter() {
  // Never while the stream runs, or right after: the finger may be aiming for Fire.
  if (trigger !== null || game.firing || performance.now() - lastFlow < 600) return
  audio.play('click')
  leaveStarter()
}
function leaveStarter(startPaused = false) {
  finishStarter(data, { skipped: true })
  save()
  start(data.run.round || 0, false, false, startPaused)
}
// A signed-in player with a world score has nothing to practise: move on, at once if he has not
// fired, else when this step is over.
async function leaveStarterIfRanked() {
  const id = account.id
  const board = await fetchRank(data.pid, undefined, id)
  if (account?.id !== id || data.starter === STARTER_DONE || !(board?.myScore > 0)) return
  if (game?.starter === undefined || game.ended || game.spent || game.supportActive) {
    finishStarter(data, { skipped: true })
    save()
    applyLangUI()
    if (currentDialog) show(currentDialog, true)
    return
  }
  const dialog = currentDialog
  leaveStarter(paused)
  if (dialog) show(dialog)
  else if (accountGate.open && accountMode === 'title') showAccountGate('title')
}

function start(index, keepToilet = false, mop = false, startPaused = false, starter = undefined) {
  guestOffer = null
  $('notice').textContent = ''
  stop()
  if (modal.open) modal.close()
  document.activeElement?.blur()
  const practice = starter !== undefined
  const card = practice ? undefined : cardFor(data.run, data.seed, index)
  const planned = practice ? starterLevel(starter, lang) : levelAt(index, data.seed, lang, data.run.orderVersion, data.run.day, card)
  const toilet =
    mop?.toilet || planned.toiletId || (keepToilet && lastToilet && (!isOldPlace(planned.room) || toiletPool(planned.room).includes(lastToilet))
      ? lastToilet
      : toiletForRoom(planned.room, lastToilet))
  lastToilet = toilet
  const cast = practice ? undefined : castFor(planned)
  game = new Game(index, !matchMedia('(prefers-reduced-motion: reduce)').matches, toilet, {
    seed: data.seed,
    orderVersion: data.run.orderVersion,
    day: data.run.day,
    card,
    lang,
    points: total(data),
    bottles: data.run.bottles,
    bottleTypes: data.run.bottleTypes,
    supports: data.run.supports,
    streak: data.run.streak,
    mop,
    fixture: testFixture(),
    // Every step starts with the same full pockets, and nobody drops by while he learns.
    ...(practice && { starter, bottles: undefined, bottleTypes: undefined, supports: undefined, streak: 0 }),
    // Stuck twice on a step: the whole aim line comes on by itself, free.
    helped: practice && starterLosses[starter] >= 2,
    visit: practice ? undefined : visitFromHash(),
    ...(!practice && officeFromHash()),
    cast,
  })
  for (const name of (cast || []).flatMap(picturesOf)) preload(name)
  game.feedback = (event) => {
    audio.play(event)
  }
  game.onVoice = (cue) => audio.playVoiceCue(cue)
  stage = { supports0: game.supports, retried: !!data.run.retried }
  if (!practice) {
    rememberStage(data, game.level, toilet)
    save()
    // This stage's pictures, if the preload has not fetched them, then the next one's while he plays.
    const next = levelAt(index + 1, data.seed, lang, data.run.orderVersion, data.run.day, cardFor(data.run, data.seed, index + 1))
    for (const name of [...sceneNames(game.level), ...sceneNames(next)]) preload(name)
  } else if (starter === STARTER_STAGES - 1) {
    // Its men's room wants person 0; the real first stage comes next.
    const first = levelAt(data.run.round || 0, data.seed, lang, data.run.orderVersion, data.run.day)
    for (const name of [...sceneNames(game.level), ...sceneNames(first)]) preload(name)
  }
  present(startPaused)
  const note = mop
    ? t(lang, 'revivedNote')
    : ''
  if (note) {
    $('notice').textContent = note
    game.noticeEnd = game.time + 3.4
  }
}

// Put the game just made or brought back on screen, and set it running unless it starts paused.
function present(startPaused) {
  theatre.close()
  paused = startPaused
  if (paused) audio.mood('')
  drag = null
  currentDialog = null
  lastBottles = lastSupports = lastSpent = -1
  lastSupportActive = false
  lastClock = lastDrunk = lastMop = lastWc = lastFire = null
  $('noise').removeAttribute('aria-valuenow')
  adjust(game.angle, game.power)
  applyLangUI()
  updateEnvHUD(true)
  updateHUD()
  draw(game)
  syncModalClasses()
  realityBanner()
  if (!paused) {
    last = performance.now()
    accumulator = 0
    scheduleFrame()
  }
}

// ---- 3 AM and the trials: games of their own, which nothing in the career ever sees ---------------
// The address says what is played, so that a reload comes back here and settles nothing.
const modeQuery = (code) => (code === NIGHT ? '?mode=' : '?play=') + code
function setModeURL(code) {
  try {
    const url = new URL(location.href)
    const result = readStageResult(url.searchParams, code)
    for (const key of ['mode', 'play', 'c', 'room', 'scene', 'party']) url.searchParams.delete(key)
    if (url.hash.startsWith('#c=')) url.hash = ''
    // In a room, a reload leads back to it.
    if (room?.id) {
      url.searchParams.set('room', room.id)
      code = null
    }
    // A dare keeps its own address, so that a reload opens it again.
    if (code && dare && dareFrom?.id) url.searchParams.set('c', dareFrom.id)
    else if (code && dare && dareFrom) url.hash = 'c=' + dareFrom.sealed
    else if (code) url.searchParams.set(code === NIGHT ? 'mode' : 'play', code)
    writeStageResult(url.searchParams, url.searchParams.has('play') ? result : null)
    history.replaceState(history.state, '', url)
  } catch {}
}
// `keep`: the card in front stays up while the stage behind it changes.
function startApart(code, startPaused = false, keep = false) {
  guestOffer = null
  go = null
  $('notice').textContent = ''
  stop()
  if (!keep) {
    if (modal.open) modal.close()
    document.activeElement?.blur()
  }
  const how = code === NIGHT ? { silent: true, silentVersion: dare?.dare.v, lang } : { trial: code, trialVersion: party?.playing ? party.data.v : dare?.dare.mode === code ? dare.dare.v : undefined, lang }
  game = new Game(0, !matchMedia('(prefers-reduced-motion: reduce)').matches, null, how)
  game.feedback = (event) => audio.play(event)
  game.onVoice = (cue) => audio.playVoiceCue(cue)
  for (const name of sceneNames(game.level)) preload(name)
  // The ghost starts when he does, and plays by the step, never by the clock.
  rival = roomOn() ? rivalOf({ mode: code, log: '' }, lang) : dare && rivalOf(dare.dare, lang)
  if (roomOn()) hearRival(rival, room.state.them)
  setGhost(ghostOn && rival ? rival.game : null)
  present(startPaused)
}
// ---- Dares ----------------------------------------------------------------------------------------
// A link to somebody's night. It is fetched, played through once to see how it ended, and shown with
// the rules before anything starts. If it cannot be compared fairly, that is said, and the same room is
// there to practise.
async function openDare() {
  met = { state: 'loading' }
  show('met')
  const got = await fetchDare(dareFrom)
  // He would not wait and is playing already: leave him to it.
  if (currentDialog !== 'met') return
  track(got.error ? 'dare-' + got.error : 'dare-open')
  if (!got.error) {
    dare = got
    startApart(got.dare.mode, true)
  }
  met = { state: got.error || 'ready', night: got.night, mode: got.dare?.mode || got.mode || NIGHT }
  show('met')
}
function practise() {
  dare = null
  setModeURL(met.mode)
  startApart(met.mode)
}
const inviteText = () => {
  if (!apart()) {
    const code = made?.code || campaignCode(game)
    const name = code ? trialName(code, lang) : game.level.name
    if (game.ended) {
      const points = made?.result?.points
      const label = points === undefined ? name : name + ' · ' + stagePointsText(points, lang)
      return stageInvite(lang, label, game.accuracy, game.level.room)
    }
    return tt(lang, 'stageDarePlay', { name, goal: game.level.goals[0] })
  }
  if (made?.game === game && made.result && game.trial) {
    const name = trialName(game.code, lang)
    const friend = readStageResult(new URLSearchParams(location.search), game.code)?.hit
    if (Number.isInteger(friend)) return name + ' · ' + game.accuracy + '% vs ' + friend + '% · ' + duo(lang, 'rematch') + '?'
    return stageInvite(lang, name, game.accuracy, game.level.room)
  }
  const night = nightOf(game)
  if (game.trial)
    return tt(lang, night.won ? 'dareWin' : 'dareLoss', { name: trialName(game.code, lang), score: formatNumber(night.score, lang), acc: night.acc })
  return rt(lang, night.won ? 'dareWin' : night.outcome === 'alarm' ? 'dareLoss' : 'dareShort', { n: night.peak, acc: night.acc })
}
function dareImage(game) {
  if (game.silent) return stageImage(game.level)
  if (!game.trial || parseStageCode(game.code)?.kit || (game.level.pest && isStageCode(game.code))) return 'frame'
  return isStageCode(game.code) ? stageImage(game.level) : ''
}
// Never briefly flash a different deal while the actual scene's assets load.
async function showStageFrame(img, source, code) {
  const scene = new Game(0, true, null, { trial: code, lang: source.lang })
  const assets = sceneNames(scene.level)
  assets.forEach(preload)
  const until = performance.now() + 4000
  await new Promise(requestAnimationFrame)
  while (!assets.every(loaded)) {
    if (!img.isConnected || game !== source || performance.now() >= until) return
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  if (!img.isConnected || game !== source) return
  const frame = challengeFrame(source, scene)
  if (!frame) return
  frame.className = img.className
  frame.setAttribute('aria-hidden', 'true')
  img.replaceWith(frame)
  return frame
}

// Copy and native share must see the same completed URL, even on a slow connection.
// Only the game canvas goes to the server. The account, dialog and HUD are outside it.
async function prepareStageLink(mine, rendering) {
  const actions = $('panel').querySelector('.dare-actions')
  const buttons = actions.querySelectorAll('button')
  buttons.forEach(button => { button.disabled = true })
  actions.setAttribute('aria-busy', 'true')
  const status = $('panel').querySelector('.share-toast')
  status.textContent = rt(lang, 'making')
  let id = 'none'
  try {
    const frame = await rendering
    if (!frame || !frame.isConnected || made !== mine) return
    const encode = quality => new Promise(resolve => frame.toBlob(resolve, 'image/jpeg', quality))
    let photo = await encode(0.8)
    if (photo?.size > 128 * 1024) photo = await encode(0.62)
    if (!photo || photo.size > 128 * 1024 || !frame.isConnected || made !== mine) return
    const res = await fetch('/api/stage-frame?play=' + mine.code, {
      method: 'POST', credentials: 'omit', body: photo, signal: AbortSignal.timeout(3500),
    })
    if (res.ok) {
      const data = await res.json()
      if (validId(data.id)) id = data.id
    }
  } catch {} // Offline or rate limited: the code still plays, without a misleading room photo.
  finally {
    mine.link += '&frame=' + id
    status.textContent = ''
    actions.removeAttribute('aria-busy')
    buttons.forEach(button => { button.disabled = false })
  }
}
const madeView = () => ({ state: made.state, invite: inviteText(), canShare: !!navigator.share, image: dareImage(made.game) })

// Prepare the attachment while publishing, so opening the share sheet keeps the user's activation.
async function prepareDarePhoto(mine) {
  if (!navigator.canShare || !mine.game.silent) return
  try {
    const response = await fetch(dareImage(mine.game))
    if (!response.ok) return
    const blob = await response.blob()
    if (blob.type === 'image/jpeg') mine.photo = new File([blob], 'pipishot-0317.jpg', { type: blob.type })
  } catch {} // Link sharing still works when the image is unavailable.
}
// One link per turn, made only when asked for.
async function makeDare(again = false) {
  if (!apart()) {
    if (game.starter !== undefined) return
    const code = campaignCode(game)
    if (!code) return
    const result = stageResultOf(game)
    made = { game, state: 'ready', code, result, link: gameLink() + stageResultQuery(code, result, game.level) }
    track('stage-dare-made')
    show('dare')
    return
  }
  if (!game.ended || (isCustom(game.code) && !game.rating)) return
  // Campaign rematches stay percentage contests, even on untimed maps.
  // No unbounded replay log or score-based ghost is needed for these links.
  if (!dare && parseStageCode(game.code)?.kit) {
    const result = { hit: game.accuracy }
    made = { game, state: 'ready', code: game.code, result, link: gameLink() + stageResultQuery(game.code, result, game.level) }
    show('dare')
    return
  }
  const fresh = made?.game !== game || again
  if (fresh) made = { game, state: 'making' }
  show('dare')
  if (!fresh) return
  const mine = made
  prepareDarePhoto(mine)
  const link = await publishDare(dareOf(mine.game))
  mine.state = !link ? 'none' : link.id ? 'ready' : 'sealed'
  if (link) mine.link = dareLink(gameLink(), link, mine.game.code, nightOf(mine.game))
  if (link) track(dare ? 'dare-back' : 'dare-made')
  if (currentDialog === 'dare' && made === mine) show('dare', true)
}
async function dareAction(name) {
  if (!made?.link) return
  const url = made.link,
    text = inviteText()
  if (name === 'dare-share') {
    const photo = made.photo && { files: [made.photo], text: text + '\n' + url }
    if (photo && navigator.canShare(photo) && await nativeShare(photo)) return
    if (!(await nativeShare({ title: 'PipiShot', text, url }))) shareToast(rt(lang, 'failed'))
  } else shareToast((await copyText(text + '\n' + url)) ? rt(lang, 'copied') : rt(lang, 'copyFailed', { url }))
}
// For development: #log on localhost prints what a counter would count. Nothing is ever sent.
const logging = ['localhost', '127.0.0.1'].includes(location.hostname) && location.hash === '#log'
const track = (name) => logging && console.info('[pipi]', name)
// Social screens are opened over the suspended career. Only Play resumes its clock.
let lobbyFrom = null
let party = null
let partyReady = false
let partyCheck = null
function lobbyBack() {
  const from = lobbyFrom
  lobbyFrom = currentDialog = null
  modal.close()
  showAccountGate('title')
  accountGate.querySelector('[data-auth="' + from + '"]')?.focus({ preventScroll: true })
}
function openParty(id = '') {
  party = new Party(id)
  if (id) return updateParty(party.pending ? 'finish' : 'view')
  party.name = stream.on ? '' : ownName()
  show('party')
}
async function updateParty(op) {
  const p = party
  if (!p || p.busy) return
  const request = p.request(op)
  show('party')
  await request
  if (p !== party || currentDialog !== 'party') return
  if (!p.error) {
    history.replaceState(history.state, '', p.query)
    if (op === 'start') {
      if (!apart()) {
        flushAttempt()
        home = { game, stage, lastToilet }
      }
      dare = pass = null
      p.playing = true
      startApart(p.data.mode)
      if (document.hidden) show('pause')
      return
    }
  }
  show('party', true)
}
function exitParty() {
  party = null
  setModeURL(null)
  if (apart()) return leaveApart()
  lobbyBack()
}
async function partyAction(name) {
  if (!party || party.busy) return
  if (name === 'party-new') {
    setModeURL(null)
    return openParty()
  }
  if (name === 'party-last') return openParty(lastParty())
  if (name === 'party-play') return updateParty('start')
  if (name === 'party-refresh') return updateParty('view')
  if (name === 'party-retry') {
    if (!party.id) return openParty()
    if (party.turn && !party.pending && party.error === 'offline') return updateParty('start')
    if (party.error === 'invalid') {
      party.pending = party.turn = null
      party.remember()
    }
    return updateParty(party.pending ? 'finish' : 'view')
  }
  const url = gameLink() + party.query
  const text = trialName(party.data.mode, lang) + ' · ' + duo(lang, 'partyInvite')
  if (name === 'party-share' && await nativeShare({ title: 'PipiShot', text, url })) return
  shareToast(await copyText(text + '\n' + url) ? rt(lang, 'copied') : rt(lang, 'failed'))
}
window.addEventListener('online', () => {
  if (party?.pending && currentDialog === 'party') updateParty('finish')
  if (accountGate.open && accountMode === 'title') checkParty()
})
async function checkParty() {
  if (partyCheck) return
  partyCheck = partyAvailable()
  const ready = await partyCheck
  partyCheck = null
  if (ready === partyReady) return
  partyReady = ready
  if (!accountGate.open || accountMode !== 'title') return
  const tile = accountGate.querySelector('.gate-tiles button:last-child')
  const focus = tile === document.activeElement
  tile.outerHTML = groupTile(lang, ready)
  if (focus) accountGate.querySelector('.gate-tiles button:last-child').focus({ preventScroll: true })
}

function enterApart(code) {
  if (!apart()) {
    flushAttempt()
    home = { game, stage, lastToilet }
  }
  dare = pass = null
  quitRoom()
  setModeURL(code)
  startApart(code)
}
// ---- Two players ----------------------------------------------------------------------------------
// One keyboard, on a screen of its own over the hub. Nothing under it moves.
function playDuel() {
  quitRoom()
  openDuel({
    lang, motion: !matchMedia('(prefers-reduced-motion: reduce)').matches,
    sounds: { play: (name) => audio.play(name), flow: (power) => audio.flow(power), toggle: () => (audio.toggle(), save(), soundButton()), get on() { return audio.on } },
    onClose: () => show(currentDialog === 'versus' ? 'versus' : 'modes', true),
  })
}
// Taking turns on one device. Nothing of it counts for the daily puzzle or the best scores: two people
// share this browser.
function passTurn() {
  if (!apart()) {
    flushAttempt()
    home = { game, stage, lastToilet }
  }
  dare = pass.turns[0] || null
  dareFrom = null
  quitRoom()
  setModeURL(null)
  pass.on = true
  startApart(pass.code)
}
const ruleOf = (code) => trialGoal(new Game(0, false, null, { trial: code, lang }), lang)
function passAction(name) {
  if (name === 'pass') return show('pass')
  if (name === 'pass-go') return passTurn()
  if (name === 'pass-over') {
    pass.turns = []
    pass.on = false
  } else if (name === 'pass-swap') swapTurns(pass)
  else if (name === 'pass-random') {
    swapTurns(pass)
    pass.code = randomStage([pass.code])
  }
  else if (trialOf(name.slice(5))) pass = newPass(name.slice(5))
  show('hand')
}
// ---- A private room --------------------------------------------------------------------------------
// The room answers every other second (src/online.js); this follows what it says.
const roomOn = () => roomRound > 0 && room?.state?.round === roomRound
const roomOver = () => roomOn() && room.state.over
const roomScreen = () => {
  clearTimeout(roomTimer)
  delete roomView.seconds
  show('room')
}
async function withRoom(act) {
  room ||= new Room({ onChange: roomNews })
  const mine = room
  roomView = { busy: true, code: roomView.code }
  show('room')
  await act(room)
  if (room !== mine) return
  roomView.busy = false
  roomView.error = room.error
  if (room.id) setModeURL(null)
  if (currentDialog === 'room') show('room', true)
}
function quitRoom() {
  clearTimeout(roomTimer)
  room?.leave()
  room = null
  roomRound = 0
  roomView = {}
  $('line').hidden = true
}
let roomSaid = ''
function roomNews(r) {
  if (r !== room || roomView.busy) return
  const s = r.state
  if (!s) {
    // Closed under them, or never there.
    roomRound = 0
    roomView = { error: r.error }
    setModeURL(null)
    $('line').hidden = true
    return roomScreen()
  }
  if (roomOn()) hearRival(rival, s.them)
  if (s.round > roomRound && !s.over && !s.me.done) return roomCount()
  $('line').hidden = !r.offline || !roomOn() || s.over
  $('line').textContent = duo(lang, 'roomOffline')
  $('rival').classList.toggle('away', !!s.them?.away)
  // The round closed: from the waiting card, or over a turn that took too long.
  if (roomOver() && r.shown !== roomRound) {
    r.shown = roomRound
    stop()
    const { by } = r.results.at(-1)
    audio.play(by < 0 ? 'lose' : by ? 'win' : 'star')
    return show('result')
  }
  // Drawn again only for something new, so that nothing moves under a finger.
  const said = [r.offline, s.round, s.next, s.left, s.me.ready, s.me.done, s.them?.ready, s.them?.away, s.them?.done, roomOn() && !s.over && Math.ceil((s.deadline - r.now) / 1000)].join()
  if (said === roomSaid) return
  roomSaid = said
  if (currentDialog === 'room' || (currentDialog === 'result' && roomOver())) show(currentDialog, true)
}
// Both are ready: the start is a moment on the server's clock, the same for the two.
function roomCount() {
  clearTimeout(roomTimer)
  const left = Math.ceil((room.state.startsAt - room.now) / 1000)
  if (left <= 0) return roomStart()
  if (roomView.seconds !== left) {
    roomView.seconds = left
    if (currentDialog !== 'room') show('room')
    else show('room', true)
    audio.play('click')
  }
  roomTimer = setTimeout(() => room?.state && roomCount(), 100)
}
function roomStart() {
  delete roomView.seconds
  const { round, mode } = room.state
  if (!apart()) {
    flushAttempt()
    home = { game, stage, lastToilet }
  }
  dare = pass = null
  roomRound = round
  startApart(mode, document.hidden)
  setModeURL(null)
  room.playing(round, game)
  if (document.hidden) show('pause')
}
async function roomAction(name) {
  if (name === 'room') return roomScreen()
  if (name === 'room-open') {
    if (room?.id) quitRoom()
    return withRoom((r) => r.open(dayCode(dayKey())))
  }
  if (name === 'room-leave') {
    quitRoom()
    if (apart()) return leaveApart()
    setModeURL(null)
    if (lobbyFrom === 'room') return lobbyBack()
    return show(lobbyFrom === 'versus' ? 'versus' : 'modes')
  }
  if (!room?.id) return
  if (name === 'room-ready') return room.ready()
  if (name === 'room-random') return room.pick(randomStage([room.state?.mode, room.state?.next]), roomOver())
  if (name === 'room-same') return room.state?.mode && room.pick(room.state.mode, true)
  if (name.startsWith('room-pick:')) return room.pick(name.slice(10))
  const text = duo(lang, 'roomInvite'),
    url = roomLink(gameLink(), room.id)
  if (name === 'room-share') {
    if (!(await nativeShare({ title: 'PipiShot', text, url }))) shareToast(rt(lang, 'failed'))
  } else shareToast((await copyText(text + ' ' + url)) ? rt(lang, 'copied') : rt(lang, 'copyFailed', { url }))
}
window.addEventListener('online', () => room?.id && room.poll())
document.addEventListener('visibilitychange', () => {
  if (!room?.id) return
  room.hidden = document.hidden
  if (!document.hidden) room.poll()
})
// ---- The challenge maker ---------------------------------------------------------------------------
// The card stands beside the stage it builds. Nothing can be sent before he has cleared it himself.
const ownStage = () => isCustom(game.code) && !dare && !pass && !roomOn()
function openMaker(code = building) {
  const keep = currentDialog === 'maker' && modal.open
  building = code
  saveDraft(building)
  if (!apart()) {
    flushAttempt()
    home = { game, stage, lastToilet }
  }
  dare = pass = null
  quitRoom()
  if (game.code !== building || game.time) startApart(building, true, keep)
  setModeURL(building)
  show('maker', keep)
}
function makerAction(name) {
  if (name === 'maker') return openMaker()
  if (name === 'maker-mix') return openMaker(encode(shuffle()))
  currentDialog = null
  resume()
}
let voiceNote = ''
modal.addEventListener('input', (e) => {
  const bus = e.target.dataset?.audioBus
  if (!bus) return
  const pct = Math.max(0, Math.min(100, Number(e.target.value) || 0))
  audio.setVolumes({ [bus]: pct / 100 })
  const out = e.target.parentNode?.querySelector('b')
  if (out) out.textContent = pct + '%'
})
modal.addEventListener('change', (e) => {
  const targetLang = e.target.dataset?.slangRegion
  if (targetLang) {
    director.setRegion(targetLang, e.target.value)
    return
  }
  const { field } = e.target.dataset
  if (!field || currentDialog !== 'maker') return
  openMaker(encode({ ...decode(building), [field]: Number(e.target.value) }))
  $('panel').querySelector('[data-field="' + field + '"]')?.focus({ preventScroll: true })
})
// ---- Streamer Mode --------------------------------------------------------------------------------
function applyStream() {
  document.body.classList.toggle('streaming', stream.on)
  document.body.dataset.cam = stream.cam
  placeWind()
  window.dispatchEvent(new Event('resize')) // the stage measures its controls again
}
function streamAction(name) {
  if (name === 'stream') stream.on = !stream.on
  else stream.cam = name.slice(11)
  saveStream(stream)
  applyStream()
  show(currentDialog === 'broadcast' ? 'broadcast' : 'modes', true)
}
function settleSpecial() {
  if (keepBest(progress, game.code, trialResult(game).score)) saveProgress(progress)
}
// Back to the campaign as it was left, paused. From a link there is nothing set aside: it boots as
// any visit would, settling whatever an earlier closed page had left half played.
function leaveApart() {
  stop()
  dare = rival = go = pass = null
  quitRoom()
  setGhost(null)
  if (modal.open) modal.close()
  setModeURL(null)
  $('notice').textContent = ''
  if (!home) {
    if (!lobbyFrom) return bootGame()
    bootGame(true)
    return lobbyBack()
  }
  ;({ game, stage, lastToilet } = home)
  home = null
  game.setLang(lang)
  game.noticeEnd = undefined
  present(true)
  if (lobbyFrom) return lobbyBack()
  show(game.ended ? 'result' : 'pause')
}

// ---- The daily puzzle -----------------------------------------------------------------------------
// A go counts from its first drop, and is settled once, on the puzzle's own day.
function countGo() {
  const day = game.trial && !pass && !roomOn() && dayOf(game.code)
  if (!day || go || !game.parcels) return
  go = { day, n: beginTry(book, day) }
  if (go.n >= 0) saveBook(book)
}
function settleGo() {
  if (!go || go.n < 0) return
  if (settleTry(book, go.day, go.n, trialResult(game))) saveBook(book)
}
const dayBest = (day) => bestOf(book, day)?.score || 0
const goView = () => {
  const day = dayOf(game.code)
  return day && { today: day === dayKey(), n: go ? go.n : -1, of: TRIES, left: triesLeft(book, day), best: dayBest(day), streak: streakOf(book) }
}
const hubView = () => {
  const key = dayKey()
  return {
    stream,
    day: { key, of: TRIES, left: triesLeft(book, key), tries: triesOf(book, key), best: dayBest(key), streak: streakOf(book),
      past: Array.from({ length: 6 }, (_, i) => dayAfter(key, -1 - i)).map((past) => ({ key: past, best: dayBest(past) })) },
  }
}
async function shareDay() {
  const day = dayOf(game.code)
  if (!day) return
  const text = dailyText(book, day, gameLink() + modeQuery(game.code))
  if (navigator.share) {
    if (!(await nativeShare({ text }))) shareToast(rt(lang, 'failed'))
  } else shareToast((await copyText(text)) ? tt(lang, 'copied') : rt(lang, 'copyFailed', { url: gameLink() + modeQuery(game.code) }))
}

// Say what it takes to pass: once when a stage begins, and at half a tank if he is behind. Run from the frame
// loop, so a paused start waits for resume, and a notice already up is never talked over.
function goalHints() {
  if (game.ended || game.mop || game.cleared) return
  if (game.silent) return
  if (!game.goalPulsed) {
    game.goalPulsed = true
    const pill = $('tip').closest('.stat')
    pill.classList.remove('pulse')
    void pill.offsetWidth // restart the animation
    pill.classList.add('pulse')
  }
  if (game.noticeEnd !== undefined) return
  const goal = game.level.goals[0]
  let note, seconds
  if (!game.goalTold && game.starter !== undefined) {
    game.goalTold = true
    const keys = !matchMedia('(pointer: coarse)').matches
    note = t(lang, ['starterCoach1' + (keys ? 'Keys' : ''), 'starterCoach2', 'starterCoach3'][game.starter], { goal })
    seconds = COACH_SECONDS
  } else if (!game.goalTold && (game.level.specialRule || game.level.wild || game.level.wetGround || game.evaporates) && !game.trial) {
    game.goalTold = true
    return ruleBanner(() => [trialGoal(game, lang), game.level.name])
  } else if (!game.goalTold && game.trial) {
    game.goalTold = true
    const day = dayOf(game.code)
    const spent = day && !pass && !roomOn() && !triesLeft(book, day)
    return ruleBanner(() => [trialGoal(game, lang) + (spent ? ' ' + tt(lang, 'practiceNote') : ''),
      (pass ? player(lang, whoPlays(pass)) + ' \u00b7 ' : '') + trialName(game.code, lang)])
  } else if (!game.goalTold) {
    game.goalTold = true
    const fixture = game.level.fixture
    note = fixture
      ? t(lang, 'goalNoteFixture', { goal, name: fixtureName(fixture, lang) })
      : t(lang, game.level.urinal ? 'goalNoteDrain' : 'goalNote', { goal })
    seconds = 4
  } else if (!game.halfTold && game.spent >= TANK / 2) {
    game.halfTold = true
    if (game.accuracy >= goal / 2) return // on pace
    note = t(lang, 'halfNote', { acc: game.accuracy, goal })
    seconds = 3
  } else return
  $('notice').textContent = note
  game.noticeEnd = game.time + seconds
}

// Retry the current stage: same stage and toilet, inventory as it is now, streak lost.
function retryStage() {
  if (pass || roomOn() || party?.playing) return // a turn is a turn
  // 3 AM or a trial: the same room again, at once.
  if (apart()) return startApart(game.code)
  // A Starter step is simply played again.
  if (game.starter !== undefined) return startNext()
  const res = retryRun(data, game, supportsUsed())
  if (!res.ok) {
    $('notice').textContent = t(lang, res.reason === 'ended' ? 'retryEndedNote' : 'retryUsedNote')
    game.noticeEnd = game.time + 2.2
    return
  }
  data.attempt = null
  attemptDirty = false
  save()
  start(res.index, true)
}

// A fresh result card ignores its buttons briefly: a finger or held key may still be going.
let settleTimer = 0
function settleResult(on) {
  clearTimeout(settleTimer)
  modal.classList.toggle('settling', on)
  if (on) settleTimer = setTimeout(() => modal.classList.remove('settling'), 600)
}

// The second tap of a double-tap on New Run would land on the new game's controls.
let freshAt = -Infinity
for (const type of ['pointerdown', 'click'])
  window.addEventListener(type, (e) => {
    if (performance.now() - freshAt > 450) return
    e.stopPropagation()
    e.preventDefault()
  }, true)

function startNewRun() {
  freshAt = performance.now()
  if (!AUTH_REQUIRED || (game.ended && !game.rating)) rememberCompletedRun()
  resetRun(data)
  runOwner = account?.id || (AUTH_REQUIRED ? 'guest' : null)
  save()
  start(0, false)
}

function stop() {
  trigger = null
  releaseToFire = false
  game?.tap(false)
  audio.flow(0)
  audio.rumble(0)
  // Not on a mere release of Fire, which would start the horror bed fading in all over again, nor
  // while the replay on show makes the sound.
  if ((paused || document.hidden) && currentDialog !== 'replay') audio.mood('')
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
  if (!eligibleRun()) return
  const prior = AUTH_REQUIRED && account ? accountWorld?.completed : completed
  if (score > (prior?.score || 0)) {
    if (AUTH_REQUIRED && account) accountWorld.completed = { score, streak }
    else completed = { score, streak }
    save()
  }
}

function acceptBoard(board) {
  if (!board || board.error) return
  const { projectedRank, ...confirmed } = board
  const cache = { at: Date.now(), board: confirmed }
  if (AUTH_REQUIRED && account) accountWorld.cache = cache
  else boardCache = cache
  save()
}

function rankView(deviceOpen) {
  return {
    cache: stream.on && rankCache() ? { ...rankCache(), board: shownBoard(rankCache().board, stream, lang) } : rankCache(), nameError, editingName: editingNickname, deviceOpen,
    candidate: manualCandidate(), busy: publishing,
    guestAuth: AUTH_REQUIRED && !account,
    guestBest: AUTH_REQUIRED && !account ? guestBestScore() : 0,
  }
}

function manualCandidate() {
  if (AUTH_REQUIRED) {
    const candidate = accountWorld?.completed
    const board = world && !world.error ? world : rankCache()?.board
    return account?.name && candidate?.score > (board?.myScore || 0) ? candidate : null
  }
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
  const board = await fetchRank(data.pid, candidate, account?.id)
  if (seq !== worldSeq) return
  if (AUTH_REQUIRED && account && board?.error === 401) return checkSession()
  world = board
  acceptBoard(board)
  if (currentDialog === 'ranking') show('ranking', true)
  return board
}

let pauseRankRequest = 0
let pauseBoard

async function loadPauseRank() {
  const request = ++pauseRankRequest
  const worldAtOpen = worldSeq
  const board = await fetchRank(data.pid, undefined, account?.id)
  if (currentDialog !== 'pause' || request !== pauseRankRequest) return
  if (AUTH_REQUIRED && account && board?.error === 401) return checkSession()
  // A newer leaderboard request may have already confirmed fresher data.
  pauseBoard = worldSeq === worldAtOpen ? board : world
  if (worldSeq === worldAtOpen) acceptBoard(board)
  const rank = $('pauseWorldRank')
  if (rank) {
    const scroll = modal.scrollTop
    rank.innerHTML = pauseWorldRank(pauseBoard, rankCache(), lang)
    modal.scrollTop = scroll
  }
}

function offerScore(candidate, origin, board = world && !world.error ? world : rankCache()?.board) {
  if (publishing || !candidate) return
  const offer = { ...candidate, name: ownName(), standing: standing(board, candidate.score) }
  proposal = offer
  publishOrigin = origin
  cardCache = null
  show('publish')
  if (offer.standing.rank) return
  // No rank for this score yet (cached board): fill it in when it arrives, without blocking.
  fetchRank(data.pid, offer.score, account?.id).then((fresh) => {
    if (proposal !== offer || offer.saved || !fresh || fresh.error) return
    offer.standing = standing(fresh, offer.score)
    cardCache = null
    if (currentDialog === 'publish') show('publish', true)
  })
}

function closeOffer() {
  proposal = null
  if (publishOrigin === 'newrun') startNewRun()
  else show(publishOrigin || 'result')
}

async function confirmPublish() {
  if (currentDialog !== 'publish' || publishing || !proposal?.name || proposal.saved) return
  const candidate = proposal
  const accountId = account?.id
  publishing = true
  candidate.error = undefined
  // Send first: nothing about rendering the busy state may stop the request.
  const { pid } = data
  const pending = submitScore({ pid, ...candidate }, accountId)
  show('publish', true)
  const board = await pending
  if (accountId !== account?.id) return
  publishing = false
  if (AUTH_REQUIRED && board?.error === 401) return checkSession()
  const open = proposal === candidate && currentDialog === 'publish'
  if (board && !board.error) {
    ++worldSeq
    world = board
    acceptBoard(board)
    candidate.saved = true
    candidate.standing = standing(board, candidate.score)
    cardCache = null
  } else candidate.error = board?.error || 0
  if (open) show('publish', true)
  else if (currentDialog === 'ranking') show('ranking', true)
}

// ---- Sharing the open offer (never touches the save request) ----
let cardCache = null
const shareInfo = () => ({ ...proposal.standing, score: proposal.score })
// Built only when the player reaches for Instagram, then reused.
function scoreCard() {
  cardCache ||= cardFile(shareInfo(), lang, gameLink())
  cardCache.catch(() => (cardCache = null))
  return cardCache
}
function shareToast(text) {
  const el = $('panel').querySelector('.share-toast')
  if (el) el.textContent = text
}
async function nativeShare(payload) {
  try {
    await navigator.share(payload)
    return true
  } catch (error) {
    // Closing the share sheet is not a failure.
    return error?.name === 'AbortError'
  }
}
// ---- The replay and its clip ---------------------------------------------------------------------
const theatre = new Theatre({ audio, lang: () => lang, changed: () => currentDialog === 'replay' && show('replay', true) })
const theatreView = () => ({
  state: theatre.state, note: theatre.note, file: theatre.file,
  canShare: !!theatre.file && !!navigator.canShare?.({ files: [theatre.file] }),
})
// The turn on the result card, or while another is being played, the one before it.
function openReplay(record) {
  const turn = game.ended && game.moment ? game : lastTurn
  if (!turn) return
  replayed = turn
  show('replay')
  track(record ? 'clip' : 'replay')
  if (record) theatre.record()
  else theatre.play()
}
async function clipAction(name) {
  const { file } = theatre
  if (!file) return
  const { trial, code, moment } = replayed
  const shareCode = trial && !isCustom(code) ? code : !trial && !replayed.silent && replayed.starter === undefined ? campaignCode(replayed) : ''
  const result = shareCode && stageResultOf(replayed)
  const query = result ? stageResultQuery(shareCode, result, replayed.level) : shareCode ? modeQuery(shareCode) : ''
  const url = gameLink() + query
  const dare = rt(lang, moment.kind) + ' · ' +
    (result ? stageResultText(result, lang) + ' · ' : '') + rt(lang, 'dare', { url })
  if (name === 'clip-share') {
    if (!(await nativeShare({ files: [file], text: dare }))) shareToast(rt(lang, 'failed'))
  } else if (name === 'clip-file') {
    downloadFile(file)
    shareToast(rt(lang, 'saved'))
  } else shareToast((await copyText(dare)) ? rt(lang, 'copied') : rt(lang, 'copyFailed', { url }))
}

async function shareAction(name) {
  if (!proposal) return
  const url = scoreLink(shareInfo(), lang, gameLink())
  const text = shareText(shareInfo(), lang)
  if (name === 'share-copy') {
    const ok = await copyText(url)
    shareToast(st(lang, ok ? 'copied' : 'copyFailed', { url }))
  } else if (name === 'share-more') {
    if (!(await nativeShare({ title: 'PipiShot', text, url }))) shareToast(st(lang, 'shareFailed'))
  } else {
    shareToast(st(lang, 'preparing'))
    try {
      const file = await scoreCard()
      const payload = { files: [file], text: text + ' ' + url }
      if (navigator.canShare?.(payload) && (await nativeShare(payload))) return shareToast('')
      downloadFile(file)
      shareToast(st(lang, 'imageSaved'))
    } catch {
      shareToast(st(lang, 'shareFailed'))
    }
  }
}

async function offerFinishedRun(gameAtFinish) {
  const { score, streak } = data.run
  if (score <= 0 || !eligibleRun()) return
  const board = await refreshWorld(score)
  if (game !== gameAtFinish || currentDialog !== 'result') return
  if (AUTH_REQUIRED && !account) {
    if (board && !board.error && board.projectedRank > 0) {
      guestOffer = { score, streak, rank: board.projectedRank, total: board.total }
      show('result', true)
    }
    return
  }
  if (shouldOfferScore(board, score)) {
    offerScore({ score, streak }, 'result', board)
  }
}
let checkingNewRun = false
async function endOrRestart() {
  if (checkingNewRun) return
  const oldGame = game
  const { score, streak } = data.run
  if (currentDialog === 'result' && canRevive(data, game) && score > 0 && eligibleRun()) {
    rememberCompletedRun()
    if (AUTH_REQUIRED && !account) {
      startNewRun()
      return
    }
    checkingNewRun = true
    const accountId = account?.id
    const board = await refreshWorld(score)
    if (accountId !== account?.id) return
    checkingNewRun = false
    if (game !== oldGame || currentDialog !== 'result') return
    if (shouldOfferScore(board, score)) {
      offerScore({ score, streak }, 'newrun', board)
      return
    }
  }
  startNewRun()
}
// The pause card's language menu, re-mounted with every render of the panel.
let panelLang = null
function show(mode, keep = false) {
  // keep: re-render in place (language/sound/haptics toggles) without losing scroll or focus.
  hudLang.close()
  panelLang?.close()
  if (!keep) {
    settleResult(mode === 'result' || mode === 'hand' || mode === 'room')
    if (mode === 'pause') pauseBoard = undefined
  }
  const scroll = keep ? modal.scrollTop : 0
  const oldName = keep && mode === 'ranking' ? $('nameInput') : null
  const draft = oldName?.value
  const editingName = !!oldName && document.activeElement === oldName
  const selection = editingName ? [oldName.selectionStart, oldName.selectionEnd] : null
  const focused = keep ? document.activeElement?.closest?.('#panel [data-action]')?.dataset.action : null
  if (mode !== 'replay' && theatre.open) {
    theatre.close()
    if (replayed !== game) draw(game)
  }
  paused = true
  drag = null
  game.halt()
  stop()
  audio.ambientWeather('calm', 0)
  currentDialog = mode
  const screen = {
    pause: () => game.silent ? silentPause(lang, audio.on, audio.haptics) : game.trial ? trialPause(game, lang, audio.on, audio.haptics, party?.playing ? { who: duo(lang, 'party'), party: true } : roomOn() ? { who: duo(lang, 'roomName'), note: duo(lang, 'roomPause') } : pass && { who: player(lang, whoPlays(pass)), again: 'pass-over' }, ownStage()) : pauseMenu(game, audio.haptics, lang, displayData(), audio.on, {
      rule: game.level.specialRule || game.level.wild || game.level.wetGround || game.evaporates ? trialGoal(game, lang) : null,
      board: pauseBoard, cache: rankCache(), party: partyReady,
      audioPrefs: audio.prefs, slangRegion: director.snapshot().regionOverride[lang] || 'AUTO', voiceNote,
      account: AUTH_REQUIRED && account ? { logout: authText('logout'), delete: authText('delete') } : null,
      guestAuth: AUTH_REQUIRED && !account,
    }),
    hold: () => holdCard(lang, roomOn() && duo(lang, 'roomPause')),
    ranking: () => ranking(displayData(), canSave, lang, shownBoard(world, stream, lang), rankView(false)),
    versus: () => versusCard(lang),
    broadcast: () => streamerCard(stream, lang),
    party: () => partyCard(party, lang, stream.on),
    pass: () => passPick(lang, dayKey()),
    hand: () => handCard(pass, lang, { rule: ruleOf(pass.code), ghost: ghostOn }),
    room: () => roomCard(room, lang, { ...roomView, canShare: !!navigator.share, sent: roomOn() && !room.state.over && (game.ended || room.state.me.done > 0), day: dayKey() }),
    result: () => {
      if (roomOver()) return roomResult(room, game, lang, { day: dayKey() })
      if (pass) return passResult(pass, game, lang)
      const duel = dare && apart() ? { mine: nightOf(game), theirs: dare.night } : null
      if (game.trial) return trialCard(game, lang, {
        dare: duel, target: readStageResult(new URLSearchParams(location.search), game.code),
        day: goView(), best: progress.best[game.code], edit: ownStage(),
      })
      return results(game, data, lang, {
        guestOffer: AUTH_REQUIRED && !account ? guestOffer : null,
        dare: duel,
      })
    },
    modes: () => modesDialog(lang, hubView()),
    maker: () => makerCard(building, lang),
    met: () => metDialog(lang, { ...met, image: dareImage(game), ghost: ghostOn, name: met.mode && met.mode !== NIGHT ? trialName(met.mode, lang) : '', goal: met.state === 'stage' && game?.trial ? trialGoal(game, lang) : '' }),
    dare: () => dareDialog(lang, madeView()),
    replay: () => replayDialog(lang, { ...theatreView(), kind: replayed.moment.kind }),
    publish: () => publishDialog(proposal && { ...proposal, name: shownName(proposal.name, stream, lang) }, publishing, lang, { link: gameLink(), canShare: !!navigator.share }),
  }
  const opened = keep ? [...$('panel').querySelectorAll('details[open]')].map((el) => el.className) : []
  $('panel').innerHTML = (screen[mode] || screen.ranking)()
  const preview = $('panel').querySelector('.stage-scene')
  if (preview) {
    const outgoing = mode === 'dare'
    const code = outgoing ? made.code || game.code : mode === 'met' ? game.code : null
    const campaign = parseStageCode(code)?.kit
    if (campaign || (isStageCode(code) && (outgoing || game.level.pest))) {
      const rendering = showStageFrame(preview, game, code).catch(() => null)
      rendering.then(frame => { if (!frame) preview.remove() })
      if (outgoing && campaign && made.link && !made.preparing)
        made.preparing = prepareStageLink(made, rendering)
    } else preview.onerror = () => preview.remove()
  }
  for (const el of $('panel').querySelectorAll('details')) el.open ||= opened.includes(el.className)
  // The hub looks like the pause menu.
  modal.dataset.mode = mode === 'modes' ? 'pause' : ['pass', 'hand', 'room', 'maker', 'hold', 'party', 'versus', 'broadcast'].includes(mode) ? 'met' : mode
  modal.dataset.screen = mode
  if (mode === 'replay') theatre.show(replayed, $('clip'))
  if (!modal.open) modal.showModal()
  syncModalClasses()
  const slot = $('panel').querySelector('.pause-lang')
  panelLang = slot && langMenu(slot, (code) => {
    action('lang:' + code)
    return $('panel').querySelector('.pause-lang .lang-btn')
  })
  panelLang?.sync(lang)
  const again = focused && [...$('panel').querySelectorAll('[data-action]:not(:disabled)')].find((el) => el.dataset.action === focused)
  const newName = $('nameInput')
  if (oldName && newName) newName.value = draft
  if (selection && newName) {
    $('nameInput').focus({ preventScroll: true })
    $('nameInput').setSelectionRange(...selection)
  } else if (again) again.focus({ preventScroll: true })
  // Not every state has an enabled primary button (saving, for one): never assume it does.
  else ($('panel').querySelector('.big:not(:disabled)') ||
    $('panel').querySelector('[data-action]:not(:disabled)'))?.focus({ preventScroll: true })
  modal.scrollTop = scroll
  if (mode === 'pause' || mode === 'hold') audio.cancelVoices()
  if (mode === 'pause' && !keep && !apart()) loadPauseRank()
  if (mode === 'result' && !keep) countUp()
}

// Roll the result score up from zero while the stars pop. The markup already holds the final
// value, so reduced motion (or a re-render) simply shows it.
function countUp() {
  const el = $('panel').querySelector('[data-count]')
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const to = Number(el.dataset.count)
  const from = performance.now()
  const tick = (now) => {
    if (!el.isConnected) return
    const k = Math.min(1, Math.max(0, (now - from - 250) / 800))
    el.textContent = formatNumber(Math.round(to * (1 - (1 - k) ** 3)), lang)
    if (k < 1) requestAnimationFrame(tick)
  }
  el.textContent = formatNumber(0, lang)
  requestAnimationFrame(tick)
}

function closeNameEditor() {
  editingNickname = false
  nameError = false
  show('ranking', true)
  modal.querySelector('[data-action="open-name"]').focus()
}

function resume() {
  if (currentDialog === 'party') return exitParty()
  if (lobbyFrom && !apart()) {
    if (['versus', 'broadcast', 'modes'].includes(currentDialog)) return lobbyBack()
    if (currentDialog === 'room' && !room?.id) {
      quitRoom()
      if (lobbyFrom === 'room') return lobbyBack()
      return show(lobbyFrom === 'versus' ? 'versus' : 'modes')
    }
    if (currentDialog === 'pass' || (currentDialog === 'hand' && !pass?.turns.length)) {
      pass = null
      return show(lobbyFrom === 'versus' ? 'versus' : 'modes')
    }
  }
  if (currentDialog === 'publish') {
    closeOffer()
    return
  }
  if (currentDialog === 'maker') return show('modes')
  if ((currentDialog === 'replay' || currentDialog === 'dare') && !game.ended) return show('pause')
  if (currentDialog === 'room' && !roomOn()) {
    if (roomView.seconds === undefined) show('modes')
    return
  }
  // His turn is over and the other one's is not, or the round has closed: there is only the room.
  if (roomOn() && (game.ended || room.state.over)) {
    if (!['room', 'result'].includes(currentDialog)) show(room.state.over ? 'result' : 'room')
    return
  }
  // Between two turns there is nothing to go back to but the match, or the hub before it has begun.
  if (pass && !pass.on && !['hand', 'result'].includes(currentDialog)) {
    if (pass.turns.length) return show(bothDone(pass) ? 'result' : 'hand')
    pass = null
  }
  if (pass && currentDialog === 'hand') {
    if (pass.turns.length) return
    pass = null
    return show('modes')
  }
  if (game.ended) {
    if (currentDialog !== 'result') show('result')
    return
  }
  modal.close()
  paused = false
  currentDialog = null
  syncModalClasses()
  last = performance.now()
  accumulator = 0
  scheduleFrame()
  updateEnvHUD(true)
}

function action(name) {
  if (accountGate.open) return
  if ((name === 'sign-out' || name === 'delete-account') && !account) return
  if (['result', 'hand', 'room'].includes(currentDialog) && modal.classList.contains('settling') &&
    ['pass', 'pass-go', 'pass-swap', 'pass-random', 'room-ready', 'room-random', 'room-same', 'room-leave', 'next', 'revive', 'newrun', 'ranking', 'challenge', 'leave-silent', 'modes', 'play:today', ...(game.starter === undefined && !apart() ? [] : ['retry'])].includes(name)) return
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
  if (name.startsWith('play:')) {
    const code = name === 'play:today' ? dayCode(dayKey()) : name.slice(5)
    if (trialOf(code)) enterApart(code)
    return
  }
  if (name.startsWith('party-')) return partyAction(name)
  if (/^pass\b/.test(name)) return passAction(name)
  if (/^room\b/.test(name)) return roomAction(name)
  if (/^maker\b/.test(name)) return makerAction(name)
  if (/^stream\b/.test(name)) return streamAction(name)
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
    case 'voice-dl':
      voiceNote = duo(lang, 'connecting')
      show('pause', true)
      audio.voiceBank.preloadLanguage(lang).then((res) => {
        voiceNote = res.total > 0 ? duo(lang, 'voiceSaved', { n: res.done }) : duo(lang, 'voiceNone')
        if (currentDialog === 'pause') show('pause', true)
      })
      break
    case 'reset':
    case 'retry':
      retryStage()
      break
    case 'silent':
      enterApart(NIGHT)
      break
    case 'lobby':
      modal.close()
      currentDialog = null
      showAccountGate('title')
      break
    case 'leave-silent':
      if (party?.playing) {
        party.playing = false
        party.turn = null
        return updateParty('view')
      }
      leaveApart()
      break
    case 'modes':
      if (lobbyFrom && !apart()) {
        lobbyFrom = 'modes'
        if (pass && !pass.on) pass = null
      }
      show('modes')
      break
    case 'duel':
      playDuel()
      break
    case 'day-share':
      shareDay()
      break
    case 'challenge':
      makeDare()
      break
    case 'dare-again':
      makeDare(true)
      break
    case 'dare-copy':
    case 'dare-share':
      dareAction(name)
      break
    case 'dare-accept':
      track('dare-start')
      resume()
      break
    case 'dare-ghost':
      toggleGhost()
      break
    case 'dare-retry':
      openDare()
      break
    case 'dare-practice':
      practise()
      break
    case 'replay':
    case 'clip':
      openReplay(name === 'clip')
      break
    case 'replay-again':
      theatre.play()
      break
    case 'clip-save':
      theatre.record()
      break
    case 'replay-stop':
      theatre.stop()
      break
    case 'replay-close':
      show(game.ended ? 'result' : 'pause')
      break
    case 'clip-share':
    case 'clip-file':
    case 'clip-dare':
      clipAction(name)
      break
    case 'skip-starter':
      leaveStarter()
      break
    case 'newrun':
      if (apart() || (game.starter !== undefined && data.starter < STARTER_DONE)) break
      if (currentDialog === 'pause') startNewRun()
      else endOrRestart()
      break
    case 'ranking':
    case 'edit-name':
      proposal = null
      nameError = false
      editingNickname = name === 'edit-name' && (!AUTH_REQUIRED || !!account)
      world = undefined
      show('ranking')
      if (editingNickname) $('nameInput').focus()
      refreshWorld(AUTH_REQUIRED && !account ? guestBestScore() || undefined : undefined)
      break
    case 'open-name':
      if (AUTH_REQUIRED && !account) return action('sign-in')
      editingNickname = true
      show('ranking', true)
      $('nameInput').focus()
      break
    case 'cancel-name':
      closeNameEditor()
      break
    case 'refresh-rank':
      refreshWorld(AUTH_REQUIRED && !account ? guestBestScore() || undefined : undefined)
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
    case 'view-ranking':
      proposal = null
      if (publishOrigin === 'newrun') startNewRun()
      show('ranking')
      refreshWorld()
      break
    case 'share-copy':
    case 'share-more':
    case 'share-instagram':
      shareAction(name)
      break
    case 'sign-in':
      pendingClaim = false
      gateReturnDialog = currentDialog
      if (modal.open) modal.close()
      showAccountGate('login')
      break
    case 'sign-in-claim':
      pendingClaim = true
      gateReturnDialog = currentDialog
      if (modal.open) modal.close()
      showAccountGate('login')
      break
    case 'sign-out':
      if (account) signOut()
      break
    case 'delete-account':
      if (account) showAccountGate('confirm-delete')
      break
    case 'pause':
      show(name)
      break
    case 'hold':
      // A turn already over has nothing to hold: its card comes up through the menu.
      show(game.ended ? 'pause' : name)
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
      // A guest who has just cleared the last step is asked to sign in, with stage 1 waiting.
      if (AUTH_REQUIRED && !account && game.starter === STARTER_STAGES - 1 && game.rating) {
        start(data.run.round, false, false, true)
        showAccountGate('starter')
      } else startNext()
      break
  }
}

document.addEventListener('pointerdown', () => audio.unlock(), true)
const hudLang = langMenu($('lang'), (code) => action('lang:' + code))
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
// The bar scrolls sideways on a phone, so a drink is served as the finger comes up where it went down.
// Pointers rather than clicks: the other thumb may be holding Fire.
{
  const down = new Map()
  $('bar').onmousedown = (e) => e.preventDefault() // nor does it take the focus
  $('bar').onpointerdown = (e) => {
    const button = e.target.closest('[data-brew]')
    if (button && e.button === 0) down.set(e.pointerId, { button, x: e.clientX, y: e.clientY })
  }
  $('bar').onpointercancel = (e) => down.delete(e.pointerId)
  $('bar').onpointerup = (e) => {
    const from = down.get(e.pointerId)
    down.delete(e.pointerId)
    if (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 12) {
      serve(from.button.dataset.brew)
      from.button.blur() // Space fires again at once
    }
  }
  $('bar').onclick = (e) => {
    if (!e.detail && !e.pointerType) serve(e.target.closest('[data-brew]')?.dataset.brew)
  }
}
$('support').onpointerdown = (e) => {
  if (e.button !== 0) return
  e.preventDefault()
  triggerSupport()
}
$('support').onclick = (e) => {
  if (!e.detail && !e.pointerType) triggerSupport()
}

for (const id of ['ranking', 'sound', 'hold', 'pause']) $(id).onclick = () => action(id)
$('mop').onclick = pressMop
$('skipStarter').onclick = skipStarter
$('rival').onclick = () => {
  toggleGhost()
  $('rival').blur()
}
// Another dare pasted into the same tab changes only the part after the #.
window.addEventListener('hashchange', () => location.hash.startsWith('#c=') && location.reload())
$('runBadge').onclick = () => game.silent || action(game.trial ? 'pause' : 'ranking')
$('srBadge').onclick = () => apart() || action('ranking')
modal.addEventListener('cancel', (e) => {
  e.preventDefault()
  if (currentDialog === 'ranking' && editingNickname) closeNameEditor()
  else resume()
})
modal.addEventListener('submit', async (e) => {
  if (e.target.id === 'partyForm') {
    e.preventDefault()
    party.name = cleanName($('partyName').value)
    if (party.name.length < 2) {
      const input = $('partyName')
      input.setCustomValidity(t(lang, 'worldNameHint'))
      input.oninput = () => input.setCustomValidity('')
      return input.reportValidity()
    }
    return updateParty(party.id ? 'join' : 'create')
  }
  if (e.target.id === 'roomForm') {
    e.preventDefault()
    roomView.code = cleanRoom($('roomCode').value)
    return withRoom((r) => r.join(roomView.code))
  }
  if (e.target.id !== 'nameForm') return
  e.preventDefault()
  const name = cleanName($('nameInput').value)
  if (name.length < 2) {
    nameError = true
    show('ranking', true)
    $('nameInput').focus()
    return
  }
  if (AUTH_REQUIRED) {
    const form = e.target
    const submit = form.querySelector('button[type="submit"]')
    if (!account || submit.disabled) return
    submit.disabled = true
    const before = account
    const result = await setNickname(before.id, name)
    if (before.id !== account?.id) return
    if (result.error === 401) return checkSession()
    if (!result.account) {
      if (form.isConnected) {
        submit.disabled = false
        form.querySelector('#nameHelp').textContent = authText('retryError')
      }
      return
    }
    account = result.account
    if (currentDialog === 'ranking') {
      closeNameEditor()
      refreshWorld()
    }
  } else {
    data.name = name
    save()
    closeNameEditor()
  }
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
// Fingers on the scene only: one aims, two pinch the zoom.
const touches = new Map()
let pinch = null,
  pinched = false // stays set until every finger lifts, so a leftover finger never aims
function startPinch() {
  const [a, b] = touches.values()
  pinch = b ? { distance: Math.hypot(a.x - b.x, a.y - b.y), zoom: getZoom().factor } : null
}
function resetTouches() {
  touches.clear()
  pinch = null
  pinched = false
}
// 3 AM one-hand control: the finger that aims also holds the stream.
const sceneTrigger = (id) => 'scene' + id
function releaseScene(e) {
  if (trigger === sceneTrigger(e.pointerId)) {
    // A lifted finger ends the burst as usual; a touch taken away stops the water at once.
    if (e.type !== 'pointerup') game.halt()
    stop()
  }
  if (touches.delete(e.pointerId)) {
    if (touches.size) startPinch()
    else resetTouches()
  }
  if (drag?.id !== e.pointerId) return
  drag = null
  scene.style.cursor = ''
}
scene.onpointerdown = (e) => {
  if (e.pointerType === 'touch') {
    // A primary touch means no other finger is down: drop anything stale.
    if (e.isPrimary) resetTouches()
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (touches.size > 1) {
      scene.setPointerCapture(e.pointerId)
      pinched = true
      if (drag && trigger === sceneTrigger(drag.id)) {
        game.halt() // a pinch is not a shot
        stop()
      }
      if (drag && touches.has(drag.id)) {
        adjust(drag.angle, drag.power) // starting a pinch never changes the aim
        drag = null
        scene.style.cursor = ''
      }
      startPinch()
      return
    }
    if (pinched) return
  }
  if (paused || game.mop || drag || e.button !== 0) return
  scene.setPointerCapture(e.pointerId)
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, angle: game.angle, power: game.power }
  scene.style.cursor = 'grabbing'
  if (game.silent) shoot(sceneTrigger(e.pointerId))
}
scene.oncontextmenu = (e) => e.preventDefault()
// A turned phone or a resized window moves everything under the finger: stop the water.
window.addEventListener('resize', () => {
  if (!game?.silent || trigger === null) return
  game.halt()
  stop()
  drag = null
})
scene.onpointermove = (e) => {
  const touch = touches.get(e.pointerId)
  if (touch) {
    touch.x = e.clientX
    touch.y = e.clientY
    if (pinch && !paused) {
      const [a, b] = touches.values()
      const current = getZoom().factor
      const factor = clampZoom((pinch.zoom * Math.hypot(a.x - b.x, a.y - b.y)) / (pinch.distance || 1))
      // Ignore jitter under 2%, but always let the gesture reach the limits.
      if (factor !== current && (Math.abs(factor / current - 1) >= 0.02 || factor === ZOOM_MIN || factor === ZOOM_MAX))
        applyZoom({ factor })
    }
  }
  if (!drag || e.pointerId !== drag.id) return
  // 3 AM aims finer: the finger is on the stream while it runs.
  const s = game.silent ? 5 : clamp(worldScale() * 0.033, 2.45, 5)
  adjust(drag.angle - (e.clientY - drag.y) / s, drag.power + (e.clientX - drag.x) / s)
}
scene.onpointerup = scene.onpointercancel = scene.onlostpointercapture = releaseScene
// iOS Safari still raises its own page-zoom gesture despite touch-action: none.
scene.addEventListener('gesturestart', (e) => e.preventDefault())
// Small trackpad deltas add up here, or whole-percent rounding would drop them.
let wheelDelta = 0
scene.addEventListener(
  'wheel',
  (e) => {
    if (e.ctrlKey || e.metaKey || !e.deltaY) return // leave browser page zoom alone
    e.preventDefault()
    if (paused || drag || touches.size) return // zoom would shift a drag's aim scale
    const delta = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 100 : 1)
    wheelDelta = delta * wheelDelta < 0 ? delta : wheelDelta + delta
    const current = getZoom().factor
    const factor = wheelZoom(current, wheelDelta)
    if (factor === current) return
    applyZoom({ factor })
    wheelDelta = 0
  },
  { passive: false },
)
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
  // The replay key: the turn just played, again, whatever is on screen.
  if (e.code === 'KeyV' && !e.repeat && !/^(?:INPUT|SELECT)$/.test(e.target.tagName) && !accountGate?.open) {
    if (currentDialog === 'replay') {
      if (theatre.state !== 'recording') theatre.play()
    } else if (!paused || ['result', 'pause'].includes(currentDialog)) openReplay(false)
    return
  }
  if (paused) {
    if (e.code === 'KeyP' && !e.repeat && ['hold', 'pause'].includes(currentDialog)) resume()
    // A held key must not press the button that just took focus.
    if (e.repeat && (e.code === 'Space' || (e.code === 'Enter' && e.target.closest('button')))) e.preventDefault()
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
    action(e.code === 'KeyP' ? 'hold' : 'pause')
  }
  if (game.bar && /^[0-9]$/.test(e.key)) return serve(DRINK_IDS[(Number(e.key) + 9) % 10])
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
  if (!game) return
  if (!paused && (game.firing || game.drops.length || game.spray.length || game.level.move || game.level.timeLimit || game.mop)) show('pause')
  game.halt()
  stop()
  drag = null
  resetTouches()
}
window.addEventListener('blur', loseFocus)
document.addEventListener('visibilitychange', () => document.hidden && theatre.hidden())
document.addEventListener('visibilitychange', () => {
  if (document.hidden) loseFocus()
  else {
    if (!paused) {
      last = performance.now()
      accumulator = 0
      scheduleFrame()
    }
    if (AUTH_REQUIRED && account && !accountGate.open) checkSession()
  }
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

// A finished Starter step: the points are only shown, on a copy of the career.
function finishPractice() {
  const step = game.starter
  if (game.rating) {
    starterLosses[step] = 0
    const copy = structuredClone(data)
    copy.run.round = 0
    game.score = recordWin(copy, game, lang)
    if (data.starter === step) {
      if (step === STARTER_STAGES - 1) finishStarter(data)
      else data.starter++
      save()
    }
  } else starterLosses[step]++
  audio.play(game.rating ? 'win' : 'lose')
  show('result')
}

function finish() {
  if (game.moment) lastTurn = game
  if (game.silent) {
    audio.play(game.silent.outcome === 'win' ? 'star' : 'lose')
    if (dare) track('dare-done')
    return show('result')
  }
  if (game.trial) {
    if (roomOn()) {
      audio.play('support')
      room.finished()
      return roomScreen()
    }
    audio.play(game.rating ? 'win' : 'lose')
    if (party?.playing) {
      party.playing = false
      party.pending = { turn: party.turn, log: dareOf(game).log }
      party.remember()
      return updateParty('finish')
    }
    if (pass) return show(takeTurn(pass, { dare: dareOf(game), night: nightOf(game) }) ? 'result' : 'hand')
    settleGo()
    settleSpecial()
    if (dare) track('dare-done')
    return show('result')
  }
  if (game.starter !== undefined) return finishPractice()
  finishTurn(data.run, data.seed, game, supportsUsed())
  director.recordOutcome({
    won: !!game.rating,
    bossCaught: !!game.feats?.caught,
    misses: game.missRun || 0,
    selfHit: !!(game.said?.selfHead || game.said?.selfBody || game.said?.selfLeg),
    chaotic: (game.feats?.dodges || 0) + (game.feats?.parries || 0) >= 2,
    memory: game.feats?.caught ? 'bossCaught' : game.level?.dog ? 'dogVisit' : game.rating ? null : 'toughMiss',
  })
  data.run.active = false
  data.attempt = null
  attemptDirty = false
  updateSrBadge()
  if (game.rating) {
    game.score = recordWin(data, game, lang)
  } else {
    // Run over: persist zeroed inventory until player starts a New Run.
    setBottles(data.run, game.bottleTypes)
    data.run.supports = game.supports
  }
  game.rankPoints = total(data)
  game.evolution = characterLevel(game.rankPoints, lang)
  save()
  audio.play(game.rating ? 'win' : 'lose')
  show('result')
  const finished = !game.rating && !canRevive(data, game)
  const completedCampaign = AUTH_REQUIRED && game.rating && game.index === campaignLength(game.orderVersion) - 1
  if (completedCampaign || (finished && !data.run.worldOffered)) {
    if (finished) data.run.worldOffered = true
    rememberCompletedRun()
    save()
    offerFinishedRun(game)
  }
}
const governor = renderGovernor()
function govern(now) {
  const tier = governor.sample(now, last, document.hidden || paused || resizedAt() >= last)
  if (tier !== undefined) setRenderQuality(tier)
}
// Persist "this stage is in progress" as soon as it is really played (water fired or an aim support
// used) and keep the saved inventory current, so a reload cannot be used as a free retry.
function syncActiveRun(now) {
  const run = data.run
  if (game.ended || game.mop || game.cleared || game.starter !== undefined || apart()) return
  let dirty = false
  if (!run.active) {
    if (!game.parcels && !game.supportActive && !game.level.timeLimit && game.bottles === run.bottles) return
    run.active = true
    dirty = true
  } else if (run.bottles !== game.bottles || run.supports !== game.supports) dirty = true
  if (dirty) {
    setBottles(run, game.bottleTypes)
    run.supports = game.supports
  }
  // Snapshot of the attempt (accuracy so far, supports used) so a reload can be settled as a loss.
  const used = supportsUsed()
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
let raf = 0
function scheduleFrame() {
  if (!launching && !raf && !paused && !document.hidden) raf = requestAnimationFrame(frame)
}
function frame(now) {
  raf = 0
  govern(now)
  // A near miss at the rim on a Reality Check stage plays in slow motion.
  accumulator += Math.min(0.1, (now - last) / 1000) * (game.slowmo && game.motion ? SLOWMO : 1)
  last = now
  if (game.firing) lastFlow = now
  if (!paused) {
    while (accumulator >= STEP) {
      game.step()
      // In a room he is seen as far as he has been heard of, and then makes up the distance.
      for (let i = 0; rival && rivalMay(rival) && (!i || (i < 3 && rival.game.steps < game.steps)); i++) rival.step()
      accumulator -= STEP
    }
    syncActiveRun(now)
    countGo()
    updateHUD()
    goalHints()
    updateEnvHUD(false)
    if (!game.firing && fire.classList.contains('held')) fire.classList.remove('held')
    audio.flow(game.firing ? Math.round(game.activePower) : 0)
    audio.stage(game)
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
  scheduleFrame()
}
const accountGate = document.createElement('dialog')
accountGate.id = 'accountGate'
accountGate.tabIndex = -1
accountGate.setAttribute('aria-labelledby', 'authTitle')
document.body.append(accountGate)
const accountCopy = {
  en: {
    login: 'Sign in to PipiShot', name: 'Name your stickman', retry: 'Retry',
    publicName: 'This nickname can appear on the world leaderboard.',
    retryError: 'Could not complete the request. Try again.',
    checking: 'Checking your session…', logout: 'Sign out', delete: 'Delete PipiShot account',
    deleteHelp: 'This deletes your PipiShot profile, sessions and posted scores. Your Google account and this device’s game progress stay intact.',
    verifyDelete: 'Verify with Google to delete', cancel: 'Cancel',
    starterTitle: 'Starter cleared!', starterText: 'Sign in to save your score and race in the world ranking.',
    starterGift: '+1 drink, +1 aim support for your first run', starterPlay: 'Keep playing without saving',
  },
  es: {
    login: 'Inicia sesión en PipiShot', name: 'Ponle nombre a tu personaje', retry: 'Reintentar',
    publicName: 'Este apodo puede aparecer en la clasificación mundial.',
    retryError: 'No se pudo completar la solicitud. Inténtalo de nuevo.',
    checking: 'Comprobando tu sesión…', logout: 'Cerrar sesión', delete: 'Eliminar cuenta de PipiShot',
    deleteHelp: 'Se eliminarán tu perfil, tus sesiones y tus puntuaciones publicadas en PipiShot. Conservarás tu cuenta de Google y tu progreso en este dispositivo.',
    verifyDelete: 'Verificar con Google para eliminar', cancel: 'Cancelar',
    starterTitle: '¡Práctica superada!', starterText: 'Inicia sesión para guardar tu puntuación y competir en la clasificación mundial.',
    starterGift: '+1 bebida, +1 ayuda de puntería para tu primera partida', starterPlay: 'Seguir sin guardar',
  },
  zh: {
    login: '登录 PipiShot', name: '给你的火柴人起个名', retry: '重试',
    publicName: '这个昵称可能会出现在世界排行榜上。',
    retryError: '请求未完成，请重试。',
    checking: '正在检查登录状态…', logout: '退出登录', delete: '删除 PipiShot 账号',
    deleteHelp: '将删除你在 PipiShot 的资料、登录状态和已发布的成绩。你的 Google 账号和本机游戏进度不受影响。',
    verifyDelete: '通过 Google 验证后删除', cancel: '取消',
    starterTitle: '新手关通过！', starterText: '登录即可保存成绩，冲击世界排行榜。',
    starterGift: '首局赠送：饮料 +1，瞄准辅助 +1', starterPlay: '不保存，继续玩',
  },
}
Object.assign(accountCopy, part('account'))
const authText = key => accountCopy[lang][key]
let accountMode
let accountTimer
let sessionRequest = 0

function syncModalClasses() {
  if (modal.open || accountGate?.open) hudLang.close()
  document.body.classList.toggle('modal-open', !!(modal.open || accountGate?.open))
  const onTitle = !!(accountGate?.open && accountMode === 'title')
  document.body.classList.toggle('on-title', onTitle)
  if (!onTitle) closeTitle()
  liftStage()
}
// On an upright phone a result is a sheet along the bottom: the stage slides up until he and the
// toilet stand just above it, and what would float over them goes. Only a transform: the canvases,
// the zoom and the pointer are as they were.
const sheetScreen = matchMedia('(orientation: portrait) and (max-width: 600px)')
function liftStage() {
  const sheet = modal.open && modal.dataset.mode === 'result' && sheetScreen.matches
  document.body.classList.toggle('sheet-open', sheet)
  setQuiet(sheet)
  const span = sheet && figureSpan()
  let up = 0
  if (span) {
    const stars = modal.querySelector('.result-stars')
    // The top of the sheet, from its own height: its place is not settled while it opens.
    const edge = innerHeight - modal.offsetHeight
    up = Math.round(Math.max(0, Math.min(span.bottom - edge + (stars ? 12 : 8), span.top - 6)))
  }
  $('stage').style.transform = up ? 'translateY(' + -up + 'px)' : ''
  // Where his head ends up, for the checks to read.
  $('stage').dataset.head = span ? Math.round(span.top - up) : ''
  fadeResult()
}
// Rows that do not fit fade out above the buttons rather than end in a hard edge.
function fadeResult() {
  const rows = modal.querySelector('.result-scroll')
  const more = (el) => el.scrollHeight - el.scrollTop - el.clientHeight > 2
  rows?.classList.toggle('more', more(rows))
  modal.classList.toggle('more', modal.open && ['pause', 'ranking'].includes(modal.dataset.mode) && more(modal))
}
new ResizeObserver(liftStage).observe(modal)
modal.addEventListener('scroll', fadeResult, true)
modal.addEventListener('toggle', fadeResult, true)
// After the stage has measured itself again.
window.addEventListener('resize', () => setTimeout(liftStage, 120))
function openTitle() {
  startAttract(lang)
}
// His own stage goes back up as it was.
function closeTitle() {
  if (!stopAttract()) return
  if (game) draw(game)
}
modal.addEventListener('close', () => {
  panelLang?.close()
  syncModalClasses()
})
accountGate?.addEventListener('close', syncModalClasses)

function showAccountGate(mode, error = false) {
  accountMode = mode
  accountGate.dataset.mode = mode
  paused = true
  stop()
  game?.halt()
  audio.ambientWeather('calm', 0)
  const closeX = '<button type="button" class="stepped tool" data-auth="cancel" aria-label="' + t(lang, 'close') + '">' + icon('close') + '</button>'
  const langSlot = '<div class="gate-lang"></div>'
  const googleSlot = '<div class="google-slot"><div id="googleButton"><span class="google-loading">' + t(lang, 'loadingSignIn') + '</span></div></div>'
  const errorText = '<p id="authError" class="auth-error" role="alert">' + (error ? authText('retryError') : '') + '</p>'
  const retryBtn = '<button type="button" class="stepped gate-retry" data-auth="retry"' + (error ? '' : ' hidden') + '>' + authText('retry') + '</button>'
  const claimContext = pendingClaim && guestOffer
    ? '<p class="gate-context">' + t(lang, 'guestBestEstimate', {
        score: formatNumber(guestOffer.score, lang),
        rank: formatNumber(guestOffer.rank, lang),
        total: formatNumber(guestOffer.total, lang),
      }) + '</p>'
    : ''
  const content = {
    title:
      '<div class="gate-top"><img class="gate-logo" src="' + logo + '" alt="">' +
      '<h2 id="authTitle" class="gate-title-hidden">PipiShot</h2>' +
      '<p class="gate-sub">' + t(lang, 'titleTagline') + '</p></div>' +
      langSlot +
      lobbyControls(lang, stream, partyReady, data.run.round > 0 || game?.time > 0 || data.starter > 0,
        account || !AUTH_REQUIRED || stream.on ? '' :
        '<div class="gate-fail">' + errorText + retryBtn + '</div><p class="gate-save">' + t(lang, 'orSaveRank') + '</p>' + googleSlot),
    checking:
      '<h2 id="authTitle">' + authText('checking') + '</h2>' + errorText,
    unavailable:
      '<h2 id="authTitle">' + authText('login') + '</h2>' +
      errorText +
      '<button type="button" class="stepped big" data-auth="retry">' + authText('retry') + '</button>' +
      '<button type="button" class="stepped gate-ghost" data-auth="play">' + t(lang, 'playGuest') + '</button>',
    login:
      closeX +
      '<img class="gate-logo compact" src="' + logo + '" alt="">' +
      '<h2 id="authTitle">' + authText('login') + '</h2>' +
      claimContext +
      googleSlot + errorText + retryBtn +
      '<button type="button" class="stepped gate-ghost" data-auth="cancel">' + t(lang, 'playGuest') + '</button>',
    starter:
      '<h2 id="authTitle">' + authText('starterTitle') + '</h2>' +
      '<p class="gate-help">' + authText('starterText') + '</p>' +
      '<p class="gate-context">' + authText('starterGift') + '</p>' +
      googleSlot + errorText + retryBtn + langSlot +
      '<button type="button" class="stepped gate-ghost" data-auth="play">' + authText('starterPlay') + '</button>',
    name:
      '<h2 id="authTitle">' + authText('name') + '</h2>' +
      '<form class="name-form gate-form"><label for="firstNickname">' + t(lang, 'worldName') + '</label>' +
      '<input id="firstNickname" required minlength="2" maxlength="16" autocomplete="nickname" placeholder="' + t(lang, 'worldName') + '">' +
      '<p class="gate-help">' + authText('publicName') + '</p>' +
      errorText +
      '<button type="submit" class="stepped big">' + t(lang, 'worldSave') + '</button></form>' +
      '<button type="button" class="stepped gate-ghost" data-auth="logout">' + authText('logout') + '</button>',
    'confirm-delete':
      '<h2 id="authTitle">' + authText('delete') + '</h2>' +
      '<p class="gate-help">' + authText('deleteHelp') + '</p>' +
      '<button type="button" class="stepped big danger" data-auth="verify">' + authText('verifyDelete') + '</button>' +
      '<button type="button" class="stepped gate-ghost" data-auth="cancel">' + authText('cancel') + '</button>' +
      errorText,
    'verify-delete':
      '<h2 id="authTitle">' + authText('delete') + '</h2>' +
      '<p class="gate-help">' + authText('deleteHelp') + '</p>' +
      googleSlot + errorText + retryBtn +
      '<button type="button" class="stepped gate-ghost" data-auth="cancel">' + authText('cancel') + '</button>',
  }
  closeTitle()
  accountGate.innerHTML = content[mode] || content.login
  if (!accountGate.open) accountGate.showModal()
  // A finger gets no focus ring on Play before it has touched anything.
  if (mode === 'title') {
    const focus = matchMedia('(pointer: coarse)').matches ? accountGate : accountGate.querySelector('.gate-play')
    focus.focus({ preventScroll: true })
  }
  const gateLang = accountGate.querySelector('.gate-lang')
  if (gateLang) {
    langMenu(gateLang, (code) => {
      setLanguage(code)
      showAccountGate(accountMode)
      return accountGate.querySelector('.lang-btn')
    }).sync(lang)
  }
  syncModalClasses()
  if (mode === 'title') {
    openTitle()
    if (!partyReady) checkParty()
  }
  if (mode === 'title' || mode === 'login' || mode === 'starter' || mode === 'verify-delete') {
    const purpose = mode === 'verify-delete' ? account?.id : undefined
    if (!$('googleButton')) return
    googleButton($('googleButton'), lang, result => {
      if (result.error !== undefined) {
        const errEl = $('authError')
        if (errEl) errEl.textContent = authText('retryError')
        const rBtn = accountGate.querySelector('[data-auth="retry"]')
        if (rBtn) rBtn.hidden = false
      } else if (purpose) {
        finishSignOut()
      } else {
        enterAccount(result.account)
      }
    }, purpose)
  }
}

function dismissAccountGate() {
  const mode = accountMode
  if (mode === 'name' || mode === 'title') return
  const back = gateReturnDialog
  const isDelete = mode === 'confirm-delete' || mode === 'verify-delete'
  gateReturnDialog = null
  pendingClaim = false
  accountGate.close()
  syncModalClasses()
  if (isDelete) {
    show('pause', true)
  } else if (back) {
    show(back)
    if (back === 'ranking') refreshWorld(AUTH_REQUIRED && !account ? guestBestScore() || undefined : undefined)
  } else {
    paused = false
    last = performance.now()
    accumulator = 0
    scheduleFrame()
    updateEnvHUD(true)
  }
}

function enterAccount(next, { silent = false } = {}) {
  ++sessionRequest
  const changed = account?.id !== next?.id
  if (changed) {
    ++worldSeq
    ++pauseRankRequest
    world = pauseBoard = undefined
    proposal = null
    publishing = false
    editingNickname = false
    nameError = false
    checkingNewRun = false
  }
  account = next
  clearTimeout(accountTimer)
  if (!account) {
    accountWorld = null
    guestOffer = null
    pendingClaim = false
    gateReturnDialog = null
    save()
    showAccountGate('login')
    return
  }
  if (accountWorld?.id !== account.id) accountWorld = { id: account.id }
  if (AUTH_REQUIRED && completed?.score > (accountWorld.completed?.score || 0)) {
    accountWorld.completed = { ...completed }
    completed = null
    if (!runOwner || runOwner === 'guest') runOwner = account.id
  }
  if (runOwner && runOwner !== account.id && runOwner !== 'guest') runOwner = 'shared'
  else if (!runOwner || runOwner === 'guest') runOwner = account.id
  guestOffer = null
  save()
  if (data.starter < STARTER_DONE) leaveStarterIfRanked()
  accountTimer = setTimeout(() => {
    if (account.expiresAt <= Date.now()) showAccountGate('checking')
    checkSession()
  }, Math.max(0, Math.min(86400000, account.expiresAt - Date.now())))
  if (silent && !accountGate?.open) return
  if (!account.name) {
    showAccountGate('name')
    return
  }
  if (accountGate.open && accountMode === 'title') return showAccountGate('title')
  const blocked = accountGate?.open
  const shouldClaim = pendingClaim
  const returnTo = gateReturnDialog
  pendingClaim = false
  gateReturnDialog = null
  if (blocked) {
    accountGate.close()
    syncModalClasses()
  }
  if (!game) {
    bootGame(false)
    return
  }
  if (shouldClaim) {
    const candidate = accountWorld.completed
    if (candidate?.score > 0) {
      refreshWorld(candidate.score).then(board => {
        if (!account?.name || accountGate?.open) return
        if (candidate.score > (board?.myScore || 0)) {
          offerScore(candidate, returnTo || 'ranking', board)
        } else {
          show('ranking')
        }
      })
    } else {
      show('ranking')
      refreshWorld()
    }
    return
  }
  if (returnTo) {
    show(returnTo)
    if (returnTo === 'ranking') refreshWorld()
    return
  }
  if (blocked) {
    paused = false
    last = performance.now()
    accumulator = 0
    scheduleFrame()
    updateEnvHUD(true)
  } else if (changed) {
    show('pause')
  }
}

async function checkSession(initial = false) {
  const seq = ++sessionRequest
  if (!initial && !accountGate?.open && !game) showAccountGate('checking')
  const result = await session()
  if (seq !== sessionRequest) return
  if (result.error !== undefined) {
    if (initial) return
    if (!account || account.expiresAt <= Date.now() || accountGate?.open) showAccountGate('unavailable', true)
    return
  }
  if (initial) {
    if (result.account) {
      enterAccount(result.account, { silent: !accountGate?.open || accountMode !== 'title' })
    }
    return
  }
  enterAccount(result.account)
}

function finishSignOut() {
  disableGoogleAutoSelect()
  enterAccount(null)
}

async function signOut() {
  if (!account) return
  const before = account
  const result = await logout(before.id)
  if (before.id !== account?.id) return
  if (result.ok) finishSignOut()
  else if (result.error === 401) checkSession()
  else if (accountGate.open) $('authError').textContent = authText('retryError')
  else {
    show('pause', true)
    const feedback = document.createElement('p')
    feedback.setAttribute('role', 'alert')
    feedback.textContent = authText('retryError')
    $('panel').append(feedback)
  }
}

accountGate?.addEventListener('cancel', e => {
  e.preventDefault()
  dismissAccountGate()
})
accountGate?.addEventListener('click', e => {
  const authAction = e.target.closest('[data-auth]')?.dataset.auth
  if (!authAction) return
  if (authAction === 'play') {
    if (game?.ended) {
      accountGate.close()
      syncModalClasses()
      return show('result')
    }
    gateReturnDialog = null
    pendingClaim = false
    accountGate.close()
    syncModalClasses()
    paused = false
    last = performance.now()
    accumulator = 0
    scheduleFrame()
    updateEnvHUD(true)
    return
  }
  if (['silent', 'modes', 'versus', 'broadcast', 'party', 'room'].includes(authAction)) {
    lobbyFrom = authAction
    gateReturnDialog = null
    pendingClaim = false
    accountGate.close()
    syncModalClasses()
    if (authAction === 'party') return openParty()
    if (authAction === 'room') return roomScreen()
    if (authAction === 'silent') return enterApart(NIGHT)
    return show(authAction)
  }
  if (authAction === 'cancel') dismissAccountGate()
  if (authAction === 'verify') showAccountGate('verify-delete')
  if (authAction === 'logout') signOut()
  if (authAction === 'retry') {
    if (accountMode === 'unavailable') checkSession()
    else showAccountGate(accountMode)
  }
})

accountGate?.addEventListener('submit', async e => {
  e.preventDefault()
  const form = e.target
  const input = $('firstNickname')
  const name = cleanName(input.value)
  if (name.length < 2) {
    $('authError').textContent = t(lang, 'worldNameHint')
    return
  }
  const button = form.querySelector('button')
  if (button.disabled) return
  button.disabled = true
  const before = account
  const result = await setNickname(before.id, name)
  if (!form.isConnected || before.id !== account?.id) return
  if (result.account) enterAccount(result.account)
  else if (result.error === 401) checkSession()
  else {
    button.disabled = false
    $('authError').textContent = authText('retryError')
  }
})

function bootGame(startPaused = false) {
  // Starter left to play: nothing of the run is in progress, so there is nothing to settle.
  if (data.starter < STARTER_DONE) {
    save()
    startStarter(data.starter, startPaused)
    return
  }
  // A page that was closed or reloaded in the middle of a stage pays for it (see reloadPenalty).
  const reloaded = reloadPenalty(data)
  if (reloaded || !stored?.seed || !stored?.run?.day) save()
  start(data.run.round || 0, false, data.run.cleaning, startPaused)
  if (reloaded) {
    $('notice').textContent = t(lang, reloaded === 'retry' ? 'reloadRetryNote' : 'reloadLostNote')
    game.noticeEnd = game.time + 4
  }
  if (!startPaused) scheduleFrame()
}

soundButton()
applyStream()
applyLangUI()
if (AUTH_REQUIRED) preloadGoogle()
// A link to 3 AM or a puzzle opens straight into the room: no title gate, no Starter, nothing settled.
dareFrom = dareRef(location) || (unproven ? { id: '' } : null)
const invited = roomRef(location)
const partyId = new URLSearchParams(location.search).get('party')
if (partyId !== null) {
  lobbyFrom = 'party'
  startApart(NIGHT, true)
  openParty(partyId || 'invalid')
} else if (invited !== null) {
  startApart('t-boss', true)
  const seat = Room.kept()
  roomView.code = invited
  withRoom((r) => (seat?.id === invited ? r.resume(seat) : r.join(invited)))
} else if (dareFrom) {
  startApart(NIGHT, true)
  openDare()
} else if (linked) {
  setModeURL(linked)
  if (isStageCode(linked)) {
    startApart(linked, true)
    met = { state: 'stage', mode: linked, result: readStageResult(new URLSearchParams(location.search), linked) }
    show('met')
  } else startApart(linked)
}
else if (AUTH_REQUIRED || !__PIPI_DIRECT__ || new URLSearchParams(location.search).has('lobby')) {
  bootGame(true)
  showAccountGate('title')
} else bootGame()
if (AUTH_REQUIRED) checkSession(true)

// Keep the launch mark above modal title and invite screens. A tap or key
// dismisses it immediately and still reaches the intended control.
function finishLaunch() {
  if (!launching) return
  launching = false
  document.removeEventListener('pointerdown', finishLaunch, true)
  document.removeEventListener('keydown', finishLaunch, true)
  launch.remove()
  // No gameplay time, pressure or water lost behind the launch mark.
  last = performance.now()
  if (game) scheduleFrame()
}
if (launch.showPopover) {
  launch.popover = 'manual'
  launch.showPopover()
}
document.addEventListener('pointerdown', finishLaunch, true)
document.addEventListener('keydown', finishLaunch, true)
setTimeout(finishLaunch, 1200)
if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
  launch.animate([{ opacity: 1 }, { opacity: 0 }], { delay: 1000, duration: 200, fill: 'forwards' })
