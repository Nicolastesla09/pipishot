import { duo } from './duo-i18n.js'
import { REGIONS_BY_LANG } from './comedy.js'
import { STARTER_STAGES } from './starter.js'
import { TANK } from './physics.js'
import { icon, starsRow, emblem } from './icons.js'
import {
  total,
  characterLevel,
  allEvolutions,
  bottleDrink,
  srTier,
  srLadder,
  SR_START,
  canRevive,
} from './ranking.js'
import { t, formatNumber, oneDecimal, roomName } from './i18n.js'
import { standing, titleIndex } from './titles.js'
import { st, titleName } from './share-i18n.js'
import { rt } from './replay-i18n.js'
import { badgeOf, faceSVG } from './badges.js'
import { tt } from './trial-i18n.js'
import { compareNights } from './nights.js'
import { scoreLink, shareTargets, shareText } from './share.js'
import { stageResultText } from './stage-result.js'

export const button = (action, contents, style = '') =>
  '<button class="stepped ' + style + '" data-action="' + action + '">' + contents + '</button>'
export const closeBtn = (lang) =>
  '<button class="stepped tool" data-action="resume" aria-label="' +
  t(lang, 'close') +
  '">' +
  icon('close') +
  '</button>'
const retryBtn = (lang, used, free = false) =>
  '<button class="stepped tile retry" data-action="retry"' +
  (used ? ' disabled' : '') +
  '>' +
  icon('again') +
  '<span class="lbl">' +
  t(lang, used ? 'retryUsed' : 'retryStage') +
  (used || free ? '' : '<small>' + t(lang, 'retryCost') + '</small>') +
  '</span></button>'
export const title = (str) => '<h2 id="dialog-title">' + str + '</h2>'
const backBtn = (lang) => button('resume', t(lang, 'back'), 'big')

// Icon switch with a caption: on/off reads from the lit face and the icon.
export const toggle = (action, label, on, iconName) =>
  '<button type="button" class="opt" role="switch" aria-checked="' +
  on +
  '" aria-label="' +
  label +
  '" data-action="' +
  action +
  '">' +
  icon(iconName) +
  '<span aria-hidden="true">' +
  label +
  '</span></button>'
const cell = (key, value) => '<div class="kv"><dt>' + key + '</dt><dd>' + value + '</dd></div>'

const signed = (n) => (n > 0 ? '+' + n : n < 0 ? '\u2212' + Math.abs(n) : '\u00b10')

// "Gold II · 1,312 SR" for the HUD tooltip, dialogs and aria labels.
export function srText(sr, lang = 'en') {
  const tier = srTier(sr, lang)
  return t(lang, 'srLine', { label: tier.label, sr: formatNumber(tier.sr, lang) })
}

// Inline-SVG sparkline of the SR trajectory over the last games (built from the stored deltas).
export function sparkline(data, lang = 'en') {
  const deltas = Array.isArray(data.srHist) ? data.srHist : []
  if (!deltas.length) return '<p class="sr-empty">' + t(lang, 'srNoGames') + '</p>'
  const now = data.sr ?? SR_START
  const pts = [now - deltas.reduce((a, b) => a + b, 0)]
  for (const d of deltas) pts.push(pts[pts.length - 1] + d)
  const lo = Math.min(...pts),
    hi = Math.max(...pts),
    span = Math.max(24, hi - lo),
    mid = (hi + lo) / 2
  const W = 300,
    H = 52,
    pad = 5
  const xy = pts.map((v, i) => [
    pad + (i * (W - 2 * pad)) / Math.max(1, pts.length - 1),
    H / 2 - ((v - mid) / span) * (H - 2 * pad),
  ])
  const line = xy.map(([x, y]) => x.toFixed(1) + ',' + y.toFixed(1)).join(' ')
  const area = 'M' + xy[0][0].toFixed(1) + ',' + H + ' L' + line.replaceAll(' ', ' L') + ' L' + xy[xy.length - 1][0].toFixed(1) + ',' + H + 'Z'
  const last = xy[xy.length - 1]
  const color = srTier(now, lang).color
  return (
    '<svg class="sr-spark" viewBox="0 0 ' +
    W +
    ' ' +
    H +
    '" role="img" aria-label="' +
    t(lang, 'srLast') +
    ': ' +
    deltas.map(signed).join(', ') +
    '" style="--c:' +
    color +
    '"><path class="area" d="' +
    area +
    '"/><polyline points="' +
    line +
    '"/><circle cx="' +
    last[0].toFixed(1) +
    '" cy="' +
    last[1].toFixed(1) +
    '" r="3"/></svg>'
  )
}

function skillSection(data, lang) {
  const sr = data.sr ?? SR_START
  const tier = srTier(sr, lang)
  const ladder = srLadder(sr, lang)
    .map(
      (r) =>
        '<li class="' +
        r.state +
        '" style="--c:' +
        r.color +
        '"' +
        (r.state === 'current' ? ' aria-current="true"' : '') +
        '>' +
        emblem(r.id) +
        '<span class="nm">' +
        r.name +
        '</span><small>' +
        formatNumber(r.min, lang) +
        (r.max ? '' : '+') +
        '</small></li>',
    )
    .join('')
  return (
    '<section class="sr-card" style="--c:' +
    tier.color +
    '" aria-label="' +
    t(lang, 'srSection') +
    '"><h3>' +
    t(lang, 'srSection') +
    '</h3><div class="sr-hero">' +
    emblem(tier.id, 'hero') +
    '<div class="sr-hero-text"><span class="sr-tier">' +
    tier.label +
    '</span><strong class="sr-num">' +
    formatNumber(sr, lang) +
    ' <small>' +
    t(lang, 'srUnit') +
    '</small></strong></div></div>' +
    '<div class="sr-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' +
    Math.round(100 * tier.progress) +
    '"><div style="width:' +
    100 * tier.progress +
    '%"></div></div>' +
    '<p class="sr-next">' +
    (tier.next
      ? t(lang, 'srToNext', {
          n: formatNumber(tier.next - sr, lang),
          name: srTier(tier.next, lang).label,
        })
      : t(lang, 'srTop')) +
    '</p><dl class="sr-stats"><div><dt>' +
    t(lang, 'srPeak') +
    '</dt><dd>' +
    formatNumber(Math.max(sr, data.srPeak || 0), lang) +
    '</dd></div><div><dt>' +
    t(lang, 'srGames') +
    '</dt><dd>' +
    formatNumber(data.srGames || 0, lang) +
    '</dd></div><div class="spark"><dt>' +
    t(lang, 'srLast') +
    '</dt><dd>' +
    sparkline(data, lang) +
    '</dd></div></dl><ul class="sr-ladder" aria-label="' +
    t(lang, 'srTiers') +
    '">' +
    ladder +
    '</ul></section>'
  )
}

