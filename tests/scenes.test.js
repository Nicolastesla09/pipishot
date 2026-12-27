import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { KEEP, PHOTO_ROOMS, sceneNames, fixtureLayers, preload, picture, onPicture } from '../src/scenes.js'
import { FIXTURES } from '../src/fixtures.js'

test('a stage names its place and both layers of its fixture', () => {
  assert.deepEqual(sceneNames({ room: 4 }), [])
  assert.deepEqual(sceneNames({ room: 5 }), ['room-5'])
  assert.deepEqual(sceneNames({ room: 12 }), ['room-12'])
  assert.deepEqual(sceneNames({ room: 45 }), ['room-45'])
  assert.deepEqual(sceneNames({ room: 4, fixture: 'trough' }), ['trough-back', 'trough-front'])
  assert.deepEqual(sceneNames({ room: 45, fixture: 'ice' }), ['room-45', 'ice-back', 'ice-front'])
  // Life-size stages keep their own targets; a men's room is one picture.
  assert.deepEqual(sceneNames({ room: 45, fixture: 'ice', reality: true }), ['room-45'])
  assert.deepEqual(sceneNames({ room: 45, urinal: 'x', boss: { look: 7, who: 3 } }), ['wc-7', 'man-3'])
  assert.deepEqual(sceneNames({ room: 45, urinal: 'x', boss: { look: 1, variant: 0 } }), ['man-0'])
  assert.deepEqual(sceneNames({ room: 79, fixture: 'hoodurinal', club: { bpm: 124, dancers: [0, 1, 2] } }), ['room-79', 'hoodurinal-back', 'hoodurinal-front', 'dancer-0', 'dancer-1', 'dancer-2'])
})

test('every name has its picture', () => {
  for (const room of [...PHOTO_ROOMS, 79, 80, 81]) assert.ok(existsSync(new URL('../art/scenes/room-' + room + '.webp', import.meta.url)), 'room-' + room)
  for (const d of [0, 1, 2]) assert.ok(existsSync(new URL('../art/scenes/dancer-' + d + '.webp', import.meta.url)), 'dancer-' + d)
  for (const f of FIXTURES)
    for (const name of fixtureLayers(f.id))
      assert.ok(existsSync(new URL('../art/fixtures/' + name + '.webp', import.meta.url)), name)
})

test('the cache holds this stage and the next without fetching anything twice', () => {
  assert.ok(KEEP >= 10)
  const asked = []
  globalThis.Image = class {
    set src(url) {
      asked.push(url)
      this.onload()
    }
  }
  const stages = [
    { room: 43, fixture: 'well' },
    { room: 44, fixture: 'tyre' },
    { room: 45, fixture: 'ice' },
    { room: 46, fixture: 'trough' },
  ]
  const told = []
  onPicture((name) => told.push(name))
  for (let i = 0; i < 3; i++) {
    const current = sceneNames(stages[i]),
      next = sceneNames(stages[i + 1])
    for (const name of [...current, ...next]) preload(name)
    const count = asked.length
    // Frame after frame asks for them in any order.
    for (let frame = 0; frame < 3; frame++) for (const name of [...next, ...current]) assert.ok(picture(name), name)
    assert.equal(asked.length, count, 'stage ' + i)
  }
  assert.equal(asked.length, 12)
  assert.equal(told.length, 12)
  delete globalThis.Image
})
