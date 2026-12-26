// Order version 5: version 4 with the old places, where nothing is of a later time than the place.
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { levelAt, fixtureSuits, ERAS_ORDER, TOTAL_LEVELS, OLD_MIN, OLD_MAX } from '../src/levels.js'
import { PLACES, PLACES_FOR, OLD_PLACES, ERA_PLACES, ROPE_PLACES, isOldPlace, roomMoods, placesFor } from '../src/places.js'
import { toiletPool, toiletMaterial, toiletName, TOILETS, ERA_TOILETS, PICTURED, isEraToilet } from '../src/toilets.js'
import { ROOM_NAMES, materialName } from '../src/i18n.js'
import { sceneNames } from '../src/scenes.js'
import { roomsFor, encode, decode, CLIMATES, DEFAULT } from '../src/custom.js'
import { trialOf } from '../src/trial.js'
import { career } from '../src/ranking.js'
import { solve } from './bot.js'
import { Game } from '../src/game.js'
import { CHATTER } from '../src/character.js'

const SEEDS = Array.from({ length: 300 }, (_, n) => Math.imul(n + 1, 2654435761) >>> 1)
const LANGS = ['en', 'es', 'zh', 'ja', 'pt', 'id']
const stagesOf = (seed, to) => Array.from({ length: to }, (_, i) => levelAt(i, seed, 'en', ERAS_ORDER))

test('new runs take version 5, which has the fourteen old places besides the others', () => {
  assert.equal(career({}).run.orderVersion, ERAS_ORDER)
  assert.deepEqual(OLD_PLACES, Array.from({ length: 14 }, (_, i) => 55 + i))
  assert.equal(PLACES.length, 52)
  assert.equal(ERA_PLACES.length, 66)
  assert.ok(!Object.values(PLACES_FOR).flat().some(isOldPlace))
  for (const room of OLD_PLACES) {
    assert.equal(roomMoods(room).length, 3, `room ${room}`)
    assert.ok(Object.keys(PLACES_FOR).some((w) => placesFor(w, false, true).includes(room)))
    assert.ok(toiletPool(room).length && toiletPool(room).length < 3, `room ${room}`)
  }
  assert.ok(OLD_PLACES.some((r) => ROPE_PLACES.has(r)))
})

test('nothing of another time stands in an old place, in the campaign or after it', () => {
  const met = new Set()
  for (const seed of SEEDS)
    for (const [i, level] of stagesOf(seed, seed === SEEDS[0] || seed % 10 === 0 ? TOTAL_LEVELS + 60 : TOTAL_LEVELS).entries()) {
      const at = `seed ${seed} stage ${i + 1}, room ${level.room}`
      if (!isOldPlace(level.room)) {
        assert.ok(!isEraToilet(level.toiletId), at)
        continue
      }
      met.add(level.room)
      assert.ok(!level.boss, at)
      if (level.fixture) assert.ok(fixtureSuits(level.fixture, level.room), `${at}: ${level.fixture}`)
      else assert.ok(toiletPool(level.room).includes(level.toiletId), `${at}: ${level.toiletId}`)
      if (level.toiletId) assert.ok(toiletPool(level.room).includes(level.toiletId), `${at}: ${level.toiletId}`)
    }
  assert.equal(met.size, OLD_PLACES.length)
  for (const id of ['trough', 'waterfall', 'gramophone', 'tyre'])
    for (const room of OLD_PLACES) assert.ok(!fixtureSuits(id, room), `${id} in ${room}`)
})

test('a campaign has five to nine old places, one early, and never two running', () => {
  for (const seed of SEEDS) {
    const old = stagesOf(seed, TOTAL_LEVELS + 60).map((l) => isOldPlace(l.room))
    const campaign = old.slice(0, TOTAL_LEVELS)
    const count = campaign.filter(Boolean).length
    assert.ok(count >= OLD_MIN && count <= OLD_MAX, `seed ${seed}: ${count}`)
    assert.ok(campaign.slice(1, 6).some(Boolean), `seed ${seed}: none in stages 2-6`)
    assert.ok(!old.some((is, i) => is && old[i + 1]), `seed ${seed}: two running`)
    assert.ok(old.slice(TOTAL_LEVELS).some(Boolean), `seed ${seed}: none in endless`)
  }
})