// Single compact Best-Score rank row on result cards (no per-stage SR point grinding).
function bestRankRow(game, data, lang) {
  const best = Math.max(data?.bestScore || 0, game.score?.runScore || 0)
  if (!best) return ''
  const won = game.rating > 0
  const label = titleName(titleIndex({ score: best }), lang)
  return (
    '<div class="best-rank">' +
    '<i class="br-icon" aria-hidden="true">' + icon('trophy') + '</i>' +
    '<span class="br-title">' + label + '</span>' +
    '<span class="br-sep" aria-hidden="true">·</span>' +
    '<strong class="br-score">' + t(lang, 'bestScore') + ': ' + formatNumber(best, lang) + '</strong>' +
    (won && game.score?.newBest ? '<em class="br-new">' + t(lang, 'newBest') + '</em>' : '') +
    '</div>'
  )
}

// The turn's funny title, when it earned one.
export function badgeRow(game, lang) {
  const id = badgeOf(game)
  return id ? '<p class="badge-row">' + faceSVG(id) + '<span><b>' + rt(lang, 'b_' + id) + '</b><small>' + rt(lang, 'bw_' + id) + '</small></span></p>' : ''
}

// Keep the moment as a clip: on every result card, won or lost.
export const clipRow = (game, lang) => game.moment
  ? '<div class="secondary clips">' +
    button('clip', icon('save') + '<span>' + rt(lang, 'save') + '</span>') + '</div>'
  : ''

// The replay itself: the canvas is painted by clip.js; the buttons follow its state.
export function replayDialog(lang, { state, note, file, canShare, kind }) {
  const say = note === 'ready' || note === 'readyStill' ? rt(lang, note) : state === 'recording' ? rt(lang, 'recording') : note ? rt(lang, note) : ''
  const small = (action, iconName, key) => button(action, icon(iconName) + '<span>' + rt(lang, key) + '</span>')
  const actions = state === 'recording'
    ? button('replay-stop', '<span class="lbl">' + rt(lang, 'cancel') + '</span>', 'big calm')
    : file
      ? (canShare
          ? button('clip-share', icon('more') + '<span class="lbl">' + rt(lang, 'shareClip') + '</span>', 'big') +
            '<div class="secondary">' + small('clip-file', 'save', 'file') + small('clip-dare', 'link', 'copyDare') + '</div>'
          : button('clip-file', icon('save') + '<span class="lbl">' + rt(lang, 'file') + '</span>', 'big') +
            '<div class="secondary">' + small('replay-again', 'again', 'again') + small('clip-dare', 'link', 'copyDare') + '</div>')
      : button('clip-save', icon('save') + '<span class="lbl">' + rt(lang, 'save') + '</span>', 'big') +
        '<div class="secondary">' + small('replay-again', 'again', 'again') + '</div>'
  return (
    '<div class="replay" data-state="' + state + '"><div class="menu-head">' + title('<span>' + rt(lang, 'save') + '</span>') + closeBtn(lang) + '</div>' +
    '<canvas id="clip" role="img" aria-label="' + rt(lang, kind) + '"></canvas>' +
    '<div class="replay-side"><p class="share-toast" role="status">' + say + '</p>' +
    '<div class="replay-actions">' + actions +
    button('replay-close', rt(lang, 'back'), 'gate-ghost') + '</div></div></div>'
  )
}

// 3 AM keeps its own short menu: nothing of the run is in play.
export function silentPause(lang, soundOn = true, hapticsOn = true) {
  return (
    '<div class="menu-head">' + title('<span>' + t(lang, 'silentTitle') + '</span>') + closeBtn(lang) + '</div>' +
    '<div class="menu-col">' +
    button('resume', icon('play') + '<span class="lbl">' + t(lang, 'resume') + '</span>', 'big') +
    '<div class="menu-actions">' +
    button('retry', icon('again') + '<span class="lbl">' + t(lang, 'silentRetry') + '</span>', 'tile') +
    button('leave-silent', icon('flag') + '<span class="lbl">' + t(lang, 'silentLeave') + '</span>', 'tile') +
    '</div></div><div class="menu-col">' +
    '<section class="menu-settings" aria-label="' + t(lang, 'settings') + '">' +
    '<div class="pause-lang"></div>' +
    toggle('sound', t(lang, 'sound'), soundOn, soundOn ? 'sound' : 'mute') +
    toggle('haptics', t(lang, 'haptics'), hapticsOn, 'vibrate') +
    '</section>' +
    '<p class="silent-how">' + t(lang, 'silentHow') + '</p>' +
    '</div>'
  )
}

// ---- The ghost challenge -------------------------------------------------------------------------
const howItWent = (night, lang) => rt(lang, night.won ? 'won' : night.outcome === 'alarm' ? 'woke' : 'unfinished')
const nightRows = (nights, lang) => (nights[0].score === undefined
  ? [
      ['result', (n) => howItWent(n, lang)],
      ['peak', (n) => n.peak],
      ['points', (n) => formatNumber(n.points, lang)],
      ['time', (n) => rt(lang, 'seconds', { n: oneDecimal(n.time, lang) })],
      ['inBowl', (n) => n.acc + '%'],
    ].map(([key, show]) => [rt(lang, key), show])
  : [
      ['result', (n) => tt(lang, n.won ? 'cleared' : 'failed')],
      ['score', (n) => formatNumber(n.score, lang)],
      ['inBowl', (n) => n.acc + '%'],
      ['waterLeft', (n) => n.left + '%'],
      ['time', (n) => rt(lang, 'seconds', { n: oneDecimal(n.time, lang) })],
    ].map(([key, show]) => [tt(lang, key), show])
).map(([label, show]) => '<tr><th scope="row">' + label + '</th>' + nights.map((n) => '<td>' + show(n) + '</td>').join('') + '</tr>').join('')
// One column for each turn, under its player's name.
export const nightTable = (nights, names, lang) => '<table class="nights"><thead><tr><td></td>' +
  names.map((name) => '<th scope="col">' + name + '</th>').join('') + '</tr></thead><tbody>' + nightRows(nights, lang) + '</tbody></table>'
