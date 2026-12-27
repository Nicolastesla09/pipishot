// Cards and menus of everything outside the campaign. They only show what they are given.
import { badgeRow, button, clipRow, closeBtn, resultCard, title, toggle, versus } from './dialogs.js'
import { icon } from './icons.js'
import { formatNumber, LOCALE, normalizeLang, roomName, t } from './i18n.js'
import { rt } from './replay-i18n.js'
import { HEARTS } from './progress.js'
import { BREWS, DRINK_IDS } from './bar.js'
import { dayCode, dayOf, FREE_COUNT, freeCode, freeRoom, isDareable, parseStageCode, runStage, SPECIALS, trialResult } from './trial.js'
import { levelAt } from './levels.js'
import { tt } from './trial-i18n.js'
import { duo } from './duo-i18n.js'
import { decode, isCustom } from './custom.js'
import { makerSection } from './maker.js'
import { streamSection } from './streamer.js'

export const dayName = (day, lang, month = 'short') =>
  new Date(day + 'T00:00:00Z').toLocaleDateString(LOCALE[normalizeLang(lang)], { day: 'numeric', month, timeZone: 'UTC' })
export function trialName(code, lang) {
  const day = dayOf(code)
  const stage = parseStageCode(code)
  if (stage) return t(lang, 'stage') + ' ' + (stage.index + 1) + ' \u00b7 ' + roomName(levelAt(stage.index, stage.seed, lang, stage.orderVersion, stage.day).room, lang)
  if (isCustom(code)) return duo(lang, 'customName') + ' \u00b7 ' + roomName(decode(code).room, lang)
  if (freeRoom(code)) return tt(lang, 'name_free') + ' \u00b7 ' + tt(lang, 'free' + freeRoom(code))
  return day ? tt(lang, 'dayLabel', { date: dayName(day, lang) }) : tt(lang, 'name_' + code.replace(/^t-/, '').replace(/-\d+$/, ''), { n: runStage(code) })
}
// The same in a word or two, for the pill at the top.
export function trialShort(code, lang) {
  const day = dayOf(code)
  const stage = parseStageCode(code)
  if (stage) return roomName(levelAt(stage.index, stage.seed, lang, stage.orderVersion, stage.day).room, lang)
  if (isCustom(code)) return duo(lang, 'customName')
  return day ? tt(lang, 'daily') + ' \u00b7 ' + dayName(day, lang) : trialName(code, lang)
}
// What it takes, in one line. Said as a turn begins, and in the pause menu.
export function trialGoal(game, lang) {
  const vars = { goal: game.level.goals[0], s: game.level.timeLimit }
  if (game.trial.rule) return tt(lang, 'rule_' + game.trial.rule, vars)
  return tt(lang, game.level.bank ? 'goalBank' : 'goal', vars)
}
export const heartsRow = (n, lang) =>
  '<span class="hearts" role="img" aria-label="' + tt(lang, 'heartsLeft', { n }) + '">' +
  Array.from({ length: HEARTS }, (_, i) => icon('heart').replace('<svg', '<svg class="' + (i < n ? 'left' : 'gone') + '"')).join('') + '</span>'

const settings = (lang, soundOn, hapticsOn) =>
  '<section class="menu-settings" aria-label="' + t(lang, 'settings') + '"><div class="pause-lang"></div>' +
  toggle('sound', t(lang, 'sound'), soundOn, soundOn ? 'sound' : 'mute') +
  toggle('haptics', t(lang, 'haptics'), hapticsOn, 'vibrate') + '</section>'

// `match`: whose turn it is, when two are playing. A turn of a match is not simply tried again.
// `edit`: a challenge of his own making.
export function trialPause(game, lang, soundOn, hapticsOn, match, edit) {
  return '<div class="menu-head">' + title('<span>' + (match ? match.who + ' \u00b7 ' : '') + trialName(game.code, lang) + '</span>') + closeBtn(lang) + '</div>' +
    '<div class="menu-col">' +
    button('resume', icon('play') + '<span class="lbl">' + t(lang, 'resume') + '</span>', 'big') +
    '<div class="menu-actions">' +
    (match
      ? match.again ? button(match.again, icon('again') + '<span class="lbl">' + duo(lang, 'startOver') + '</span>', 'tile') : ''
      : button('retry', icon('again') + '<span class="lbl">' + tt(lang, 'tryAgain') + '</span>', 'tile')) +
    (edit ? button('maker', icon('pencil') + '<span class="lbl">' + duo(lang, 'makeEdit') + '</span>', 'tile') : '') +
    button('modes', icon('menu') + '<span class="lbl">' + tt(lang, 'allModes') + '</span>', 'tile') +
    button('leave-silent', icon('flag') + '<span class="lbl">' + tt(lang, 'leave') + '</span>', 'tile') +
    '</div></div><div class="menu-col">' + settings(lang, soundOn, hapticsOn) +
    (match?.note ? '<p class="silent-how"><b>' + match.note + '</b></p>' : '') +
    '<p class="silent-how">' + trialGoal(game, lang) + (dayOf(game.code) && !match ? ' ' + tt(lang, 'how') : '') + '</p>' + (game.bar ? drinkList(lang) : '') + '</div>'
}
// Every drink with what it gives, what it takes and for how long.
const drinkList = (lang) => '<dl class="drink-list">' + DRINK_IDS.map((id) =>
  '<div style="--drink-color:' + BREWS[id].color + '"><dt>' + icon('d_' + id) + '<span>' + tt(lang, 'd_' + id) + '</span>' +
  (BREWS[id].lasts ? '<small>' + tt(lang, 'secs', { n: BREWS[id].lasts }) + '</small>' : '') + '</dt><dd>' + tt(lang, 'e_' + id) + '</dd></div>').join('') + '</dl>' +
  '<p class="hub-note">' + tt(lang, 'barRules') + '</p>'

