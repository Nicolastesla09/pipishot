// Cards and menus of everything outside the campaign. They only show what they are given.
import { badgeRow, button, clipRow, closeBtn, resultCard, title, toggle, versus } from './dialogs.js'
import { icon } from './icons.js'
import { formatNumber, LOCALE, normalizeLang, roomName, t } from './i18n.js'
import { compareNights } from './nights.js'
import { rt } from './replay-i18n.js'
import { BREWS, DRINK_IDS } from './bar.js'
import { dayCode, dayOf, FREE_COUNT, freeCode, freeRoom, isDareable, parseStageCode, runStage, trialResult } from './trial.js'
import { levelAt } from './levels.js'
import { tt } from './trial-i18n.js'
import { duo } from './duo-i18n.js'
import { decode, isCustom } from './custom.js'
import { streamSection } from './streamer.js'

export const dayName = (day, lang, month = 'short') =>
  new Date(day + 'T00:00:00Z').toLocaleDateString(LOCALE[normalizeLang(lang)], { day: 'numeric', month, timeZone: 'UTC' })
export function trialName(code, lang) {
  const day = dayOf(code)
  const stage = parseStageCode(code)
  if (stage) return t(lang, 'stage') + ' ' + (stage.index + 1) + ' \u00b7 ' + levelAt(stage.index, stage.seed, lang, stage.orderVersion, stage.day, stage.card).name
  if (isCustom(code)) return duo(lang, 'customName') + ' \u00b7 ' + roomName(decode(code).room, lang)
  if (freeRoom(code)) return tt(lang, 'name_free') + ' \u00b7 ' + tt(lang, 'free' + freeRoom(code))
  return day ? tt(lang, 'dayLabel', { date: dayName(day, lang) }) : tt(lang, 'name_' + code.replace(/^t-/, '').replace(/-\d+$/, ''), { n: runStage(code) })
}
// The same in a word or two, for the pill at the top.
export function trialShort(code, lang) {
  const day = dayOf(code)
  const stage = parseStageCode(code)
  if (stage) return levelAt(stage.index, stage.seed, lang, stage.orderVersion, stage.day, stage.card).name
  if (isCustom(code)) return duo(lang, 'customName')
  return day ? tt(lang, 'daily') + ' \u00b7 ' + dayName(day, lang) : trialName(code, lang)
}
// What it takes, in one line. Said as a turn begins, and in the pause menu.
export function trialGoal(game, lang) {
  const vars = { goal: game.level.goals[0], s: game.level.timeLimit }
  const rule = game.level.specialRule || game.trial?.rule
  if (rule) return tt(lang, 'rule_' + rule, vars)
  const hazard = game.level.inertia || (game.level.ash ? 'ash' : game.evaporates ? 'evap' : game.level.submerged ? 'depth'
    : game.level.wild && game.level.rope ? 'cliff' : game.level.wild && game.level.quake ? 'quake' : null)
  const goal = vars.s ? tt(lang, game.level.bank ? 'goalBank' : 'goal', vars) : vars.goal + '%'
  return hazard ? tt(lang, 'sg_' + hazard) + ' · ' + goal : goal
}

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
    (match?.party ? '' : button('modes', icon('menu') + '<span class="lbl">' + tt(lang, 'allModes') + '</span>', 'tile')) +
    button('leave-silent', icon('flag') + '<span class="lbl">' + (match?.party ? duo(lang, 'party') : tt(lang, 'leave')) + '</span>', 'tile') +
    '</div></div><div class="menu-col">' + settings(lang, soundOn, hapticsOn) +
    (match?.note ? '<p class="silent-how"><b>' + match.note + '</b></p>' : '') +
    '<p class="silent-how">' + trialGoal(game, lang) + '</p>' + (game.bar ? drinkList(lang) : '') + '</div>'
}
// Every drink with what it gives, what it takes and for how long.
const drinkList = (lang) => '<dl class="drink-list">' + DRINK_IDS.map((id) =>
  '<div style="--drink-color:' + BREWS[id].color + '"><dt>' + icon('d_' + id) + '<span>' + tt(lang, 'd_' + id) + '</span>' +
  (BREWS[id].lasts ? '<small>' + tt(lang, 'secs', { n: BREWS[id].lasts }) + '</small>' : '') + '</dt><dd>' + tt(lang, 'e_' + id) + '</dd></div>').join('') + '</dl>' +
  '<p class="hub-note">' + tt(lang, 'barRules') + '</p>'