// The verdict of a duel, by the rules shown before it began.
export function versus(mine, theirs, lang) {
  const verdict = compareNights(mine, theirs)
  const key = verdict > 0 ? 'beat' : verdict < 0 ? 'lost' : 'tie'
  return '<p class="duel ' + key + '">' + rt(lang, key) + '</p>' + nightTable([mine, theirs], [rt(lang, 'yours'), rt(lang, 'theirs')], lang)
}
const scenePreview = (image) => image === 'frame'
  ? '<div class="stage-scene" style="aspect-ratio:1200/630" aria-hidden="true"></div>'
  : image ? '<img class="stage-scene" alt="" width="1200" height="630" src="' + image + '">' : ''
// What a dare link opens: what there is to beat and how it is judged, one press from playing.
// `name`: the puzzle it is about, when it is not 3 AM.
export function metDialog(lang, { state, night, ghost, name, goal, image, result }) {
  const head = title('<span>' + rt(lang, 'metTitle') + '</span>')
  if (state === 'loading') return '<div class="met">' + head + '<p role="status">' + rt(lang, 'metLoading') + '</p></div>'
  if (state === 'stage')
    return '<div class="met">' + head +
      (name ? '<p class="trial-name">' + name + '</p>' : '') +
      scenePreview(image) +
      (result ? '<p class="stage-target">' + rt(lang, 'theirs') + '<strong>' + stageResultText(result, lang) + '</strong></p>' : '') +
      (goal ? '<p class="rules">' + goal + '</p>' : '') +
      button('dare-accept', icon('play') + '<span class="lbl">' + rt(lang, 'accept') + '</span>', 'big') +
      button('leave-silent', icon('flag') + '<span>' + tt(lang, 'leave') + '</span>', 'gate-ghost') + '</div>'
  if (state !== 'ready')
    return '<div class="met">' + head + '<p role="alert">' + rt(lang, state) + '</p>' +
      (state === 'offline' ? button('dare-retry', icon('again') + '<span class="lbl">' + rt(lang, 'retry') + '</span>', 'big') : '') +
      button('dare-practice', name ? tt(lang, 'practiseThis') : rt(lang, 'practice'), state === 'offline' ? 'gate-ghost' : 'big') + '</div>'
  return '<div class="met">' + head + (name ? '<p>' + tt(lang, 'metRun', { name }) + '</p>' : '') +
    scenePreview(image) + nightTable([night], [rt(lang, 'theirs')], lang) +
    '<p class="rules">' + (name ? tt(lang, 'dareRules') : rt(lang, 'rules')) + '</p>' +
    button('dare-accept', icon('play') + '<span class="lbl">' + rt(lang, 'accept') + '</span>', 'big') +
    '<button class="stepped gate-ghost" data-action="dare-ghost" aria-pressed="' + ghost + '">' + icon(ghost ? 'check' : 'close') + '<span>' + rt(lang, 'ghostShow') + '</span></button></div>'
}
export function dareDialog(lang, { state, invite, canShare, image }) {
  // The share text stays a single line. Give the stage and score their own line in the dialog.
  const split = invite?.lastIndexOf(' — ')
  const caption = split > 0 ? '<strong>' + invite.slice(0, split) + '</strong>' + invite.slice(split + 3) : invite
  const body = state === 'making'
    ? '<p role="status">' + rt(lang, 'making') + '</p>'
    : state === 'none'
      ? '<p role="alert">' + rt(lang, 'noLink') + '</p>' + button('dare-again', icon('again') + '<span class="lbl">' + rt(lang, 'retry') + '</span>', 'big')
      : scenePreview(image) + '<p class="invite">' + caption + '</p>' + (state === 'sealed' ? '<p class="rules">' + rt(lang, 'offlineLink') + '</p>' : '') +
        '<div class="dare-actions">' +
        button('dare-copy', icon('link') + '<span class="lbl">' + rt(lang, 'copyLink') + '</span>', 'big') +
        (canShare ? button('dare-share', icon('more') + '<span>' + rt(lang, 'shareLink') + '</span>', 'tile') : '') + '</div>'
  const close = '<button class="stepped tool" data-action="replay-close" aria-label="' + t(lang, 'close') + '">' + icon('close') + '</button>'
  return '<div class="met dare-card"><div class="dare-head">' + title(rt(lang, 'challenge')) + close + '</div>' +
    body + '<p class="share-toast" role="status"></p></div>'
}

// The morning after: why, how much, how loud, and the same room again.
function silentResult(game, lang, dare) {
  const { outcome, peak, points } = game.silent
  const won = outcome === 'win'
  const key = 'silent' + outcome[0].toUpperCase() + outcome.slice(1)
  const tile = (label, value) => '<div><dt>' + label + '</dt><dd>' + value + '</dd></div>'
  return resultCard('silent-card ' + (won ? 'won' : 'lost'),
    title('<span>' + t(lang, key + 'Title') + '</span>') +
    '<p class="quote">' + t(lang, key + 'Why', { acc: game.accuracy, goal: game.level.goals[0] }) + '</p>',
    (dare
      ? versus(dare.mine, dare.theirs, lang)
      : '<dl class="result-tiles">' +
        tile(t(lang, 'colHit'), game.accuracy + '%') +
        tile(t(lang, 'silentPeak'), Math.round(peak)) +
        tile(t(lang, 'silentPoints'), formatNumber(Math.round(points), lang)) +
        '</dl>') + badgeRow(game, lang),
    button('retry', icon('again') + '<span class="lbl">' + t(lang, 'silentRetry') + '</span>', 'big') +
    clipRow(game, lang) +
    '<div class="secondary">' + button('challenge', icon('ghost') + '<span>' + rt(lang, dare ? 'challengeBack' : 'challenge') + '</span>') +
    button('leave-silent', icon('flag') + '<span>' + t(lang, 'silentLeave') + '</span>') +
    '</div>')
}

