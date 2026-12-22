// Social sharing: official web share-intent URLs, clipboard, native share and a score card image.
// Nothing here runs until the player taps a share control.
import { st, titleName } from './share-i18n.js'
import { formatNumber } from './i18n.js'

export function gameLink(loc = globalThis.location) {
  return loc.origin && loc.origin !== 'null' ? loc.origin + '/' : loc.href.split(/[?#]/)[0]
}

// info: { score, rank, index } (rank 0 when unranked, index into the title ladder)
export function shareText({ score, rank, index }, lang = 'en') {
  return st(lang, rank > 0 ? 'shareText' : 'shareTextUnranked', {
    score: formatNumber(score, lang),
    rank: rank > 0 ? formatNumber(rank, lang) : '',
    title: titleName(index, lang),
  })
}

const query = (base, params) => base + '?' + new URLSearchParams(params)

export function shareTargets(text, url) {
  return [
    { id: 'x', label: 'X', href: query('https://x.com/intent/post', { text, url }) },
    // Facebook only reliably takes the link; the quote is shown where it is still supported.
    { id: 'facebook', label: 'Facebook', href: query('https://www.facebook.com/sharer/sharer.php', { u: url, quote: text }) },
    { id: 'threads', label: 'Threads', href: query('https://www.threads.net/intent/post', { text: text + ' ' + url }) },
    { id: 'reddit', label: 'Reddit', href: query('https://www.reddit.com/submit', { url, title: text }) },
    { id: 'telegram', label: 'Telegram', href: query('https://t.me/share/url', { url, text }) },
  ]
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // Insecure origins and some in-app browsers have no clipboard API. The field must sit inside
    // the modal dialog: everything outside it is inert.
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.cssText = 'position:fixed;opacity:0'
    ;(document.querySelector('dialog[open]') || document.body).append(area)
    area.select()
    let ok = false
    try {
      ok = document.execCommand('copy')
    } catch {}
    area.remove()
    return ok
  }
}

const SIZE = 1080
const FONT = '"Be Vietnam Pro", sans-serif'

function drawCard(c, info, lang, link) {
  const bg = c.createLinearGradient(0, 0, 0, SIZE)
  bg.addColorStop(0, '#1d5663')
  bg.addColorStop(1, '#071820')
  c.fillStyle = bg
  c.fillRect(0, 0, SIZE, SIZE)
  c.strokeStyle = '#4b97a0'
  c.lineWidth = 24
  c.strokeRect(36, 36, SIZE - 72, SIZE - 72)
  c.textAlign = 'center'
  const line = (text, y, px, color, weight = 900) => {
    c.fillStyle = color
    c.font = weight + ' ' + px + 'px ' + FONT
    c.fillText(text, SIZE / 2, y, SIZE - 160)
  }
  line('PEW SHOT', 190, 80, '#ffffff')
  line(formatNumber(info.score, lang), 450, 210, '#ffd45c')
  line('PTS', 525, 48, '#cfe9ea')
  line(titleName(info.index, lang), 700, 76, '#ffffff')
  if (info.rank > 0) line(st(lang, 'cardRank') + ' #' + formatNumber(info.rank, lang), 795, 52, '#8fd8e0', 700)
  line(st(lang, 'cardDare'), 910, 46, '#ffdc6b', 700)
  line(link.replace(/^https?:\/\//, '').replace(/\/$/, ''), 975, 36, '#9aa6b2', 500)
}

// Encodes off the critical path: convertToBlob/toBlob are asynchronous (never toDataURL).
export async function cardFile(info, lang, link) {
  const canvas = typeof OffscreenCanvas === 'function'
    ? new OffscreenCanvas(SIZE, SIZE)
    : Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE })
  drawCard(canvas.getContext('2d'), info, lang, link)
  const blob = canvas.convertToBlob
    ? await canvas.convertToBlob({ type: 'image/png' })
    : await new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encode'))), 'image/png'))
  return new File([blob], 'pew-shot-score.png', { type: 'image/png' })
}

export function downloadFile(file) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10000)
}