const tile = (label, value) => '<div><dt>' + label + '</dt><dd>' + value + '</dd></div>'
export const seconds = (n, lang) => tt(lang, 'secs', { n: n.toLocaleString(LOCALE[normalizeLang(lang)], { minimumFractionDigits: 1, maximumFractionDigits: 1 }) })

// `run`: { state, n, hearts } in the gauntlet; `best` the best score on a special stage.
// `day`: { today, n, left, best, streak } for a daily puzzle, n < 0 in practice. `dare`: both sides of a duel.
export function trialCard(game, lang, { dare, day, run, best, edit } = {}) {
  const custom = isCustom(game.code)
  const r = trialResult(game)
  const need = { acc: r.acc, goal: game.level.goals[0] }
  const quote = game.endQuote ? '<p class="quote">\u201c' + game.endQuote + '\u201d</p>' : ''
  const status = day
    ? '<p class="day-row">' + (day.n >= 0 ? tt(lang, 'counted', { n: day.n + 1, of: day.of }) : tt(lang, 'practice')) +
      (day.best ? ' \u00b7 ' + tt(lang, 'bestOfDay', { n: formatNumber(day.best, lang) }) : '') +
      (day.streak > 1 ? ' \u00b7 ' + tt(lang, 'streak', { n: day.streak }) : '') + '</p>'
    : run
      ? '<p class="day-row">' + (run.state === 'over' ? tt(lang, 'runLost', { n: run.n }) : run.state === 'won' ? tt(lang, 'runWon') : heartsRow(run.hearts, lang)) + '</p>'
      : best
        ? '<p class="day-row">' + tt(lang, 'best', { n: formatNumber(best, lang) }) + '</p>'
        : edit
          ? '<p class="day-row">' + duo(lang, r.won ? 'makeProven' : 'makeProve') + '</p>'
          : ''
  const again = day && day.today && day.left <= 0 ? 'practise' : 'tryAgain'
  return resultCard('silent-card trial-card ' + (r.won ? 'won' : 'lost'),
    title('<span>' + tt(lang, r.won ? 'clearedT' : 'failedT') + '</span>') +
    '<p class="trial-name">' + trialName(game.code, lang) + '</p>' + quote +
    (r.won ? '' : '<p class="need">' + tt(lang, game.timeUp ? 'whyTime' : 'why', need) + '</p>') + status,
    (dare
      ? versus(dare.mine, dare.theirs, lang)
      : '<dl class="result-tiles">' + (game.bar
        ? tile(tt(lang, 'inBowl'), r.acc + '%') + tile(tt(lang, 'barTab'), game.level.brew.poured)
        : tile(tt(lang, 'score'), formatNumber(r.score, lang)) + tile(tt(lang, 'waterLeft'), r.left + '%')) + tile(tt(lang, 'time'), seconds(r.time, lang)) + '</dl>') + badgeRow(game, lang),
    (run && run.state !== 'again'
      ? button('run', icon('play') + '<span class="lbl">' + tt(lang, run.state === 'next' ? 'runNext' : 'runAgain') + '</span>', 'big')
      : edit && r.won
        ? button('challenge', icon('link') + '<span class="lbl">' + duo(lang, 'makeLink') + '</span>', 'big')
        : button('retry', icon('again') + '<span class="lbl">' + tt(lang, again) + '</span>', 'big')) +
    (edit ? '<div class="secondary">' + (r.won ? button('retry', icon('again') + '<span>' + tt(lang, 'tryAgain') + '</span>') : '') +
      button('maker', icon('pencil') + '<span>' + duo(lang, 'makeEdit') + '</span>') + '</div>' : '') +
    (day ? '<div class="secondary">' + button('day-share', icon('more') + '<span>' + tt(lang, 'shareDay') + '</span>') +
      (day.today ? '' : button('play:today', icon('play') + '<span>' + tt(lang, 'today') + '</span>')) + '</div>' : '') +
    clipRow(game, lang) +
    '<div class="secondary">' + (isDareable(game.code) && !edit && (!custom || r.won) ? button('challenge', icon('ghost') + '<span>' + rt(lang, dare ? 'challengeBack' : 'challenge') + '</span>') : '') +
    button('modes', icon('menu') + '<span>' + tt(lang, 'allModes') + '</span>') + '</div>' +
    '<p class="share-toast" role="status"></p>')
}

