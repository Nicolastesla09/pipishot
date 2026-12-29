import { WIDTH, MAX_TARGET_SCALE, clamp } from './physics.js'

export function arenaWidth(width, height) {
  return Math.min(width, height * 16 / 9)
}

export function arcadeProjection(width, height, ground) {
  const portrait = clamp((ground / width - 0.57) / 0.67, 0, 1)
  const span = WIDTH + portrait * 1.86
  const x = Math.min(width / span, ground / 3.88)
  const y = Math.min(x * Math.min(MAX_TARGET_SCALE, 1.02 + portrait * 0.94), ground / 3.84)
  // The display can shrink both axes together without changing the aspect used by collision.
  const fit = Math.min(1, arenaWidth(width, height) / span / x)
  return { x: x * fit, y: y * fit, aspect: y / x }
}
