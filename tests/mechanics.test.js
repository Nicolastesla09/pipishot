import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, BOOST, WATER_BOOST, SUPPORTS } from '../src/game.js'
import { STEP, TANK, fly, targetX } from '../src/physics.js'
import { pose } from '../src/rig.js'
import { career, recordWin, total, rank, characterLevel, allEvolutions } from '../src/ranking.js'
import { selectMenu, results, pauseMenu } from '../src/dialogs.js'
import { WIN_MOODS, LOSE_MOODS, SPEECH, pickSpeech } from '../src/character.js'
import { TOILETS, pickRandomToilet, toiletName } from '../src/toilets.js'
import { levelAt } from '../src/levels.js'
import { t, roomName } from '../src/i18n.js'

function advance(g, frames) {
  for (let i = 0; i < frames; i++) g.step()
}

test('0–180° range: impact zone drives expression, recoil, cooldown and pose', () => {
  for (const [angle, zone] of [
    [0, ''],
    [48, ''],
    [89, 'leg'],
    [92, 'head'],
    [180, 'body'],
  ]) {
    const g = new Game(0)
    g.angle = angle
    advance(g, 60)
    g.tap(true)
    advance(g, 16)
    g.tap(false)
    for (let t = 0; t < 270 && !g.zone; t++) g.step()
    assert.equal(g.zone, zone)
    const p = pose(g, g.time)
    assert.equal(p.zone, zone)
    if (zone) {
      assert.ok(g.selfHits > 0 && !g.hits)
      advance(g, 12)
      if (zone === 'leg') assert.ok(pose(g, g.time).frontFoot[1] < -14)
      advance(g, 400)
      assert.equal(pose(g, g.time).zone, '')
    }
  }
})
test('kidney strength drains faster at high pressure, restores only on release, and caps at 100', () => {
  const full = new Game(0),
    low = new Game(0)
  full.power = 100
  low.power = 10
  for (const g of [full, low]) {
    assert.equal(g.drink(), false)
    g.tap(true)
    advance(g, 160)
  }
  assert.ok(full.stamina < low.stamina)
  full.tap(false)
  const tired = full.stamina
  advance(full, 18)
  assert.equal(full.stamina, tired)
  advance(full, 60)
  assert.ok(full.stamina > tired && full.stamina < 100)
  advance(full, 400)
  assert.equal(full.stamina, 100)
})
test('three drinks replenish both water and stamina and trigger drinking animation', () => {
  const g = new Game(0)
  g.angle = 12
  for (let i = 0; i < 3; i++) {
    g.tap(true)
    advance(g, i === 0 ? 214 : 90)
    g.tap(false)
    const energy = g.stamina,
      spent = g.spent
    assert.ok(g.drink())
    assert.equal(g.stamina, Math.min(100, energy + BOOST))
    assert.equal(g.spent, Math.max(0, spent - WATER_BOOST))
    assert.ok(g.drinkAnim > 0)
    assert.equal(g.bottles, 2 - i)
  }
  g.tap(true)
  advance(g, 4)
  assert.equal(g.drink(), false)
  advance(g, 1600)
  assert.ok(g.ended)
  assert.equal(g.spent, TANK)
  assert.equal(new Game(g.index).bottles, 3)
})
test('a floor hit bounces, rolls horizontally, merges and stops, without scoring', () => {
  const g = new Game(0)
  const d = { x: 4, y: 0.02, vx: 5, vy: -5, id: 36, age: 0.7 }
  g.splash(d, fly(d, g.level, g.time))
  assert.ok(g.beads[0].vy > 0)
  advance(g, 8)
  assert.ok(g.beads[0].x > d.x && g.beads[0].y > 0.03)
  let rolled = false
  for (let i = 0; i < 500 && g.beads.length; i++) {
    g.step()
    rolled ||= g.beads[0]?.state === 'roll'
  }
  assert.ok(rolled)
  assert.equal(g.wetSpots[0].volume, 1)
  assert.equal(g.hits, 0)
})
test('ceramic runoff attaches to the moving rim and lid before detaching and pooling', () => {
  for (const off of [-0.51, 0.58]) {
    const g = new Game(3)
    const d = {
      x: targetX(g.level, 0) + off,
      y: 2,
      vx: g.level.move * g.level.rate,
      vy: -8,
      id: 14,
      age: 0.7,
    }
    for (let i = 0; i < 60; i++) {
      const hit = fly(d, g.level, g.time)
      if (hit) {
        assert.equal(hit.type, off < 0 ? 'rim' : 'lid')
        g.splash(d, hit)
        break
      }
      g.time += STEP
    }
    const bead = g.beads[0]
    assert.equal(bead.state, 'slide')
    advance(g, 4)
    assert.ok(Math.abs(bead.x - targetX(g.level, g.time) - bead.dx) < 0.001)
    advance(g, 29)
    assert.ok(bead.y < d.y)
    advance(g, 480)
    assert.equal(g.beads.length, 0)
    assert.equal(g.wetSpots[0].volume, 1)
    assert.equal(g.hits, 0)
  }
})
test('losses, replays, upgrades and migrating a short career hide future stages (no /20)', () => {
  const saved = career({ best: [3, 2, 0, 0, 0] })
  const g = new Game(2)
  assert.equal(saved.best.length, 2)
  assert.ok(saved.seed > 0)
  assert.equal(recordWin(saved, g), undefined)
  const selection = selectMenu(saved, g, 0)
  assert.doesNotMatch(selection, /20|disabled|locked/)
  assert.match(selection, /data-action="0"/)
  assert.match(selection, /data-action="2"/)
  assert.doesNotMatch(selection, /data-action="3"/)
  const before = total(saved)
  g.began = 0
  g.time = 8
  g.hits = 125
  const score = recordWin(saved, g)
  assert.equal(score.gain, score.points)
  assert.equal(total(saved), before + score.gain)
  assert.equal(recordWin(saved, g).gain, 0)
  g.hits = 191
  g.score = recordWin(saved, g)
  assert.ok(g.score.gain > 0 && g.score.gain < g.score.points)
  assert.deepEqual(saved.best, [3, 2, 3])
  assert.equal(rank(total(saved)).name, 'Silver')
  assert.match(results(g, saved), /Next Stage/)
  assert.deepEqual(career(JSON.parse(JSON.stringify(saved))), saved)
})

