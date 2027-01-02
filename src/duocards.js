// Cards for playing against somebody else. They only show what they are given.
import { button, clipRow, closeBtn, nightTable, resultCard, title } from './dialogs.js'
import { icon } from './icons.js'
import { tt } from './trial-i18n.js'
import { duo } from './duo-i18n.js'
import { bothDone, nightsOf, verdictOf, whoPlays } from './pass.js'
import { dayCode, SPECIALS } from './trial.js'
import { trialName } from './modes.js'

export const player = (lang, i) => duo(lang, 'p' + (i + 1))
const lead = (action, ic, text) => button(action, icon(ic) + '<span class="lbl">' + text + '</span>', 'big')
const ghostToggle = (lang, on, text) =>
  '<button class="stepped gate-ghost" data-action="dare-ghost" aria-pressed="' + on + '">' + icon(on ? 'check' : 'close') + '<span>' + text + '</span></button>'

// Every challenge two people can be given alike. `verb` goes in front of the code in the action.
export const challenges = (lang, day, verb) => '<div class="hub-list pick-list">' + [dayCode(day), ...SPECIALS.map((name) => 't-' + name)].map((code) =>
  button(verb + ':' + code, '<b>' + trialName(code, lang) + '</b>')).join('') + '</div>'

export const passPick = (lang, day) => '<div class="met duo-card">' + title('<span>' + duo(lang, 'passName') + '</span>') + closeBtn(lang) +
  '<p>' + duo(lang, 'passDo') + '</p><p class="rules">' + duo(lang, 'passNote') + '</p><h4 class="hub-head">' + duo(lang, 'pick') + '</h4>' +
  challenges(lang, day, 'pass') + button('modes', tt(lang, 'allModes'), 'gate-ghost') + '</div>'

const tally = (p, lang) => (p.wins[0] + p.wins[1] + p.ties > 0
  ? '<p class="duo-tally">' + player(lang, 0) + ' <b>' + p.wins[0] + ' : ' + p.wins[1] + '</b> ' + player(lang, 1) + '</p>' : '')

// Before a turn: whose it is, and what there is to beat. `rule`: what the challenge asks.
export function handCard(p, lang, { rule, ghost }) {
  const who = whoPlays(p),
    done = p.turns[0]
  return '<div class="met duo-card">' + title('<span>' + duo(lang, done ? 'handTo' : 'firstUp', { name: player(lang, who) }) + '</span>') +
    '<p class="trial-name">' + trialName(p.code, lang) + '</p><p>' + rule + '</p>' + tally(p, lang) +
    (done
      ? '<p class="duo-beat">' + duo(lang, 'toBeat', { name: player(lang, 1 - who) }) + '</p>' + nightTable([done.night], [player(lang, 1 - who)], lang)
      : '<p class="rules">' + duo(lang, 'passNote') + '</p>') +
    lead('pass-go', 'play', duo(lang, 'turnGo', { name: player(lang, who) })) +
    (done ? ghostToggle(lang, ghost, duo(lang, 'ghostOf', { name: player(lang, 1 - who) })) : '') +
    button('modes', tt(lang, 'allModes'), 'gate-ghost') + '</div>'
}

export function passResult(p, game, lang) {
  if (!bothDone(p)) return ''
  const w = verdictOf(p)
  return resultCard('silent-card trial-card won',
    title('<span>' + (w < 0 ? duo(lang, 'duelDraw') : duo(lang, 'duelWon', { name: player(lang, w) })) + '</span>') +
    '<p class="trial-name">' + trialName(p.code, lang) + '</p>' + (w < 0 ? '<p class="need">' + duo(lang, 'tieWhy') + '</p>' : '') + tally(p, lang),
    nightTable(nightsOf(p), [player(lang, 0), player(lang, 1)], lang),
    '<div class="room-choices">' +
      lead('pass-swap', 'again', duo(lang, 'replayStage')) +
      button('pass-random', icon('shuffle') + '<span class="lbl">' + duo(lang, 'randomStage') + '</span>', 'big room-random-btn') + '</div>' +
    '<p class="rules">' + duo(lang, 'swapNote', { name: player(lang, 1 - p.first) }) + '</p>' + clipRow(game, lang) +
    '<div class="secondary">' + button('pass', icon('target') + '<span>' + duo(lang, 'pickOther') + '</span>') +
    button('modes', icon('menu') + '<span>' + tt(lang, 'allModes') + '</span>') + '</div><p class="share-toast" role="status"></p>')
}