const tile = (label, value) => '<div><dt>' + label + '</dt><dd>' + value + '</dd></div>'
export const seconds = (n, lang) => tt(lang, 'secs', { n: n.toLocaleString(LOCALE[normalizeLang(lang)], { minimumFractionDigits: 1, maximumFractionDigits: 1 }) })

// `day`: { today, n, left, best, streak } for a daily puzzle, n < 0 in practice. `dare`: both sides of a duel.
export function trialCard(game, lang, { dare, target, day, best, edit } = {}) {
  const custom = isCustom(game.code)
  const r = trialResult(game)
  const need = { acc: r.acc, goal: game.level.goals[0] }
  // A verified ghost outranks any display-only percentage in the URL.
  const friend = dare ? dare.theirs.acc : target?.hit
  const compared = !dare && Number.isInteger(friend)
  const verdict = dare ? compareNights(dare.mine, dare.theirs) : compared ? Math.sign(r.acc - friend) : 0
  const sendFirst = verdict > 0 && r.won && !day && !edit && isDareable(game.code)
  const verdictKey = verdict > 0 ? 'beat' : verdict < 0 ? 'lost' : 'tie'
  const comparison = compared
    ? '<p class="duel ' + verdictKey + '">' + (r.won && verdict > 0 ? tt(lang, 'clearedT') : rt(lang, verdictKey)) + '</p>' +
      '<dl class="result-tiles matchup">' + tile(rt(lang, 'yours'), r.acc + '%') + tile(rt(lang, 'theirs'), friend + '%') +
      tile(duo(lang, 'f_goal'), need.goal + '% ' + (r.won ? '✓' : '×')) + '</dl>'
    : ''
  const consolation = Number.isInteger(friend) && !r.won && r.acc < need.goal && r.acc > friend && !dare?.theirs.won
  const line = consolation ? tt(lang, 'roast' + (r.acc - friend) % 3) : game.endQuote
  const quote = line ? '<p class="quote">“' + line + '”</p>' : ''
  const heading = consolation || (compared && r.won && verdict > 0) ? 'beatFriend' : r.won ? 'clearedT' : 'failedT'
  const reason = consolation ? 'missedGoal' : game.timeUp ? 'whyTime' : 'why'
  const status = day
    ? '<p class="day-row">' + (day.n >= 0 ? tt(lang, 'counted', { n: day.n + 1, of: day.of }) : tt(lang, 'practice')) +
      (day.best ? ' \u00b7 ' + tt(lang, 'bestOfDay', { n: formatNumber(day.best, lang) }) : '') +
      (day.streak > 1 ? ' \u00b7 ' + tt(lang, 'streak', { n: day.streak }) : '') + '</p>'
    : best
      ? '<p class="day-row">' + tt(lang, 'best', { n: formatNumber(best, lang) }) + '</p>'
      : edit
        ? '<p class="day-row">' + duo(lang, r.won ? 'makeProven' : 'makeProve') + '</p>'
        : ''
  const again = day && day.today && day.left <= 0 ? 'practise' : 'tryAgain'
  return resultCard('silent-card trial-card ' + (compared ? 'compared ' : '') + (consolation ? 'consolation' : r.won ? 'won' : 'lost'),
    title('<span>' + tt(lang, heading) + '</span>') +
    '<p class="trial-name">' + trialName(game.code, lang) + '</p>' + quote +
    (r.won ? '' : '<p class="need">' + tt(lang, reason, { ...need, friend }) + '</p>') + status,
    (dare
      ? versus(dare.mine, dare.theirs, lang)
      : compared ? comparison : '<dl class="result-tiles">' + (game.bar
        ? tile(tt(lang, 'inBowl'), r.acc + '%') + tile(tt(lang, 'barTab'), game.level.brew.poured)
        : tile(tt(lang, 'score'), formatNumber(r.score, lang)) + tile(tt(lang, 'waterLeft'), r.left + '%')) + tile(tt(lang, 'time'), seconds(r.time, lang)) + '</dl>') + badgeRow(game, lang),
    (sendFirst
      ? button('challenge', icon('link') + '<span class="lbl">' + duo(lang, 'sendResult') + '</span>', 'big')
      : edit && r.won
      ? button('challenge', icon('link') + '<span class="lbl">' + duo(lang, 'makeLink') + '</span>', 'big')
      : button('retry', icon('again') + '<span class="lbl">' + tt(lang, again) + '</span>', 'big')) +
    (edit ? '<div class="secondary">' + (r.won ? button('retry', icon('again') + '<span>' + tt(lang, 'tryAgain') + '</span>') : '') +
      button('maker', icon('pencil') + '<span>' + duo(lang, 'makeEdit') + '</span>') + '</div>' : '') +
    (day ? '<div class="secondary">' + button('day-share', icon('more') + '<span>' + tt(lang, 'shareDay') + '</span>') +
      (day.today ? '' : button('play:today', icon('play') + '<span>' + tt(lang, 'today') + '</span>')) + '</div>' : '') +
    clipRow(game, lang) +
    '<div class="secondary">' + (sendFirst
      ? button('retry', icon('again') + '<span>' + duo(lang, 'rematch') + '</span>')
      : isDareable(game.code) && !edit && (!custom || r.won) ? button('challenge', icon('ghost') + '<span>' + rt(lang, dare ? 'challengeBack' : 'challenge') + '</span>') : '') +
    button('modes', icon('menu') + '<span>' + tt(lang, 'allModes') + '</span>') + '</div>' +
    '<p class="share-toast" role="status"></p>')
}

