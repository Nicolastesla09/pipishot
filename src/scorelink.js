// A public score link: /s?p=<score>&r=<rank>&t=<title>&l=<lang>. Social sites fetch it and read the
// server-rendered Open Graph tags (score and rank in the title, a real PNG preview); people who open it
// go straight to the game. It carries only numbers and a language code: never a name, id or key.
// Every value comes from the sharer's browser, so all of them are unverified: they are bounded, the
// title is never a podium title without the matching rank, and nothing claims the score was checked.
import { TITLES, titleIndex } from './titles.js'
import { normalizeLang, formatNumber, HTML_LANG } from './i18n.js'
import { st, titleName } from './share-i18n.js'

export const SHARE_PATH = '/s'
export const CARD_PATH = '/share-card.png'
// Change this filename when the shared artwork changes so preview caches see a fresh URL.
export const PREVIEW_CARD_PATH = '/share-card-v2.png'
export const SCORE_IMAGE = '/score-card'
export const CARD_SIZE = { width: 1200, height: 630 }
// Same cap as the leaderboard Worker (worker/index.js MAX_SCORE).
export const MAX_SHARE_SCORE = 5_000_000
const MAX_RANK = 1_000_000_000

const whole = (value, max) => {
  const text = String(value ?? '')
  if (!/^\d{1,10}$/.test(text)) return null
  const n = Number(text)
  return n <= max ? n : null
}

// Podium titles only with their exact rank; otherwise the score band decides.
function fairTitle(index, score, rank) {
  const tier = TITLES[index]
  if (!tier || (tier.rank && tier.rank !== rank)) return titleIndex({ score })
  return index
}

// Share from the public site when playing a downloaded file. Never put a local path in a post.
export function scoreLink(info, lang, base) {
  const origin = /^https?:\/\//.test(base || '') ? new URL(base).origin : 'https://pipishot.pages.dev'
  const score = Math.min(MAX_SHARE_SCORE, Math.max(0, Math.floor(Number(info?.score) || 0)))
  const rank = Math.min(MAX_RANK, Math.max(0, Math.floor(Number(info?.rank) || 0)))
  const params = new URLSearchParams({ p: String(score) })
  if (rank > 0) params.set('r', String(rank))
  params.set('t', String(fairTitle(Number(info?.index) | 0, score, rank)))
  params.set('l', normalizeLang(lang))
  return origin + SHARE_PATH + '?' + params
}

// The other way: query parameters to a safe { score, rank, index, lang }, or null without a score.
export function readScoreLink(params) {
  const score = whole(params.get('p'), MAX_SHARE_SCORE)
  const lang = normalizeLang(params.get('l'))
  if (score === null) return { lang, info: null }
  const rank = whole(params.get('r'), MAX_RANK) || 0
  const asked = whole(params.get('t'), TITLES.length - 1)
  const index = asked === null ? titleIndex({ score }) : fairTitle(asked, score, rank)
  return { lang, info: { score, rank, index } }
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

// What the preview says. Same words as the share text the player saw in the game.
export function scoreHeadline(info, lang) {
  if (!info) return 'PipiShot · Aim & Pray'
  const parts = [formatNumber(info.score, lang) + ' PTS']
  if (info.rank > 0) parts.push(st(lang, 'cardRank') + ' #' + formatNumber(info.rank, lang))
  return parts.join(' · ') + ' · PipiShot'
}

export function scoreSummary(info, lang = 'en') {
  if (!info) return st(lang, 'cardDare')
  return st(lang, info.rank > 0 ? 'shareText' : 'shareTextUnranked', {
    score: formatNumber(info.score, lang),
    rank: info.rank > 0 ? formatNumber(info.rank, lang) : '',
    title: titleName(info.index, lang),
  })
}

// The whole page. origin: "https://host" of the request; url: the exact link that was shared.
export function scorePage({ info, lang }, origin, url) {
  const title = scoreHeadline(info, lang)
  const text = scoreSummary(info, lang)
  const game = origin + '/'
  const image = origin + (info ? SCORE_IMAGE + '?p=' + info.score + '&r=' + info.rank : PREVIEW_CARD_PATH)
  const meta = (key, value, attr = 'property') => '<meta ' + attr + '="' + key + '" content="' + esc(value) + '">'
  return '<!doctype html>\n<html lang="' + esc(HTML_LANG[lang] || 'en') + '">\n<head>\n<meta charset="utf-8">\n' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">\n' +
    '<meta name="robots" content="noindex">\n' +
    '<title>' + esc(title) + '</title>\n' +
    [
      meta('description', text, 'name'),
      meta('og:type', 'website'),
      meta('og:site_name', 'PipiShot'),
      meta('og:title', title),
      meta('og:description', text),
      meta('og:url', url),
      meta('og:image', image),
      meta('og:image:secure_url', image),
      meta('og:image:type', 'image/png'),
      meta('og:image:width', String(CARD_SIZE.width)),
      meta('og:image:height', String(CARD_SIZE.height)),
      meta('og:image:alt', title),
      meta('twitter:card', 'summary_large_image', 'name'),
      meta('twitter:title', title, 'name'),
      meta('twitter:description', text, 'name'),
      meta('twitter:image', image, 'name'),
    ].join('\n') +
    '\n<link rel="canonical" href="' + esc(url) + '">\n' +
    '<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#071820;color:#fff;' +
    'font:700 18px system-ui,sans-serif;text-align:center}a{color:#ffd45c}h1{font-size:28px}</style>\n' +
    // People go to the game; link crawlers do not run scripts and keep reading the tags above.
    '<script>location.replace(' + JSON.stringify(game).replace(/</g, '\\u003c') + ')</script>\n' +
    '</head>\n<body>\n<main><h1>' + esc(title) + '</h1><p>' + esc(text) + '</p>' +
    '<p><a href="' + esc(game) + '">' + esc(st(lang, 'cardDare')) + ' ▶ PipiShot</a></p></main>\n</body>\n</html>\n'
}

// Pages Function body (functions/s.js). GET and HEAD only.
export function scoreResponse(request) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, HEAD' } })
  }
  const url = new URL(request.url)
  const parsed = readScoreLink(url.searchParams)
  // The canonical link is rebuilt from the cleaned values, so nothing else in the query is echoed.
  const canonical = parsed.info ? scoreLink(parsed.info, parsed.lang, url.origin + '/') : url.origin + '/'
  const html = scorePage(parsed, url.origin, canonical)
  return new Response(request.method === 'HEAD' ? null : html, {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'public, max-age=3600',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'no-referrer',
    },
  })
}
