import { pestScene } from './challenge-scenes.js'
import { formatNumber, t } from './i18n.js'
import { placeKey } from './places.js'
import { parseStageCode } from './stage-codes.js'

// Stage links carry a display-only result. It never becomes part of trials or the career.
const MAX_POINTS = 999_999
const bounded = (n, max) => Number.isSafeInteger(n) && n >= 0 && n <= max

function queryNumber(params, key, max) {
  const [value, duplicate] = params.getAll(key)
  const n = Number(value)
  return duplicate === undefined && String(n) === value && bounded(n, max) ? n : null
}

export function readStageResult(params, code = params.get('play')) {
  if (params.get('play') !== code || !parseStageCode(code)) return null
  return readDisplayResult(params)
}

export function readDisplayResult(params) {
  const hit = queryNumber(params, 'hit', 100)
  if (hit === null) return null
  const points = queryNumber(params, 'pts', MAX_POINTS)
  return points === null ? { hit } : { points, hit }
}

export function writeStageResult(params, result) {
  params.delete('pts')
  params.delete('hit')
  if (result) {
    if (result.points !== undefined) params.set('pts', result.points)
    params.set('hit', result.hit)
  }
  return params
}

export function stageResultQuery(code, result, level) {
  const params = writeStageResult(new URLSearchParams({ play: code }), result)
  // Refresh chat previews that already cached the generic room image.
  // Only the stage code determines what actually renders.
  const scene = level && (level.boss && level.urinal ? placeKey(level) : pestScene(level))
  if (scene) params.set('scene', scene)
  return '?' + params
}

export function stageResultOf(game) {
  if (!game.ended || game.trial || game.silent || game.starter !== undefined) return null
  const hit = game.accuracy
  const points = game.score?.points
  return game.rating && bounded(points, MAX_POINTS) ? { points, hit } : { hit }
}

export const stagePointsText = (points, lang) => t(lang, 'points', { n: formatNumber(points, lang) })
export const stageResultText = ({ points, hit }, lang) =>
  (points === undefined ? '' : stagePointsText(points, lang) + ' · ') + formatNumber(hit, lang) + '%'
