import { validPid } from './world.js'
// Server-side Open Graph metadata for shared challenge links (?play=, ?c=, ?mode=silent / 3am).
// Returns null for plain `/` so normal visits pass through untouched.
import { PREVIEW_CARD_PATH } from './scorelink.js'
import { validId } from './dare.js'
import { parseStageCode, trialOf } from './trial.js'
import { trialName } from './modes.js'
import { stageImage } from './challenge-scenes.js'
import { readStageResult, readDisplayResult, stageResultQuery, stageResultText, writeStageResult } from './stage-result.js'

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

// The card title already carries the stage and score. Give the preview its own punchline.
function stageDescription(result) {
  if (!result) return 'Think you can aim under pressure? The floor is counting on you.'
  const { hit } = result
  if (hit === 100) return 'A perfect round. Can you keep the floor just as dry?'
  if (hit === 0) return 'The bar is on the floor. Please step over it.'
  if (hit < 50) return `Beat ${hit}% and give the mop a break.`
  if (hit < 80) return `Can you top ${hit}%? The floor would appreciate it.`
  return 'The throne is up for grabs. Can you beat ' + hit + '%?'
}

export function playMeta(params, origin) {
  const safeOrigin = /^https?:\/\//.test(origin || '') ? new URL(origin).origin : 'https://pipishot.pages.dev'
  const image = safeOrigin + PREVIEW_CARD_PATH
  const play = params.get('play')
  const challenge = params.get('c')
  const mode = params.get('mode')

  const ghost = validId(challenge) ? '&c=' + challenge : ''
  const spec = play && trialOf(play)
  if (spec) {
    let title = trialName(play, 'en')
    const stage = parseStageCode(play)
    if (stage && title.length > 32) {
      const parts = title.split(/\s*[\u00b7\u2022]\s*/)
      if (parts.length > 2) title = parts.slice(0, 2).join(' \u00b7 ')
    }
    const party = params.get('party')
    if (stage && validPid(party)) return {
      title: 'PipiShot Party · ' + title,
      description: 'One stage. Three tries. Beat us!',
      url: safeOrigin + '/?party=' + party + '&play=' + play,
      image: safeOrigin + stageImage(spec.level),
      imageType: 'image/jpeg',
    }
    if (stage) {
      const result = readStageResult(params, play)
      // Resolve only an opaque, stage-bound photo id. No user-supplied image URLs.
      const frame = stage.kit && params.get('frame')
      const id = validId(frame) ? frame : null
      const performance = result ? stageResultText(result, 'en') : ''
      return {
        title: performance ? title + ' · ' + performance : title,
        description: stageDescription(result),
        url: safeOrigin + '/' + stageResultQuery(play, result, params.has('scene') ? spec.level : null) +
          (id ? '&frame=' + id : frame === 'none' ? '&frame=none' : '') + ghost,
        image: id ? safeOrigin + '/api/stage-frame?play=' + play + '&id=' + id :
          frame === 'none' ? image : safeOrigin + stageImage(spec.level),
        imageType: frame === 'none' ? 'image/png' : 'image/jpeg',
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
  if (mode === 'silent' || mode === '3am') {
    const result = readDisplayResult(params)
    return {
      title: result ? '3 AM · ' + stageResultText(result, 'en') : '3 AM Mode',
      description: 'Hit the bowl without waking the house.',
      url: safeOrigin + '/?' + writeStageResult(new URLSearchParams({ mode }), result) + ghost,
      image: safeOrigin + stageImage({ silent: true }),
      imageType: 'image/jpeg',
    }
  }
  if (ghost) {
    return {
      title: 'PipiShot Challenge',
      description: 'Beat this run — same room, same water.',
      url: safeOrigin + '/?c=' + encodeURIComponent(challenge),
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