// The hub. `day`: { key, left, of, tries, best, streak, past: [{ key, best }] }; `best` by code;
// `run`: { stage, hearts } or null, and how far he once got.
export function modesDialog(lang, { day, best, run, furthest, stream }) {
  const gauntlet = '<section class="hub-day hub-run" aria-labelledby="hub-run"><div><h3 id="hub-run">' + tt(lang, 'run') + '</h3>' + (run ? heartsRow(run.hearts, lang) : '') + '</div>' +
    '<p>' + tt(lang, 'do_run') + (furthest ? ' ' + tt(lang, 'runBest', { n: furthest }) : '') + '</p>' +
    button('run', icon('play') + '<span class="lbl">' + (run ? tt(lang, 'runGo', { n: run.stage }) : tt(lang, 'runNew')) + '</span>', 'big') +
    '<p class="hub-note">' + tt(lang, 'runLocal') + '</p></section>'
  const specials = '<h4 class="hub-head">' + tt(lang, 'specials') + '</h4><div class="hub-list">' + SPECIALS.map((name) => {
    const score = best['t-' + name]
    return button('play:t-' + name, '<b>' + tt(lang, 'name_' + name) + '</b><span>' + tt(lang, 'do_' + name) + '</span><small>' +
      (score === undefined ? tt(lang, 'fresh') : (score >= 1000 ? '\u2713 ' : '') + tt(lang, 'best', { n: formatNumber(score, lang) + (score >= 1000 ? '' : '%') })) + '</small>', score >= 1000 ? 'done' : '')
  }).join('') + '</div>'
  const bar = '<section class="hub-day hub-bar" aria-labelledby="hub-bar"><div><h3 id="hub-bar">' + tt(lang, 'name_free') + '</h3></div>' +
    '<p>' + tt(lang, 'do_free') + '</p><div class="hub-past">' + Array.from({ length: FREE_COUNT }, (_, i) =>
      button('play:' + freeCode(i + 1), '<b>' + tt(lang, 'free' + (i + 1)) + '</b>')).join('') + '</div></section>'
  const two = '<section class="hub-day hub-duo" aria-labelledby="hub-duo"><div><h3 id="hub-duo">' + duo(lang, 'duo') + '</h3></div>' +
    '<p>' + duo(lang, 'duoWhat') + '</p><div class="hub-list">' +
    button('duel', '<b>' + duo(lang, 'crossing') + '</b><span>' + duo(lang, 'crossingDo') + '</span>') +
    button('pass', '<b>' + duo(lang, 'passName') + '</b><span>' + duo(lang, 'passDo') + '</span>') +
    button('room', '<b>' + duo(lang, 'roomName') + '</b><span>' + duo(lang, 'roomDo') + '</span>') + '</div></section>'
  const pips = Array.from({ length: day.of }, (_, i) => {
    const go = day.tries[i]
    return '<i class="' + (go === undefined ? '' : go?.won ? 'won' : 'lost') + '"></i>'
  }).join('')
  const today = '<section class="hub-day" aria-labelledby="hub-day"><div><h3 id="hub-day">' + tt(lang, 'dailyTitle') + '</h3><b>' + dayName(day.key, lang, 'long') + '</b></div>' +
    '<p class="pips"><span aria-hidden="true">' + pips + '</span>' + (day.left ? tt(lang, 'leftToday', { n: day.left }) : tt(lang, 'noneLeft')) + '</p>' +
    '<p class="hub-facts">' + (day.best ? tt(lang, 'bestOfDay', { n: formatNumber(day.best, lang) }) : tt(lang, 'noBest')) +
    (day.streak > 1 ? ' \u00b7 ' + tt(lang, 'streak', { n: day.streak }) : '') + '</p>' +
    button('play:today', icon('play') + '<span class="lbl">' + tt(lang, day.left ? 'playToday' : 'practiseToday') + '</span>', 'big') +
    '<p class="hub-note">' + tt(lang, 'dailyWhat') + ' ' + tt(lang, 'local') + '</p>' +
    '<h4>' + tt(lang, 'earlier') + '</h4><div class="hub-past">' + day.past.map(({ key, best }) =>
      button('play:' + dayCode(key), '<b>' + dayName(key, lang) + '</b><small>' + (best ? formatNumber(best, lang) : '\u2013') + '</small>')).join('') + '</div></section>'
  const night = button('silent', '<b>' + t(lang, 'silentMode') + '</b><span>' + t(lang, 'silentAsk') + '</span>', 'menu-3am')
  return '<div class="menu-head">' + title('<span>' + tt(lang, 'modes') + '</span>') + closeBtn(lang) + '</div>' +
    '<div class="menu-col">' + today + two + makerSection(lang) + bar + night + streamSection(stream, lang) + '</div><div class="menu-col">' + gauntlet + specials + '</div>'
}