function dailySection(lang, day) {
  const pips = Array.from({ length: day.of }, (_, i) => {
    const go = day.tries[i]
    return '<i class="' + (go === undefined ? '' : go?.won ? 'won' : 'lost') + '"></i>'
  }).join('')
  const facts = [
    day.best && tt(lang, 'bestOfDay', { n: formatNumber(day.best, lang) }),
    day.streak > 1 && tt(lang, 'streak', { n: day.streak }),
  ].filter(Boolean).join(' · ')
  const past = day.past.map(({ key, best }) =>
    button('play:' + dayCode(key), '<b>' + dayName(key, lang) + '</b>' +
      (best ? '<small>' + formatNumber(best, lang) + '</small>' : ''))).join('')
  return '<section class="hub-today" aria-labelledby="hub-day"><div class="hub-round"><div>' +
    '<h3 id="hub-day">' + tt(lang, 'dailyTitle') + ' <small>' + dayName(day.key, lang) + '</small></h3>' +
    '<p class="pips"><span aria-hidden="true">' + pips + '</span>' + tt(lang, day.left ? 'leftToday' : 'noneLeft', { n: day.left }) + '</p>' +
    '</div>' +
    button('play:today', icon('play') + '<span class="lbl">' + tt(lang, day.left ? 'playToday' : 'practise') + '</span>', 'big') + '</div>' +
    (facts ? '<p class="hub-facts">' + facts + '</p>' : '') +
    '<details class="hub-history"><summary>' + icon('calendar') + tt(lang, 'earlier') + icon('down') + '</summary>' +
    '<div class="hub-past">' + past + '</div><p>' + tt(lang, 'dailyWhat') + ' · ' + tt(lang, 'local') + '</p></details></section>'
}

export function modesDialog(lang, { day, stream }) {
  const bar = '<section class="hub-bar" aria-labelledby="hub-bar"><h3 id="hub-bar">' + tt(lang, 'name_free') + '</h3>' +
    '<div class="hub-weather">' + Array.from({ length: FREE_COUNT }, (_, i) =>
      button('play:' + freeCode(i + 1), icon(['drop', 'wind', 'heat'][i]) + tt(lang, 'free' + (i + 1)))).join('') + '</div></section>'
  const choice = (action, symbol, label, hint = '') => button(action, icon(symbol) + '<b>' + label + '</b>' +
    (hint ? '<small>' + hint + '</small>' : '') + icon('down'), 'hub-choice')
  const two = '<section class="hub-duo" aria-labelledby="hub-duo"><h3 id="hub-duo">' + duo(lang, 'duo') + '</h3>' +
    choice('duel', 'bolt', duo(lang, 'crossing'), duo(lang, 'simultaneous')) +
    choice('pass', 'phone', duo(lang, 'passName'), duo(lang, 'turns')) +
    choice('room', 'globe', duo(lang, 'roomName'), duo(lang, 'online')) + '</section>'
  return '<div class="menu-head">' + title('<span>' + tt(lang, 'allModes') + '</span>') + closeBtn(lang) + '</div>' +
    '<div class="menu-col">' + dailySection(lang, day) + bar +
    choice('silent', 'moon', t(lang, 'silentMode'), duo(lang, 'quiet')) + '</div>' +
    '<div class="menu-col">' + two + choice('maker', 'pencil', duo(lang, 'makeTitle')) + streamSection(stream, lang) + '</div>'
}
