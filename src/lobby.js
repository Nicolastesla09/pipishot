import { duo } from './duo-i18n.js'
import { icon } from './icons.js'
import { t } from './i18n.js'
import { button, closeBtn, title } from './dialogs.js'
import { streamSection } from './streamer.js'

const moon = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M21 15a10 10 0 0 1-12-13A10 10 0 1 0 21 15Z"/><path d="m17 2 1 4 4 1-4 1-1 4-1-4-4-1 4-1Z"/></svg>'

const tile = (action, image, label, description) =>
  '<button type="button" class="gate-' + image + '" data-auth="' + action + '" aria-label="' + label + ' · ' + description +
  '"><img src="' + document.getElementById(image + 'Shot').src + '" alt=""><b>' + label + '</b></button>'

export const groupTile = (lang, ready) => ready
  ? tile('party', 'party', duo(lang, 'party'), duo(lang, 'partyIntro'))
  : tile('room', 'modes', duo(lang, 'online'), duo(lang, 'roomDo'))

export function lobbyControls(lang, stream, ready, continuing, footer) {
  return '<button type="button" class="gate-stream" data-auth="broadcast" aria-haspopup="dialog" aria-label="' +
    duo(lang, 'stream') + ' · ' + t(lang, stream.on ? 'on' : 'off') + '" data-on="' + stream.on + '">' + icon('camera') + '<span>' + duo(lang, 'streamShort') +
    '</span>' + (stream.on ? icon('check') : '') + '</button>' +
    '<div class="gate-sheet"><button type="button" class="gate-play" data-auth="play">' + icon('play') +
    '<span>' + (continuing ? duo(lang, 'continueRun') : t(lang, 'playNow')) + '</span></button>' +
    '<div class="gate-tiles">' + tile('versus', 'versus', '1 VS 1', duo(lang, 'duo')) +
    groupTile(lang, ready) + '</div>' +
    '<div class="gate-links"><button type="button" data-auth="silent">' + moon + '<b>' + t(lang, 'silentMode') +
    '</b></button><button type="button" data-auth="modes">' + icon('grid') + '<b>' + duo(lang, 'moreShort') + '</b></button></div>' +
    '<div class="gate-auth">' + footer + '</div></div>'
}

export function versusCard(lang) {
  const pick = (action, symbol, label, hint) => button(action, icon(symbol) + '<span><b>' +
    duo(lang, label) + '</b><small>' + duo(lang, hint) + '</small></span>')
  return '<div class="met duo-card lobby-pick">' + title('1 VS 1') + closeBtn(lang) +
    pick('duel', 'bolt', 'crossing', 'sideBySide') + pick('pass', 'again', 'passName', 'takeTurns') +
    pick('room', 'globe', 'onlineDuel', 'twoScreens') + '</div>'
}

export const streamerCard = (stream, lang) => '<div class="met duo-card lobby-cam">' +
  title(duo(lang, 'stream')) + closeBtn(lang) + streamSection(stream, lang, true) + '</div>'
