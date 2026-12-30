// Streamer Mode: fewer controls on screen, a corner kept free for a webcam, and nothing that says who is
// playing. The choice stays in this browser. The layout itself is in stream.css.
import { button, toggle } from './dialogs.js'
import { icon } from './icons.js'
import { t } from './i18n.js'
import { duo } from './duo-i18n.js'

export const STREAM_KEY = 'pipishot-stream-1'
export const CAMS = ['left', 'right', 'none']
export function loadStream(storage) {
  let raw = null
  try {
    raw = JSON.parse((storage || localStorage).getItem(STREAM_KEY))
  } catch {}
  return { on: raw?.on === true, cam: CAMS.includes(raw?.cam) ? raw.cam : 'left' }
}
export function saveStream(stream, storage) {
  try {
    ;(storage || localStorage).setItem(STREAM_KEY, JSON.stringify(stream))
  } catch {}
}

// His name as the stream may see it. No name stays no name.
export const shownName = (name, stream, lang) => (stream.on && name ? duo(lang, 'anon') : name)
// The world board with his own row covered up. The rest of it is public.
export const shownBoard = (board, stream, lang) => (stream.on && Array.isArray(board?.top)
  ? { ...board, top: board.top.map((row) => (row.me ? { ...row, name: duo(lang, 'anon') } : row)) } : board)

export const streamSection = (stream, lang, standalone = false) => '<section class="hub-day hub-stream" aria-labelledby="hub-stream"><div><h3 id="hub-stream">' +
  (standalone ? '' : icon('camera')) + duo(lang, 'stream') + '</h3>' +
  toggle('stream', standalone ? t(lang, stream.on ? 'on' : 'off') : duo(lang, 'stream'), stream.on, stream.on ? 'check' : 'camera') + '</div>' +
  (standalone || stream.on ? '<p>' + duo(lang, standalone ? 'streamWhat' : 'streamPrivacy') + '</p>' : '') +
  (stream.on
    ? '<div class="cam-pick" role="group" aria-label="' + duo(lang, 'cam') + '"><span>' + duo(lang, 'cam') + '</span>' + CAMS.map((cam) =>
      button('stream-cam:' + cam, duo(lang, 'cam_' + cam)).replace('<button', '<button aria-pressed="' + (cam === stream.cam) + '"')).join('') + '</div>' : '') +
  (standalone || stream.on ? '<p class="hub-note">' + duo(lang, 'streamKey', { key: '<kbd>V</kbd>' }) + '</p>' : '') + '</section>'