// The pause button's card: stop for a moment, without the whole menu. `note`: what a live room must know.
export const holdCard = (lang, note) =>
  '<div class="met hold"><div class="menu-head">' + title('<span>' + t(lang, 'paused') + '</span>') + '</div>' +
  (note ? '<p class="rules">' + note + '</p>' : '') +
  button('resume', icon('play') + '<span class="lbl">' + t(lang, 'resume') + '</span>', 'big') +
  button('pause', icon('menu') + '<span>' + t(lang, 'menu') + '</span>', 'gate-ghost') + '</div>'

const playChoice = (action, graphic, heading, description, style) =>
  button(action, icon(graphic) + '<span><b>' + heading + '</b><small>' + description + '</small></span>' +
    icon('down'), 'play-choice ' + style)

export function pauseMenu(game, hapticsOn = true, lang = game.lang || 'en', data = null, soundOn = true, view = {}) {
  const goals = game.level.goals.join('%, ') + '%'
  const runScore = data?.run?.score || 0
  const streak = data?.run?.streak || 0
  const practice = game.starter !== undefined && data?.starter < STARTER_STAGES
  const bankNote = game.level.bumpers?.length
    ? '<p class="env-note">' + t(lang, 'bankNote') + '</p>'
    : ''
  const strip =
    '<dl class="stat-strip" aria-label="' +
    t(lang, 'endlessMode') +
    '">' +
    cell(t(lang, 'score'), '<strong>' + formatNumber(runScore, lang) + '</strong>') +
    cell(t(lang, 'streak'), '<strong>×' + streak + '</strong>') +
    cell(t(lang, 'bestScore'), '<strong>' + formatNumber(data?.bestScore || 0, lang) + '</strong>') +
    '</dl>'
  const nameLabel = view.account
    ? t(lang, 'worldEditName')
    : data?.name ? t(lang, 'worldEdit', { name: esc(data.name) }) : t(lang, 'worldName')
  const editName = view.guestAuth
    ? ''
    : '<button type="button" class="stepped edit-name" data-action="edit-name" aria-label="' +
      nameLabel +
      '" title="' +
      nameLabel +
      '">' +
      icon('pencil') +
      '</button>'
  return (
    '<div class="menu-head campaign-head">' +
    title(t(lang, 'paused')) +
    '<dl class="pause-profile">' +
    cell(t(lang, 'worldName'), esc(view.guestAuth ? t(lang, 'guestLabel') : (data?.name || t(lang, 'worldNoName')))) +
    cell(t(lang, 'worldRank'), '<div id="pauseWorldRank" role="status">' +
      pauseWorldRank(view.board, view.cache, lang) + '</div>') +
    '</dl>' +
    editName +
    closeBtn(lang) +
    '</div>' +
    '<div class="menu-col">' +
    (view.rule
      ? '<p class="silent-how special-how"><strong>' + t(lang, 'stage') + ' ' + (game.index + 1) + ' · ' + game.level.name + '</strong> ' + view.rule + '</p>'
      : '') +
    strip +
    button('resume', icon('play') + '<span class="lbl">' + t(lang, 'resume') + '</span>', 'big') +
    '<div class="menu-actions">' +
    (game.ended ? '' : retryBtn(lang, game.starter === undefined && !!data?.run?.retried, game.starter !== undefined)) +
    (practice
      ? button('skip-starter', icon('play') + '<span class="lbl">' + t(lang, 'starterSkipMenu') + '</span>', 'tile skip-starter')
      : '<button class="stepped tile newrun" data-action="newrun">' +
        icon('flag') +
        '<span class="lbl">' +
        t(lang, 'newRun') +
        '</span></button>') +
    button('ranking', icon('trophy') + '<span class="lbl">' + t(lang, 'ranking') + '</span>', 'tile menu-rank') +
    '</div>' +
    '<div class="menu-more">' +
    (practice ? '' : playChoice('challenge', 'target', rt(lang, 'challenge'), tt(lang, 'stageDareAsk'), 'dare-choice')) +
    playChoice('silent', 'ghost', t(lang, 'silentMode'), t(lang, 'silentAsk'), 'night-choice') +
    button('lobby', icon('play') + '<span>1 VS 1 · ' + (view.party ? duo(lang, 'party') + ' · ' : '') + duo(lang, 'streamShort') + '</span>', 'lobby-link') +
    playChoice('modes', 'grid', tt(lang, 'modes'), tt(lang, 'modesAsk'), 'modes-choice') +
    '</div>' +
    '</div><div class="menu-col">' +
    '<section class="menu-settings" aria-label="' +
    t(lang, 'settings') +
    '">' +
    '<div class="pause-lang"></div>' +
    toggle('sound', t(lang, 'sound'), soundOn, soundOn ? 'sound' : 'mute') +
    toggle('haptics', t(lang, 'haptics'), hapticsOn, 'vibrate') +
    '</section>' +
    (view.account ? '<div class="secondary account">' +
      button('sign-out', view.account.logout) +
      button('delete-account', view.account.delete) + '</div>' : '') +
    (view.guestAuth ? button('sign-in', t(lang, 'signInGoogle'), 'menu-signin') : '') +
    '<details class="fold-card audio-mix"><summary><span>' +
    duo(lang, 'audioMix') +
    '</span></summary>' +
    (() => {
      const prefs = view.audioPrefs || { voice: 1, env: 0.75, sfx: 0.85 }
      const slider = (key, label, val) =>
        '<label class="mix-row"><span>' + duo(lang, label) + '</span>' +
        '<input type="range" min="0" max="100" value="' + Math.round(val * 100) + '" data-audio-bus="' + key + '" aria-label="' + duo(lang, label) + '">' +
        '<b>' + Math.round(val * 100) + '%</b></label>'
      const regions = REGIONS_BY_LANG[lang] || ['STD']
      const cur = view.slangRegion || 'AUTO'
      const opts = ['AUTO', ...regions].map((r) =>
        '<option value="' + r + '"' + (r === cur ? ' selected' : '') + '>' + (r === 'AUTO' ? duo(lang, 'regionAuto') : r) + '</option>').join('')
      return slider('voice', 'volVoice', prefs.voice) +
        slider('env', 'volEnv', prefs.env) +
        slider('sfx', 'volSfx', prefs.sfx) +
        '<label class="mix-row"><span>' + duo(lang, 'slangRegion') + '</span>' +
        '<select data-slang-region="' + lang + '" aria-label="' + duo(lang, 'slangRegion') + '">' + opts + '</select></label>' +
        button('voice-dl', icon('save') + '<span>' + duo(lang, 'voiceOffline') + '</span>', 'gate-ghost mix-dl') +
        (view.voiceNote ? '<p class="mix-note" role="status">' + view.voiceNote + '</p>' : '')
    })() +
    '</details>' +
    '<details class="fold-card howto"><summary><span>' +
    t(lang, 'howToPlay') +
    '</span></summary>' +
    bankNote +
    '<p>' +
    t(lang, 'pauseControls') +
    '</p><p>' +
    t(lang, 'pauseGoals', { goals, acc: game.accuracy }) +
    '</p><p class="env-note">' +
    t(lang, 'itemsCarryNote') +
    '</p></details>' +
    '</div>'
  )
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

export function pauseWorldRank(world, cache, lang) {
  const live = world && !world.error
  const board = live ? world : cache?.board
  if (!board) return '<small>' + t(lang, world === undefined ? 'worldLoading' : 'pauseRankOffline') + '</small>'
  const rank = board.rank > 0
    ? '#' + formatNumber(board.rank, lang) + ' / ' + formatNumber(board.total, lang)
    : t(lang, 'worldUnranked')
  return '<strong>' + rank + '</strong>' +
    (!live && world !== undefined ? '<small>' + t(lang, 'pauseRankOffline') + '</small>' : '')
}

function worldSection(data, world, lang, view) {
  const board = world && !world.error ? world : view.cache?.board
  const msg = world === undefined ? 'worldLoading'
    : world?.error === 429 ? 'worldSlow' : !world || world.error ? 'worldOffline' : ''
  const cached = board && board === view.cache?.board && (!world || world.error)
  const status = (msg ? '<p class="world-status" role="status">' + t(lang, msg) + '</p>' : '') +
    (cached ? '<p class="world-status">' + t(lang, 'worldCached', {
      date: new Date(view.cache.at).toLocaleString(lang),
    }) + '</p>' : '')
  const mine = board?.rank > 0
    ? '<dl class="world-rank">' +
      '<div><dt>' + t(lang, 'worldRank') + '</dt><dd><strong>#' +
      formatNumber(board.rank, lang) + '</strong><small>' +
      t(lang, 'worldOf', { n: formatNumber(board.total, lang) }) + '</small></dd></div>' +
      (Number.isSafeInteger(board.myScore) ? '<div><dt>' + t(lang, 'worldPosted') +
        '</dt><dd><strong>' + formatNumber(board.myScore, lang) + '</strong></dd></div>' : '') + '</dl>'
    : board && !view.guestAuth && board.projectedRank > 0
      ? '<dl class="world-rank">' +
        '<div><dt>' + t(lang, 'worldRank') + '</dt><dd><strong>#' +
        formatNumber(board.projectedRank, lang) + '</strong><small>' +
        t(lang, 'worldOf', { n: formatNumber(board.total, lang) }) + '</small></dd></div>' +
        '<div><dt>' + t(lang, 'worldPosted') + '</dt><dd><small>' +
        t(lang, 'worldUnranked') + '</small></dd></div></dl>'
      : board && !view.guestAuth
        ? '<p class="world-status">' + t(lang, 'worldUnranked') + '</p>'
        : ''
  let legacyRank = 0
  const rowTitle = (rank, score) => '<small class="rank-title">' +
    titleName(titleIndex({ rank, total: board.total, score }), lang) + '</small>'
  const topList = (board?.top || []).slice(0, 20)
  const rowsArr = topList.map((row, i, top) => {
    if (i === 0 || row.score !== top[i - 1].score) legacyRank = i + 1
    const r = row.rank || legacyRank
    const medal = r <= 3 ? ' r' + r : ''
    return '<tr class="' + (row.me ? 'me' : '') + medal + '"><td>' + formatNumber(r, lang) +
      '</td><td title="' + esc(row.name) + '">' + esc(row.name) + (row.me ? ' (' + t(lang, 'worldYou') + ')' : '') +
      rowTitle(r, row.score) + '</td><td>' + formatNumber(row.score, lang) + '</td></tr>'
  })
  if (board?.rank > 20 && !topList.some((row) => row.me)) {
    rowsArr.push(
      '<tr class="me pinned"><td>#' + formatNumber(board.rank, lang) +
      '</td><td title="' + esc(data.name || t(lang, 'worldYou')) + '">' +
      esc(data.name || t(lang, 'worldYou')) + ' (' + t(lang, 'worldYou') + ')' + rowTitle(board.rank, board.myScore) + '</td><td>' +
      formatNumber(board.myScore || 0, lang) + '</td></tr>',
    )
  }
  const rows = rowsArr.join('')
  const top = rows
    ? '<div class="world-top-wrap"><table class="world-top"><caption>' + t(lang, 'worldTop') +
      '</caption><tbody>' + rows + '</tbody></table></div>'
    : board ? '<p class="world-status">' + t(lang, 'worldEmpty') + '</p>' : ''
  const profile = view.guestAuth
    ? '<div class="guest-world-card">' +
      '<div class="world-profile"><span class="profile-face" aria-hidden="true"></span>' +
      '<div><small>' + t(lang, 'worldName') + '</small><strong>' + t(lang, 'guestLabel') + '</strong></div></div>' +
      (view.guestBest > 0 && board?.projectedRank > 0
        ? '<dl class="world-rank guest-rank">' +
          '<div><dt>' + t(lang, 'worldRank') + '</dt><dd><strong>#' +
          formatNumber(board.projectedRank, lang) + '</strong><small>' +
          t(lang, 'worldOf', { n: formatNumber(board.total, lang) }) + '</small></dd></div>' +
          '<div><dt>' + t(lang, 'bestScore') + '</dt><dd><strong>' +
          formatNumber(view.guestBest, lang) + '</strong></dd></div></dl>'
        : '<p class="guest-pitch">' + t(lang, 'guestWorldPitch') + '</p>') +
      button(
        view.guestBest > 0 ? 'sign-in-claim' : 'sign-in',
        view.guestBest > 0 && board?.projectedRank > 0
          ? t(lang, 'signInToClaim', { rank: formatNumber(board.projectedRank, lang) })
          : t(lang, 'signInGoogle'),
        'big guest-cta',
      ) +
      '</div>'
    : view.editingName
    ? '<form class="name-form" id="nameForm"><label for="nameInput">' + t(lang, 'worldName') + '</label>' +
      '<div><input id="nameInput" type="text" maxlength="16" minlength="2" autocomplete="nickname" ' +
      'enterkeyhint="done" aria-describedby="nameHelp" value="' + esc(data.name || '') + '">' +
      '<button type="submit" class="stepped">' + t(lang, 'worldSave') + '</button></div>' +
      '<p id="nameHelp">' + t(lang, 'worldNameHelp') +
      (view.nameError ? ' <span role="alert">' + t(lang, 'worldNameHint') + '</span>' : '') + '</p>' +
      '<button type="button" class="stepped" data-action="cancel-name">' + t(lang, 'worldCancelName') + '</button></form>'
    : '<div class="world-profile"><span class="profile-face" aria-hidden="true"></span>' +
      '<div><small>' + t(lang, 'worldName') + '</small><strong>' +
      esc(data.name || t(lang, 'worldNoName')) + '</strong></div>' +
      button('open-name', t(lang, data.name ? 'worldEditName' : 'worldSetName')) + '</div>'
  return '<section class="world">' + profile + status + mine + top +
    '<div class="secondary">' + button('refresh-rank', t(lang, 'worldRefresh')) +
    (view.candidate && !view.busy ? button('offer-score', t(lang, 'worldOffer')) : '') +
    '</div></section>'
}

// Title, "Top x%" and the distance to the next title.
function titleBadge(info, lang) {
  const place = info.rank === 1 ? st(lang, 'worldFirst')
    : info.percent !== null ? st(lang, 'topPercent', { p: formatNumber(info.percent, lang) }) : ''
  return '<div class="title-badge"><strong>' + titleName(info.index, lang) + '</strong>' +
    (place ? '<em>' + place + '</em>' : '') +
    (info.next ? '<small>' + st(lang, 'toNext', {
      n: formatNumber(info.next.points, lang), title: titleName(info.next.index, lang),
    }) + '</small>' : '') + '</div>'
}

function shareSection(info, lang, view) {
  const link = scoreLink(info, lang, view.link || '')
  const tile = (id, label, extra) => '<' + extra + ' class="share-tile share-' + id + '">' +
    icon(id) + '<span>' + label + '</span></' + extra.split(' ')[0] + '>'
  const intents = shareTargets(shareText(info, lang), link).map((s) =>
    tile(s.id, s.label, 'a href="' + esc(s.href) + '" target="_blank" rel="noopener noreferrer"'))
  const act = (id, action, label) => tile(id, label, 'button type="button" data-action="' + action + '"')
  return '<section class="share" aria-label="' + st(lang, 'share') + '"><h3>' + st(lang, 'share') + '</h3>' +
    '<div class="share-grid">' + intents.join('') +
    act('instagram', 'share-instagram', 'Instagram') +
    act('link', 'share-copy', st(lang, 'copy')) +
    (view.canShare ? act('more', 'share-more', st(lang, 'more')) : '') +
    '</div><p class="share-toast" role="status"></p></section>'
}

// proposal: { score, name, standing, error, saved }; view: { link, canShare }
export function publishDialog(proposal, busy, lang, view = {}) {
  const { score = 0, name, estimate, error, saved } = proposal || {}
  const info = proposal?.standing ||
    { ...standing(null, score), rank: estimate || 0 }
  const feedback = error === undefined || busy || saved ? '' : '<p class="auth-error" role="alert">' +
    (error === 429 ? t(lang, 'worldSlow') : st(lang, error === 'timeout' ? 'timeout' : 'failed')) + '</p>'
  const primary = saved
    ? '<p class="saved-note" role="status">' + icon('check') + st(lang, 'saved') + '</p>' +
      button('view-ranking', st(lang, 'seeTop'), 'big')
    : busy
      ? '<button class="stepped big" data-action="confirm-score" disabled aria-busy="true">' +
        '<span class="spinner" aria-hidden="true"></span>' + st(lang, 'saving') + '</button>'
      : name
        ? button('confirm-score', st(lang, error === undefined ? 'save' : 'retry'), 'big')
        : button('edit-name', t(lang, 'worldName'), 'big')
  return (
    '<div class="publish-head">' + icon('trophy') + title(t(lang, 'worldConsent')) + '</div>' +
    '<div class="publish-body"><div class="publish-main">' +
    '<div class="publish-card">' +
    (info.rank
      ? '<div class="publish-rank"><small>' + t(lang, 'worldRank') + '</small><strong>#' +
        formatNumber(info.rank, lang) + '</strong></div>'
      : '') +
    '<div class="publish-meta"><span class="publish-name">' +
    esc(name || t(lang, 'worldNoName')) +
    '</span><strong class="publish-score">' +
    formatNumber(score, lang) +
    ' <small>PTS</small></strong></div></div>' +
    titleBadge(info, lang) +
    feedback +
    '<div class="publish-actions">' + primary + '</div></div>' +
    '<div class="publish-side">' + shareSection({ ...info, score }, lang, view) +
    button('cancel-score', saved ? st(lang, 'close') : t(lang, 'worldSkip'), 'gate-ghost') +
    '</div></div>'
  )
}

export function ranking(data, canSave, lang = 'en', world, view = {}) {
  const pts = total(data)
  const evo = characterLevel(pts, lang)
  // Bar toward the next character evolution (the only points-based ladder; metal names are SR tiers).
  const progress = evo.next ? Math.min(1, (pts - evo.min) / (evo.next.min - evo.min)) : 1
  const ladder = allEvolutions(lang)
    .map((e) => {
      const cls = e.level === evo.level ? 'current' : e.level < evo.level ? 'unlocked' : 'locked'
      const tag = e.id === 'prehistoric' ? ' <em class="apex">' + t(lang, 'strongestBadge') + '</em>' : ''
      return (
        '<li class="' +
        cls +
        '"><span><strong>' +
        t(lang, 'charLevel', { n: e.level }) +
        '</strong> · ' +
        e.name +
        tag +
        '<br><small class="evo-drink" style="color:' +
        e.drink.accent +
        '">' +
        e.drink.name +
        ' · ' +
        e.drink.effect +
        '</small></span><small>' +
        formatNumber(e.min, lang) +
        '</small></li>'
      )
    })
    .join('')
  const top = data.records
    .map((run, i) => ({ ...run, i }))
    .sort((a, b) => b.points - a.points)
    .slice(0, 5)
  const rows = top
    .map((run, place) => {
      const percent = run.hits ? Math.floor((run.hits * 100) / TANK) + '%' : t(lang, 'legacy')
      const where = run.room !== null && run.room !== undefined ? roomName(run.room, lang) : '—'
      return (
        '<tr><td>' +
        (place + 1) +
        '</td><td>' +
        where +
        '</td><td>' +
        percent +
        '</td><td>' +
        formatNumber(run.points, lang) +
        '</td></tr>'
      )
    })
    .join('')
  const evoSection =
    '<details class="fold evo-fold"><summary>' +
    icon('trophy') +
    '<span>' +
    t(lang, 'evoSection') +
    '</span><em>' +
    t(lang, 'charLevel', { n: evo.level }) +
    '</em></summary><div class="fold-body"><div class="badge">' +
    icon('trophy') +
    t(lang, 'points', { n: formatNumber(pts, lang) }) +
    '</div><div class="rank-bar"><div style="width:' +
    100 * progress +
    '%"></div></div>' +
    '<div class="evo-box"><div class="evo-head"><strong>' +
    t(lang, 'charLadder') +
    '</strong><span>' +
    (evo.next
      ? t(lang, 'charNext', { pts: formatNumber(evo.next.min, lang) })
      : t(lang, 'charMax')) +
    '</span></div><ul class="evo-list">' +
    ladder +
    '</ul></div></div></details>'
  const board = world && !world.error ? world : view.cache?.board
  return (
    closeBtn(lang) +
    title(t(lang, 'worldTitle')) +
    worldSection(data, world, lang, view) +
    titleBadge(standing(board, data.bestScore || 0), lang) +
    '<div class="stats run-summary"><span>' +
    t(lang, 'bestScore') +
    '<strong>' +
    formatNumber(data.bestScore || 0, lang) +
    '</strong></span><span>' +
    t(lang, 'streak') +
    '<strong>×' +
    (data.bestStreak || 0) +
    '</strong></span></div>' +
    evoSection +
    (canSave ? '' : '<p class="world-status">' + t(lang, 'noSave') + '</p>') +
    backBtn(lang)
  )
}

// Every result card: the stars sit on its top edge (none at all for none), the rows scroll if they must,
// and the buttons never lie over a row.
export const resultCard = (kind, main, side, actions, stars = 0) =>
  '<div class="result ' + kind + '">' +
  (stars ? '<div class="stars result-stars" role="img" aria-label="' + stars + '">' + starsRow(stars) + '</div>' : '') +
  '<div class="result-scroll"><div class="result-main">' + main + '</div><div class="result-side">' + side + '</div></div>' +
  '<div class="result-actions">' + actions + '</div></div>'

// The card of a Starter step: practice points and one button, nothing that belongs to a run.
function starterResult(game, data, lang) {
  const won = game.rating > 0,
    done = data.starter >= STARTER_STAGES,
    n = game.starter + 1
  const { short, far } = game.misses
  const tip = !won && game.starter === 2 ? t(lang, 'starterCoach3')
    : !won && Math.max(short, far) >= 20 && short !== far ? duo(lang, short > far ? 'shortAim' : 'farAim') : ''
  const quote = tip ? '<p class="need">' + tip + '</p>' : game.endQuote ? '<p class="quote">“' + game.endQuote + '”</p>' : ''
  const points = won
    ? '<div class="score-hero"><p><strong>' + t(lang, 'starterPoints', { n: formatNumber(game.score?.points || 0, lang) }) + '</strong></p></div>'
    : ''
  const need = won
    ? ''
    : '<small class="need">' + (game.timeUp ? '<span>' + t(lang, 'timeUpNote') + '</span>' : '') +
      '<span>' + t(lang, 'needGoal', { goal: game.level.goals[0] }) + '</span></small>'
  const label = done ? 'starterReal' : won ? 'starterNext' : 'starterAgain'
  return resultCard('starter ' + (won ? 'won' : 'lost'),
    title('<span>' + (won ? t(lang, 'starterDoneTitle', { n }) : t(lang, 'starterMissed')) + '</span>') + quote,
    '<div class="starter-strip">' + points +
    '<dl class="result-tiles"><div><dt>' + t(lang, 'colHit') + '</dt><dd>' + game.accuracy + '%' + need + '</dd></div></dl></div>' +
    (won ? '' : '<p class="carried">' + t(lang, 'starterSafe') + '</p>'),
    button(won || done ? 'next' : 'retry', icon(won || done ? 'play' : 'again') + '<span class="lbl">' + t(lang, label) + '</span>', 'big') +
    clipRow(game, lang),
    game.rating)
}
export function results(game, data, lang = game.lang || 'en', view = {}) {
  if (game.silent) return silentResult(game, lang, view.dare)
  if (game.starter !== undefined) return starterResult(game, data, lang)
  const won = game.rating > 0,
    score = game.score
  const summary = won ? t(lang, 'sum' + game.rating) : t(lang, 'runOver')
  const quote = game.endQuote ? '<p class="quote">“' + game.endQuote + '”</p>' : ''
  const trickCount = Math.round(game.scoredBankHits || (won ? game.bankHits : 0))
  const bankStat =
    won && score?.bankBonus > 0
      ? '<p class="bank-note">' +
        t(lang, 'trickBonus', { n: formatNumber(score.bankBonus, lang) }) +
        (score.maxBounces >= 2 ? ' · ' + t(lang, 'trickCushion', { n: score.maxBounces }) : '') +
        '</p>'
      : trickCount > 0
        ? '<p class="bank-note">' + t(lang, 'bankStat', { n: formatNumber(trickCount, lang) }) + '</p>'
        : ''
  const evoBanner =
    won && score?.evolved
      ? '<p class="evo-banner">' +
        t(lang, 'charEvolved', { n: score.evolution.level, name: score.evolution.name }) +
        '</p>'
      : ''
  const giftDrink = score?.gift?.type === 'drink'
    ? bottleDrink(game.rankPoints, score.gift.bottle, lang)
    : null
  const giftBanner =
    won && score?.gift
      ? '<p class="gift-banner">' +
        icon(giftDrink ? 'bottle' : 'support') +
        (giftDrink
          ? t(lang, 'bonusDrink', { name: giftDrink.name }) + ' · ' + giftDrink.effect
          : t(lang, 'bonusSupport')) +
        '</p>'
      : ''
  const count = (n) => '<span data-count="' + n + '">' + formatNumber(n, lang) + '</span>'
  const tile = (key, value) => '<div><dt>' + key + '</dt><dd>' + value + '</dd></div>'
  const heroScore = won
    ? '<div class="score-hero"><p><strong>' +
      t(lang, 'roundPts', { n: count(score.points) }) +
      '</strong></p><small>' +
      t(lang, 'seconds', { n: formatNumber(score.time, lang) }) +
      '</small></div>'
    : '<div class="score-hero"><small>' +
      t(lang, 'score') +
      '</small><p><strong>' +
      count(data.run?.score || 0) +
      '</strong></p></div>'
  // What it took, in small under what was hit.
  const need = won
    ? ''
    : '<small class="need">' + (game.timeUp ? '<span>' + t(lang, 'timeUpNote') + '</span>' : '') +
      '<span>' + t(lang, 'needGoal', { goal: game.level.goals[0] }) + '</span></small>'
  const tiles =
    '<dl class="result-tiles">' +
    (won
      ? tile(t(lang, 'totalRunPts'), formatNumber(score.runScore, lang)) + tile(t(lang, 'streak'), '×' + score.streak)
      : tile(t(lang, 'bestScore'), formatNumber(data.bestScore || 0, lang)) + tile(t(lang, 'streak'), '×' + (data.run?.streak || 0))) +
    tile(t(lang, 'colHit'), game.accuracy + '%' + need) +
    '</dl>'
  const real = won && score?.reality
  const realityNote = real
    ? '<p class="reality-note"><b>' + t(lang, game.level.boss ? 'bossProTitle' : 'realityCheck') + ' \u00d7' + real.bonus + '</b> ' +
      // One thing about it: the title if there is one, else the count.
      (real.title && !real.newTitle
        ? '· ' + t(lang, 'realityTitle' + real.title)
        : t(lang, real.newTitle ? 'realityTitleNew' : 'realityClears', {
          n: real.clears,
          title: real.title ? t(lang, 'realityTitle' + real.title) : '',
        })) +
      '</p>'
    : ''
  const chips = realityNote + evoBanner + giftBanner + bankStat
  const carried = won
    ? '<p class="carried">' + t(lang, 'carryItems', { drinks: score.bottles, supports: score.supports }) + '</p>'
    : ''
  const guestBanner = view.guestOffer
    ? '<div class="guest-claim-banner"><p>' +
      t(lang, 'guestRankBanner', {
        rank: formatNumber(view.guestOffer.rank, lang),
        total: formatNumber(view.guestOffer.total, lang),
      }) +
      '</p><button class="stepped claim-btn" data-action="sign-in-claim" aria-label="' +
      t(lang, 'signInToClaim', { rank: formatNumber(view.guestOffer.rank, lang) }) +
      '">' + t(lang, 'signInShort') + '</button></div>'
    : ''
  const secondary = (...buttons) => '<div class="secondary">' + buttons.join('') + '</div>'
  const rankBtn = button('ranking', icon('trophy') + '<span>' + t(lang, 'ranking') + '</span>')
  const dareBtn = button('challenge', icon('ghost') + '<span>' + rt(lang, 'dareStage') + '</span>')
  const newBtn = button('newrun', icon('flag') + '<span>' + t(lang, 'newRun') + '</span>', 'newrun')
  const primary = (action, iconName, label, extra = '') =>
    button(action, icon(iconName) + '<span class="lbl">' + label + '</span>', 'big' + extra)
  // A won card has no New Run, so a fast tap cannot wipe the run.
  const actions = won
    ? primary('next', 'play', t(lang, 'nextChallenge')) + secondary(rankBtn, dareBtn)
    : canRevive(data, game)
      ? primary('revive', 'again', t(lang, 'reviveBtn') + '<small>' + icon('bottle') + t(lang, 'reviveCost') + '</small>', ' revive') + secondary(rankBtn, newBtn, dareBtn)
      : primary('newrun', 'flag', t(lang, 'newRun')) + secondary(rankBtn, dareBtn)
  return resultCard(won ? 'won' : 'lost',
    title('<span>' + summary + '</span>') + quote,
    '<div class="result-score">' + heroScore + tiles + '</div>' +
    bestRankRow(game, data, lang) +
    badgeRow(game, lang) +
    (chips || carried ? '<div class="result-chips">' + chips + carried + '</div>' : '') +
    guestBanner,
    actions + clipRow(game, lang),
    game.rating)
}
