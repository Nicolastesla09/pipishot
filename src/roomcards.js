// Cards of a private room. `room`: a Room (src/online.js); they only read it.
import { button, clipRow, closeBtn, nightTable, resultCard, title } from './dialogs.js'
import { icon } from './icons.js'
import { rt } from './replay-i18n.js'
import { tt } from './trial-i18n.js'
import { duo } from './duo-i18n.js'
import { challenges } from './duocards.js'
import { trialName } from './modes.js'

const lead = (action, ic, text) => button(action, icon(ic) + '<span class="lbl">' + text + '</span>', 'big')
const small = (action, text) => button(action, text, 'gate-ghost')
const card = (lang, body) => '<div class="met duo-card room-card">' + title('<span>' + duo(lang, 'roomName') + '</span>') + closeBtn(lang) + body + '</div>'
const status = (text, kind = '') => '<p class="room-status ' + kind + '" role="status">' + text + '</p>'

// Outside a room: open one, or type a code. `error`: why the last try came to nothing.
function door(lang, { error, code = '' }) {
  return card(lang, '<p>' + duo(lang, 'roomDo') + '</p>' + (error ? '<p class="room-error" role="alert">' + duo(lang, 'err_' + error) + '</p>' : '') +
    lead('room-open', 'link', duo(lang, 'roomOpen')) +
    '<form id="roomForm" class="room-form"><label for="roomCode">' + duo(lang, 'roomCode') + '</label><div><input id="roomCode" maxlength="7" autocomplete="off" autocapitalize="none" spellcheck="false" value="' +
    code.replace(/[^a-z0-9]/g, '') + '"><button type="submit" class="stepped">' + duo(lang, 'roomJoin') + '</button></div></form>' +
    '<p class="rules">' + duo(lang, 'roomHow') + '</p>' + small('modes', tt(lang, 'allModes')))
}
const them = (s, lang) => (s.left ? status(duo(lang, 'roomLeft'), 'bad') : !s.them ? status(duo(lang, 'roomWait'))
  : s.them.away ? status(duo(lang, 'roomAway'), 'bad') : status(duo(lang, s.them.ready > s.round ? 'roomTheirReady' : 'roomHere'), 'good'))
const tally = (room, lang) => (room.results.length
  ? '<p class="duo-tally">' + rt(lang, 'yours') + ' <b>' + room.wins.join(' : ') + '</b> ' + rt(lang, 'theirs') + '</p>' : '')
const offline = (room, lang) => (room.offline ? status(duo(lang, 'err_offline'), 'bad') : '')
// Only whoever opened the room gets the list.
const picker = (s, lang, day) => (s.you === 'a'
  ? '<details class="room-pick"><summary>' + duo(lang, 'pickOther') + '</summary>' + challenges(lang, day, 'room-pick') + '</details>'
  : '<p class="rules">' + duo(lang, 'roomHost') + '</p>')
const randomLobbyBtn = (s, lang) => (s.you === 'a' && !s.left
  ? button('room-random', icon('shuffle') + '<span>' + duo(lang, 'randomStage') + '</span>', 'gate-ghost room-rand') : '')
const readyButton = (s, lang, text) => (s.left ? '' : s.me.ready > s.round ? status(duo(lang, 'roomReadied')) : s.them ? lead('room-ready', 'check', text) : '')
function nextControls(s, lang) {
  if (s.left || !s.them) return ''
  const changed = s.next !== s.mode
  if (s.you !== 'a') return readyButton(s, lang, duo(lang, changed ? 'playNext' : 'replayStage'))
  if (s.me.ready > s.round) {
    return status(duo(lang, 'roomReadied')) + '<div class="room-switch">' +
      button('room-random', icon('shuffle') + '<span>' + duo(lang, 'randomStage') + '</span>', 'gate-ghost') +
      (changed ? button('room-same', icon('again') + '<span>' + duo(lang, 'replayStage') + '</span>', 'gate-ghost') : '') + '</div>'
  }
  if (!changed) {
    return '<div class="room-choices">' +
      lead('room-ready', 'again', duo(lang, 'replayStage')) +
      button('room-random', icon('shuffle') + '<span class="lbl">' + duo(lang, 'randomStage') + '</span>', 'big room-random-btn') + '</div>'
  }
  return lead('room-ready', 'check', duo(lang, 'playNext')) + '<div class="room-switch">' +
    button('room-random', icon('shuffle') + '<span>' + duo(lang, 'randomStage') + '</span>', 'gate-ghost') +
    button('room-same', icon('again') + '<span>' + duo(lang, 'replayStage') + '</span>', 'gate-ghost') + '</div>'
}

