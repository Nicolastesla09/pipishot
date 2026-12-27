// Pictures fetched only when a stage needs them: the rooms of pictureRoom, the men's rooms 3-13, the two layers
// of each arcade fixture, the old places' toilets and the rendered people, as scenes/*.webp beside the page. Only a few stay decoded. Without the file
// (offline, or the page saved on its own) the callers paint a stand-in.
import { levelFixture } from './fixtures.js'
import { hasPicture } from './toilets.js'
import { PEOPLE, personName } from './people.js'
import { personOf, castOf, RELATIVES, IDEAD } from './boss.js'
import { SNAKE } from './office.js'

// A stage needs at most ten (a horror stage: the room, the toilet, her and two other acts), and the next one is
// fetched while he plays: under sixteen in use, with room to spare so neither stage's pictures are ever dropped.
export const KEEP = 16
const held = new Map() // name -> { img, ok, failed }, the least recently used first
const listeners = new Set()

export const lookOf = (level) => level.boss.look ?? level.boss.variant % 3
export const fixtureLayers = (id) => [id + '-back', id + '-front']
// Places drawn from a picture (scenes/room-N.webp): these, and every arcade place from 43 up.
export const PHOTO_ROOMS = [5, 6, 8, 12, 14, 16, 19, 37, 40]
export const pictureRoom = (room) => room >= 43 || PHOTO_ROOMS.includes(room)
// The pictures a stage is painted from; none when everything it needs is built in.
export function sceneNames(level) {
  if (level.boss && level.urinal) {
    const person = personOf(level.boss)
    const men = level.boss.group ? castOf(level.boss)
      : level.boss.kind === 'visit' && person === IDEAD ? [person, ...RELATIVES] : [person]
    return [...(lookOf(level) >= 3 ? ['wc-' + lookOf(level)] : []), ...men.map(personName).filter(Boolean)]
  }
  const fixture = levelFixture(level)
  const toilet = fixture ? null : level.toilet || level.toiletId
  const office = [...(level.gossip?.who || []), ...(level.snake ? [SNAKE] : [])].map(personName).filter(Boolean)
  if (level.snake) office.push('snake-peek')
  const dancers = level.club ? [...new Set((level.club.dancers || []).map((id) => 'dancer-' + id))] : []
  // Slow pests bring the close-up roach (src/pests.js).
  return [...(pictureRoom(level.room) ? ['room-' + level.room] : []), ...(fixture ? fixtureLayers(fixture.id) : []), ...(hasPicture(toilet) ? ['toilet-' + toilet] : []), ...(level.pest?.slow ? ['roach-close'] : []), ...office, ...dancers]
}
export const onPicture = (listener) => listeners.add(listener)

function hold(name) {
  let entry = held.get(name)
  if (entry) held.delete(name)
  else {
    entry = { img: new Image(), ok: false, failed: false }
    entry.img.onload = () => {
      entry.ok = true
      for (const listener of listeners) listener(name)
    }
    entry.img.onerror = () => (entry.failed = true)
    entry.img.src = 'scenes/' + name + '.webp'
  }
  held.set(name, entry)
  if (held.size > KEEP) held.delete(held.keys().next().value)
  return entry
}
// The image if it is ready to draw, else null (and it starts loading).
export function picture(name) {
  if (typeof Image === 'undefined') return null
  const entry = hold(name)
  return entry.ok ? entry.img : null
}
// The image only if it has already arrived: nothing is fetched for it.
export const loaded = (name) => (held.get(name)?.ok ? held.get(name).img : null)
// A man's sheet with its atlas, ready to draw, or null. With `fetch` false only one already here is used.
export function personSheet(person, fetch = true) {
  const atlas = PEOPLE.get(person)
  const img = atlas && (fetch ? picture : loaded)(personName(person))
  return img ? { atlas, img } : null
}
// Fetch ahead of the stage that needs it; a picture that failed before gets another try.
export function preload(name) {
  if (!name || typeof Image === 'undefined') return
  if (held.get(name)?.failed) held.delete(name)
  hold(name)
}