test('EN/VI/ES translations and seeded stage shuffling keep rooms unique and difficulty monotonic', () => {
  for (const lang of ['en', 'vi', 'es']) {
    const g = new Game(0, false, null, { lang })
    assert.ok(t(lang, 'stage').length > 0)
    assert.ok(t(lang, 'zoomIn').length > 0)
    assert.ok(t(lang, 'zoomOut').length > 0)
    assert.ok(t(lang, 'zoomFit').length > 0)
    assert.ok(roomName(0, lang).length > 0)
    assert.ok(toiletName('golden', lang).length > 0)
    assert.ok(pickSpeech('win', lang).length > 0)
    assert.ok(rank(2100, lang).name.length > 0)
    const pauseHtml = pauseMenu(g, true, lang)
    assert.doesNotMatch(pauseHtml, /\/ 20/)
    assert.match(pauseHtml, /lang:en/)
    assert.match(pauseHtml, /lang:vi/)
    assert.match(pauseHtml, /lang:es/)
  }

  // Different seeds shuffle stages 1..19 while preserving intro, room separation, and monotonic goals/guide
  const seqA = Array.from({ length: 20 }, (_, i) => levelAt(i, 101))
  const seqB = Array.from({ length: 20 }, (_, i) => levelAt(i, 202))
  assert.equal(seqA[0].room, seqB[0].room)
  assert.notDeepEqual(
    seqA.slice(1).map((l) => l.room),
    seqB.slice(1).map((l) => l.room),
  )
  for (const seq of [seqA, seqB]) {
    const goals = new Set()
    for (let i = 1; i < seq.length; i++) {
      assert.notEqual(seq[i].room, seq[i - 1].room)
      assert.ok(seq[i].goals[0] >= 25 && seq[i].goals[0] <= 50)
      assert.ok(seq[i].guide < seq[i - 1].guide)
      goals.add(seq[i].goals[0])
    }
    assert.ok(goals.size >= 5)
  }
})