// `seconds` to the start, while a round is about to begin; `sent`: his own turn is over.
export function roomCard(room, lang, { busy, error, code, canShare, seconds, sent, day }) {
  if (busy) return card(lang, status(duo(lang, 'connecting')))
  const s = room?.state
  if (!s) return door(lang, { error, code })
  if (seconds !== undefined)
    return card(lang, '<p class="trial-name">' + trialName(s.mode, lang) + '</p><p class="room-count" role="timer" aria-label="' + duo(lang, 'roomGo', { n: seconds }) + '">' + seconds + '</p>')
  if (sent)
    return card(lang, status(duo(lang, room.offline && !s.me.done ? 'roomUnsent' : 'roomSent'), room.offline ? 'bad' : 'good') +
      (s.left ? status(duo(lang, 'roomLeft'), 'bad') : s.them?.away ? status(duo(lang, 'roomAway'), 'bad') : '') +
      '<p>' + duo(lang, 'roomStill', { n: Math.max(0, Math.ceil((s.deadline - room.now) / 1000)) }) + '</p>' + small('room-leave', duo(lang, 'roomLeave')))
  return card(lang, (s.left ? '' : '<p class="room-code" aria-label="' + duo(lang, 'roomCode') + '">' + s.room + '</p>' +
    (s.them ? '' : lead('room-copy', 'link', duo(lang, 'roomLinkCopy')) + (canShare ? small('room-share', rt(lang, 'shareLink')) : ''))) +
    '<p class="share-toast" role="status"></p>' + tally(room, lang) + them(s, lang) + offline(room, lang) +
    '<p class="trial-name">' + duo(lang, 'roomNext', { name: trialName(s.next, lang) }) + '</p>' +
    readyButton(s, lang, duo(lang, 'roomReady')) + randomLobbyBtn(s, lang) + (s.left ? lead('room-open', 'link', duo(lang, 'roomOpen')) : picker(s, lang, day)) +
    small('room-leave', duo(lang, 'roomLeave')))
}

export function roomResult(room, game, lang, { day }) {
  const s = room.state,
    r = room.results.at(-1)
  const key = r.void ? 'roomVoid' : r.by > 0 ? 'roomWon' : r.by < 0 ? 'roomLost' : 'duelDraw'
  const nights = [[r.mine, rt(lang, 'yours')], [r.theirs, rt(lang, 'theirs')]].filter(([night]) => night)
  const why = r.void ? '' : !r.mine ? duo(lang, 'roomNoMine') : !r.theirs ? duo(lang, 'roomNoTheirs') : r.by ? '' : duo(lang, 'tieWhy')
  return resultCard('silent-card trial-card ' + (r.by < 0 || r.void ? 'lost' : 'won'),
    title('<span>' + duo(lang, key) + '</span>') +
    '<p class="trial-name">' + trialName(r.mode || s.mode, lang) + '</p>' + (why ? '<p class="need">' + why + '</p>' : '') + tally(room, lang),
    (nights.length ? nightTable(nights.map(([night]) => night), nights.map(([, name]) => name), lang) : '') +
    (s.next !== s.mode ? '<p class="room-next-stage">' + duo(lang, 'roomNext', { name: trialName(s.next, lang) }) + '</p>' : '') + (s.left ? '' : picker(s, lang, day)),
    them(s, lang) + offline(room, lang) + nextControls(s, lang) + (game.ended ? clipRow(game, lang) : '') +
    '<div class="secondary">' + button('room-leave', icon('flag') + '<span>' + duo(lang, 'roomLeave') + '</span>') +
    button('modes', icon('menu') + '<span>' + tt(lang, 'allModes') + '</span>') + '</div><p class="share-toast" role="status"></p>')
}
