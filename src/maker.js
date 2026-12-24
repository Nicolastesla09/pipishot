// The challenge maker's card and the draft it keeps in this browser. The stage behind the card is the
// real one, standing still, so what is chosen is what will be played.
import { button, closeBtn, title } from './dialogs.js'
import { icon } from './icons.js'
import { roomName, weatherMeta } from './i18n.js'
import { tt } from './trial-i18n.js'
import { duo } from './duo-i18n.js'
import { CLIMATES, decode, DEFAULT, DISTANCES, encode, GOALS, OBSTACLES, roomsFor, SIZES, TIMES, TWISTS } from './custom.js'

export const MAKER_KEY = 'pipishot-maker-1'
export function loadDraft(storage) {
  try {
    const code = (storage || localStorage).getItem(MAKER_KEY)
    if (decode(code)) return code
  } catch {}
  return encode(DEFAULT)
}
export function saveDraft(code, storage) {
  try {
    ;(storage || localStorage).setItem(MAKER_KEY, code)
  } catch {}
}

const arrow = (wind) => (wind > 0 ? ' \u2192' : wind < 0 ? ' \u2190' : '')
const words = {
  room: (c, lang) => roomsFor(c.weather).map((room) => [room, roomName(room, lang)]),
  weather: (c, lang) => CLIMATES.map(([weather, wind], i) => [i, weatherMeta(weather, lang).label + (weather === 'wind' ? arrow(wind) : '')]),
  obstacle: (c, lang) => OBSTACLES.map((name, i) => [i, duo(lang, 'ob_' + name)]),
  size: (c, lang) => SIZES.map((name, i) => [i, duo(lang, 'size_' + name)]),
  twist: (c, lang) => TWISTS.map((name, i) => [i, duo(lang, 'tw_' + name)]),
  distance: (c, lang) => DISTANCES.map(([name], i) => [i, duo(lang, 'far_' + name)]),
  goal: () => GOALS.map((n, i) => [i, n + '%']),
  time: (c, lang) => TIMES.map((n, i) => [i, tt(lang, 'secs', { n })]),
}
const field = (key, c, lang) => '<label><span>' + duo(lang, 'f_' + key) + '</span><select data-field="' + key + '"' + (key === 'size' && !c.obstacle ? ' disabled' : '') + '>' +
  words[key](c, lang).map(([value, text]) => '<option value="' + value + '"' + (value === c[key] ? ' selected' : '') + '>' + text + '</option>').join('') + '</select></label>'

export function makerCard(code, lang) {
  const c = decode(code)
  return '<div class="met maker">' + title('<span>' + duo(lang, 'makeTitle') + '</span>') + closeBtn(lang) +
    '<div class="maker-fields">' + Object.keys(words).map((key) => field(key, c, lang)).join('') + '</div>' +
    '<div class="maker-go">' + button('maker-go', icon('play') + '<span class="lbl">' + duo(lang, 'makeTest') + '</span>', 'big') +
    button('maker-mix', icon('again') + '<span>' + duo(lang, 'makeMix') + '</span>') + '</div>' +
    '<p class="rules">' + duo(lang, 'makeProve') + '</p></div>'
}
export const makerSection = (lang) => '<section class="hub-day hub-make" aria-labelledby="hub-make"><div><h3 id="hub-make">' + duo(lang, 'makeTitle') + '</h3></div>' +
  '<p>' + duo(lang, 'makeWhat') + '</p>' + button('maker', icon('pencil') + '<span class="lbl">' + duo(lang, 'makeOpen') + '</span>', 'big') + '</section>'
