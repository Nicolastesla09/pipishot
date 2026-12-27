// Server-side Open Graph metadata for shared challenge links (?play=, ?c=, ?mode=silent / 3am).
// Returns null for plain `/` so normal visits pass through untouched.
import { PREVIEW_CARD_PATH } from './scorelink.js'
import { validId } from './dare.js'
import { parseStageCode, trialOf } from './trial.js'
import { trialName } from './modes.js'
import { readStageResult, stageImage, stageResultQuery, stageResultText } from './stage-result.js'

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

export function playMeta(params, origin) {
  const safeOrigin = /^https?:\/\//.test(origin || '') ? new URL(origin).origin : 'https://pipishot.pages.dev'
  const image = safeOrigin + PREVIEW_CARD_PATH
  const play = params.get('play')
  const challenge = params.get('c')
  const mode = params.get('mode')

  const spec = play && trialOf(play)
  if (spec) {
    let title = trialName(play, 'en')
    const stage = parseStageCode(play)
    if (stage && title.length > 32) {
      const parts = title.split(/\s*[\u00b7\u2022]\s*/)
      if (parts.length > 2) title = parts.slice(0, 2).join(' \u00b7 ')
    }
    if (stage) {
      const result = readStageResult(params, play)
      const performance = result ? stageResultText(result, 'en') : ''
      return {
        title: performance ? title + ' · ' + performance : title,
        description: performance ? performance + ' in the bowl. Same stage, same aim. Your turn.' : 'Same stage, same aim. Your turn.',
        url: safeOrigin + '/' + stageResultQuery(play, result),
        image: safeOrigin + stageImage(spec.level.room),
        imageType: 'image/jpeg',
      }
    }
    const url = safeOrigin + '/?play=' + encodeURIComponent(play)
    return {
      title,
      description: 'Same stage, same aim. Your turn.',
      url,
      image,
    }
  }
  if (challenge && validId(challenge)) {
    return {
      title: 'PipiShot Challenge',
      description: 'Beat this run — same room, same water.',
      url: safeOrigin + '/?c=' + encodeURIComponent(challenge),
      image,
    }
  }
  if (mode === 'silent' || mode === '3am') {
    return {
      title: '3 AM Mode',
      description: 'Hit the bowl without waking the house.',
      url: safeOrigin + '/?mode=' + encodeURIComponent(mode),
      image,
    }
  }
  return null
}

function replaceMeta(html, attr, key, value) {
  const re = new RegExp(`(<meta\\s+${attr}="${key}"\\s+content=")[^"]*(")`)
  return html.replace(re, (_match, open, close) => open + esc(value) + close)
}

export function rewriteMeta(html, meta) {
  let out = html.replace(/<title>[^<]*<\/title>/, () => `<title>${esc(meta.title)} · PipiShot</title>`)
  out = replaceMeta(out, 'name', 'description', meta.description)
  out = replaceMeta(out, 'property', 'og:title', meta.title)
  out = replaceMeta(out, 'property', 'og:description', meta.description)
  out = replaceMeta(out, 'property', 'og:url', meta.url)
  out = replaceMeta(out, 'property', 'og:image', meta.image)
  out = replaceMeta(out, 'property', 'og:image:secure_url', meta.image)
  if (meta.imageType) out = replaceMeta(out, 'property', 'og:image:type', meta.imageType)
  out = replaceMeta(out, 'name', 'twitter:title', meta.title)
  out = replaceMeta(out, 'name', 'twitter:description', meta.description)
  out = replaceMeta(out, 'name', 'twitter:image', meta.image)
  return out
}
