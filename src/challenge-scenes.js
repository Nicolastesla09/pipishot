import { LOOK_COUNT, placeKey } from './places.js'
import { ROOM_COUNT } from './levels.js'

// The renderer deals men's rooms by look, independently of the translated office name.
export const stageImage = (level) => {
  const key = level.silent ? 'silent' : level.boss && level.urinal ? placeKey(level) : level.room
  return '/challenge-scenes/' + key + '.jpg'
}

export const sceneKeys = [
  ...Array.from({ length: ROOM_COUNT }, (_, n) => String(n)),
  ...Array.from({ length: LOOK_COUNT }, (_, n) => 'w' + n),
  'silent',
]
