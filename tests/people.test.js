import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { PEOPLE, personSize, walkFrame, turnFrame, urinalFrame, mouthFrame } from '../src/people.js'

const art = (name) => new URL('../art/scenes/' + name, import.meta.url)
// The men the stage order deals (0-7), the three for group scenes (8-10) and the four who joined later.
const RENDERED = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]

test('every rendered man has his picture and atlas, and every picture is wired', () => {
  const absent = RENDERED.filter((n) => !existsSync(art(`man-${n}.webp`)) || !existsSync(art(`man-${n}.json`)))
  assert.deepEqual(absent, [], 'pictures gone missing')
  const found = readdirSync(art('')).flatMap((f) => f.match(/^man-(\d+)\.webp$/)?.[1] ?? []).map(Number)
  const byNumber = (a, b) => a - b
  assert.deepEqual([...PEOPLE.keys()].sort(byNumber), found.sort(byNumber), 'pictures and src/people.js disagree')
  assert.deepEqual([...PEOPLE.keys()].sort(byNumber), RENDERED)
})

test('each atlas has the poses the game asks for, inside its sheet, at real heights', () => {
  const poses = [
    ...Array.from({ length: 12 }, (_, i) => 'walk-' + String(i).padStart(2, '0')),
    ...[0, 1, 2, 3, 4].map((i) => 'turn-' + i),
    ...['rest', 'small', 'ah', 'oh', 'blink'].map((n) => 'talk-' + n),
    ...['wall', 'half', 'look'].map((n) => 'urinal-' + n),
  ]
  for (const [person, atlas] of PEOPLE) {
    assert.deepEqual(JSON.parse(readFileSync(art(`man-${person}.json`))).size, atlas.size)
    for (const name of poses) assert.ok(atlas.frames.has(name), person + ' ' + name)
    for (const f of atlas.frames.values()) assert.ok(f.x + f.w <= atlas.size[0] && f.y + f.h <= atlas.size[1], f.name)
    const { top, nose } = personSize(atlas)
    assert.ok(top > 1.2 && top < 1.8 && nose > 0.1 && nose < 0.4, `${person}: ${top} ${nose}`)
  }
})

test('the walk follows the ground covered and the face follows the words', () => {
  const atlas = PEOPLE.get(0)
  const { stride } = atlas.walk
  assert.equal(walkFrame(atlas, 0), 'walk-00')
  assert.equal(walkFrame(atlas, stride * 1.5 + 1e-9), 'walk-06')
  assert.equal(walkFrame(atlas, stride - 1e-9), 'walk-11')
  assert.deepEqual([turnFrame(0), turnFrame(1)], ['turn-0', 'turn-4'])
  assert.deepEqual([0, 0.5, 1].map(urinalFrame), ['urinal-wall', 'urinal-half', 'urinal-look'])
  assert.deepEqual([0, 1, 2].map((i) => mouthFrame('a o', (i + 0.5) / 14)), ['talk-ah', 'talk-rest', 'talk-oh'])
})
