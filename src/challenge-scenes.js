import { CLUB_PEST_ROOMS } from './pests.js'
import { LOOK_COUNT, placeKey } from './places.js'
import { ROOM_COUNT } from './levels.js'

// The renderer deals men's rooms by look, independently of the translated office name.
// A room can host an ordinary round or a pest scare. Never trust a scene key from a URL.
export const pestScene = level => level.pest && Object.hasOwn(CLUB_PEST_ROOMS, level.room) ? 'p' + level.room : null
export const stageImage = (level) => {
  const key = level.silent ? 'silent' : level.boss && level.urinal ? placeKey(level) : pestScene(level) ?? level.room
  return '/challenge-scenes/' + key + '.jpg'
}

export const sceneKeys = [
  ...Array.from({ length: ROOM_COUNT }, (_, n) => String(n)),
  ...Array.from({ length: LOOK_COUNT }, (_, n) => 'w' + n),
  ...Object.keys(CLUB_PEST_ROOMS).map(room => 'p' + room),
  'silent',
]