test('a game in an old place takes its own seat, whatever was asked for before', () => {
  for (const room of OLD_PLACES) {
    const level = trialOf(encode({ ...DEFAULT, room, weather: CLIMATES.findIndex((_, w) => roomsFor(w).includes(room)) }))
    assert.equal(level.toilet, toiletPool(room)[0])
    assert.equal(level.level.room, room)
  }
})

test('a player can build a stage in any old place', () => {
  const offered = new Set(CLIMATES.flatMap((_, w) => roomsFor(w)))
  for (const room of OLD_PLACES) assert.ok(offered.has(room), `room ${room}`)
  const code = encode({ ...DEFAULT, room: 56, weather: CLIMATES.findIndex((c) => c[0] === 'snow') })
  assert.equal(decode(code).room, 56)
})

test('every old place and seat has its picture and its names', () => {
  for (const room of OLD_PLACES) {
    assert.ok(existsSync(`art/scenes/room-${room}.webp`), `room ${room}`)
    for (const lang of LANGS) assert.ok(ROOM_NAMES[lang][room], `${lang} room ${room}`)
  }
  for (const { id } of ERA_TOILETS) {
    assert.ok(existsSync(`art/toilets/${id}.webp`), id)
    assert.ok(!TOILETS.some((t) => t.id === id))
    assert.equal(toiletMaterial(id).id, id)
    for (const lang of LANGS) {
      assert.notEqual(toiletName(id, lang), toiletName('classic', lang), `${lang} ${id}`)
      assert.ok(materialName(id, lang), `${lang} ${id}`)
    }
  }
  for (const id of PICTURED) assert.ok(existsSync(`art/toilets/${id}.webp`) && TOILETS.some((t) => t.id === id), id)
  assert.deepEqual(sceneNames({ room: 5, toiletId: 'roman' }), ['toilet-roman'])
  assert.deepEqual(sceneNames({ room: 5, toiletId: 'classic' }), [])
  assert.deepEqual(sceneNames({ room: 55, toiletId: 'eggshell' }), ['room-55', 'toilet-eggshell'])
  assert.deepEqual(sceneNames({ room: 61, fixture: 'well' }), ['room-61', 'well-back', 'well-front'])
})

test('the bot clears every version 5 stage on what it is dealt', () => {
  const cleared = (g) => g.ended && g.rating >= 1
  const beyond = []
  for (const seed of [2, 19, 77]) {
    for (let i = 0; i < (seed === 2 ? 63 : TOTAL_LEVELS); i++) {
      const g = solve(i, seed, ERAS_ORDER)
      if (cleared(g)) continue
      const { layout } = levelAt(i, seed, 'en', ERAS_ORDER)
      const old = !layout.startsWith('e-') && !cleared(solve(i, seed, i < TOTAL_LEVELS ? 2 : 1))
      assert.ok(old, `seed ${seed} stage ${i + 1}: ${g.accuracy}% vs ${g.level.goals[0]}%, ${g.toilet}`)
      beyond.push(`${seed}:${i + 1}`)
    }
  }
  assert.ok(beyond.length <= 2, 'stages beyond the bot in every order: ' + beyond)
})

test('in an old place his small talk is of old times, in every language', () => {
  for (const lang of Object.keys(CHATTER)) {
    assert.equal(new Set(CHATTER[lang].moodOld).size, CHATTER.en.moodOld.length, lang)
    const [seed, i] = SEEDS.flatMap((s) => [...Array(TOTAL_LEVELS).keys()].map((k) => [s, k])).find(([s, k]) => {
      const l = levelAt(k, s, 'en', ERAS_ORDER)
      return isOldPlace(l.room) && l.mood === 'comic' && !l.boss && !l.drunk
    })
    const g = new Game(i, false, null, { seed, orderVersion: ERAS_ORDER, lang })
    assert.ok(isOldPlace(g.level.room))
    const lines = new Set()
    g.say = (category) => (lines.add(category), true)
    for (let k = 0; k < 900; k++) g.step()
    assert.ok(lines.has('moodOld') && !lines.has('moodComic'), lang + ': ' + [...lines])
  }
})