test('random win/lose moods, English speech, and non-repeating random toilets', () => {
  // Lose scenario
  const loseGame = new Game(0, false)
  loseGame.angle = 12
  loseGame.power = 10
  loseGame.tap(true)
  for (let i = 0; i < 1200 && !loseGame.ended; i++) loseGame.step()
  assert.ok(loseGame.ended && loseGame.rating === 0)
  assert.ok(LOSE_MOODS.includes(loseGame.endMood))
  assert.ok(loseGame.endQuote.length > 0)

  // Win scenario
  const winGame = new Game(0, false)
  winGame.power = 72
  winGame.tap(true)
  for (let i = 0; i < 1200 && !winGame.ended; i++) {
    if ([99, 199, 299].includes(i)) winGame.drink()
    winGame.step()
  }
  assert.ok(winGame.ended && winGame.rating > 0)
  assert.ok(WIN_MOODS.includes(winGame.endMood))
  assert.ok(winGame.endQuote.length > 0)

  // Toilet rotation never repeats previous id
  assert.equal(TOILETS.length, 7)
  let prev = TOILETS[0].id
  for (let i = 0; i < 40; i++) {
    const next = pickRandomToilet(prev)
    assert.notEqual(next, prev)
    assert.ok(TOILETS.some((t) => t.id === next))
    prev = next
  }
})

test('6-tier rank evolution peaks at Prehistoric Apex and boosts stamina regen + aim stability', () => {
  const pts = [0, 500, 2100, 5000, 18000, 50000]
  const tiers = pts.map((p) => characterLevel(p, 'en'))
  assert.deepEqual(
    tiers.map((e) => e.id),
    ['rookie', 'brawler', 'ninja', 'paladin', 'warlord', 'prehistoric'],
  )
  for (let i = 1; i < tiers.length; i++) {
    assert.ok(tiers[i].bulk > tiers[i - 1].bulk)
    assert.ok(tiers[i].swayScale < tiers[i - 1].swayScale)
    assert.ok(tiers[i].staminaRegen > tiers[i - 1].staminaRegen)
  }
  for (const lang of ['en', 'vi', 'es']) {
    const list = allEvolutions(lang)
    assert.equal(list.length, 6)
    assert.ok(list.every((e) => e.name.length > 0))
  }
  // Prehistoric Apex recovers stamina faster than Scrawny Recruit after release
  const rookie = new Game(0, false, null, { points: 0 })
  const apex = new Game(0, false, null, { points: 50000 })
  rookie.stamina = apex.stamina = 40
  rookie.lastShot = apex.lastShot = -1
  advance(rookie, 120)
  advance(apex, 120)
  assert.ok(apex.stamina > rookie.stamina)
})

test('3x aim support has no time limit while aiming, ends after shot release, and caps at 3', () => {
  const g = new Game(0, false)
  assert.equal(g.supports, SUPPORTS)
  assert.equal(SUPPORTS, 3)
  assert.equal(g.supportActive, false)
  for (let i = 0; i < 3; i++) {
    assert.equal(g.useSupport(), true)
    assert.equal(g.supportActive, true)
    assert.equal(g.supports, 2 - i)
    // Cannot stack while active
    assert.equal(g.useSupport(), false)
    // Unlimited time while aiming (30s = 3600 steps)
    advance(g, 3600)
    assert.equal(g.supportActive, true)
    // Deactivates cleanly after completing an assisted shot burst
    g.tap(true)
    advance(g, 10)
    assert.equal(g.supportActive, true)
    g.tap(false)
    assert.equal(g.supportActive, false)
  }
  assert.equal(g.supports, 0)
  assert.equal(g.useSupport(), false)
  for (const lang of ['en', 'vi', 'es']) {
    assert.ok(SPEECH[lang].win.length >= 25, `Expected 25+ win quotes for ${lang}`)
    assert.ok(SPEECH[lang].lose.length >= 20, `Expected 20+ lose quotes for ${lang}`)
    assert.ok(pickSpeech('support', lang).length > 0)
  }
})

test('reaching target clears immediately, picks from 10 win/lose moods, and awards rank points', () => {
  assert.equal(WIN_MOODS.length, 10)
  assert.equal(LOSE_MOODS.length, 10)
  const g = new Game(0, false)
  g.began = 0
  g.time = 2.5
  const needed = Math.ceil((g.level.goals[0] * TANK) / 100)
  g.spent = needed
  g.hits = needed - 1
  g.firing = true
  g.splash({ x: g.level.x, y: 0.81, vx: 1, vy: -3, id: 1, age: 0.5 }, { type: 'water', nx: 0, ny: 1 })
  assert.equal(g.cleared, true)
  assert.equal(g.firing, false)
  assert.ok(g.spent < TANK)
  assert.ok(WIN_MOODS.includes(g.endMood))
  advance(g, 160)
  assert.equal(g.ended, true)
  const saved = career({})
  const score = recordWin(saved, g, 'en')
  assert.ok(score && score.points > 0 && saved.best[0] >= 1)
})
