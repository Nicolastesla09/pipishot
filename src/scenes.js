// Pictures fetched only when a stage needs them: rooms 43-54, the men's rooms 3-13 and the two layers
// of each arcade fixture, as scenes/*.webp beside the page. Only a few stay decoded. Without the file
// (offline, or the page saved on its own) the callers paint a stand-in.
import { levelFixture } from './fixtures.js'

// A stage needs at most three (its room and two fixture layers), and the next one is fetched while he
// plays: six in use, with room to spare so that neither stage's pictures are ever dropped.
export const KEEP = 8
const held = new Map() // name -> { img, ok, failed }, the least recently used first
const listeners = new Set()

export const lookOf = (level) => level.boss.look ?? level.boss.variant % 3
export const fixtureLayers = (id) => [id + '-back', id + '-front']
// The pictures a stage is painted from; none when everything it needs is built in.
export function sceneNames(level) {
  if (level.boss && level.urinal) return lookOf(level) >= 3 ? ['wc-' + lookOf(level)] : []
  const fixture = levelFixture(level)
  return [...(level.room >= 43 ? ['room-' + level.room] : []), ...(fixture ? fixtureLayers(fixture.id) : [])]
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
// Fetch ahead of the stage that needs it; a picture that failed before gets another try.
export function preload(name) {
  if (!name || typeof Image === 'undefined') return
  if (held.get(name)?.failed) held.delete(name)
  hold(name)
}
