import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, WATER_BOOST, SUPPORTS, MIN_BURST, MAX_ITEMS } from '../src/game.js'
import { STEP, TANK, fly, targetX } from '../src/physics.js'
import { pose } from '../src/rig.js'
import {
  career,
  recordWin,
  resetRun,
  retryRun,
  reloadPenalty,
  total,
  characterLevel,
  characterDrink,
  allEvolutions,
} from '../src/ranking.js'
import { results, pauseMenu, ranking, publishDialog } from '../src/dialogs.js'
import { WIN_MOODS, LOSE_MOODS, SPEECH, CHATTER, pickSpeech } from '../src/character.js'
import { TOILETS, TOILET_MATERIALS, toiletMaterial, pickRandomToilet, toiletName } from '../src/toilets.js'
import { levelAt } from '../src/levels.js'
import { t, roomName, materialName, UI } from '../src/i18n.js'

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
test('biological bladder pressure: strong when full, drops as it empties, sputters near empty, rebounds on drink', () => {
  const g = new Game(0)
  assert.ok(g.stamina > 100, `full bladder should peak above 100, got ${g.stamina}`)
  assert.equal(g.drink(), false)
  const rangeOf = (spent) => {
    g.spent = spent
    const p = g.stamina
    const pf = p >= 20 ? 0.61 + 0.0039 * p : 0.34 + 0.0174 * p
    const speed = (3.34 + 68 * 0.079) * pf
    const d = { x: 2.56, y: 0.78, vx: Math.cos(Math.PI / 4) * speed, vy: Math.sin(Math.PI / 4) * speed, age: 0 }
    for (let i = 0; i < 600 && d.y > 0; i++) fly(d, { x: 30, wind: 0, weather: 'calm' }, i * STEP)
    return { p, x: d.x }
  }
  const full = rangeOf(0)
  const mid = rangeOf(100)
  const low = rangeOf(160)
  const empty = rangeOf(192)
  assert.ok(full.p > mid.p && mid.p > low.p && low.p > empty.p, `${full.p}/${mid.p}/${low.p}/${empty.p}`)
  assert.ok(full.x - empty.x > 2.5, `full ${full.x.toFixed(2)}m vs empty ${empty.x.toFixed(2)}m`)
  assert.ok(empty.p < 20, `terminal dribble pressure ${empty.p}`)
  // Terminal flow sputters with slower irregular cooldown
  g.spent = 192
  g.cooldown = 0
  g.emit()
  assert.ok(g.cooldown >= 4, `expected sputtering cooldown >= 4, got ${g.cooldown}`)
  // Drinking water restores bladder volume AND immediately rebounds pressure
  const beforeDrink = g.stamina
  assert.ok(g.drink())
  assert.ok(g.stamina > beforeDrink + 30, `pressure should rebound on drink: ${beforeDrink} -> ${g.stamina}`)
})
test('three drinks replenish water and trigger drinking animation', () => {
  const g = new Game(0)
  g.angle = 12
  for (let i = 0; i < 3; i++) {
    g.tap(true)
    advance(g, i === 0 ? 214 : 90)
    g.tap(false)
    const spent = g.spent
    assert.ok(g.drink())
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
test('ceramic runoff attaches to the moving rim and lid and spawns material-deflected splashes', () => {
  for (const off of [-0.51, 0.58]) {
    const index = Array.from({ length: 43 }, (_, i) => i).find((i) => levelAt(i).room === 9 || (levelAt(i).move && !levelAt(i).boss))
    const g = new Game(index, true, 'classic', { rand: () => 0.999 })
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
    const airBeads = g.beads.filter((b) => b.state === 'air')
    assert.ok(airBeads.length >= 1, 'Expected random material-deflected splash beads')
    const slideBead = g.beads.find((b) => b.state === 'slide')
    if (slideBead) {
      advance(g, 4)
      assert.ok(Math.abs(slideBead.x - targetX(g.level, g.time) - slideBead.dx) < 0.001)
      advance(g, 29)
      assert.ok(slideBead.y < d.y)
    }
    advance(g, 520)
    assert.equal(g.beads.length, 0)
    assert.ok(g.wetSpots.length >= 1)
    assert.equal(g.hits, 0)
  }
})
test('endless career persists non-refilling drinks/supports, bonus gifts, and resetRun()', () => {
  const saved = career({ best: [3, 2, 0, 0, 0] })
  assert.equal(saved.best.length, 2)
  assert.ok(saved.seed > 0)
  assert.equal(saved.run.bottles, 3)
  assert.equal(saved.run.supports, 3)
  const g = new Game(2, false, 'smart', {
    bottles: saved.run.bottles,
    supports: saved.run.supports,
  })
  assert.equal(recordWin(saved, g), undefined)
  // Consume 1 bottle and 1 support and verify NO refill after winning
  g.spent = 120
  assert.equal(g.drink(), true)
  assert.equal(g.useSupport(), true)
  assert.equal(g.bottles, 2)
  assert.equal(g.supports, 2)
  g.began = 0
  g.time = 8
  g.hits = 148
  g.excellent = false
  const score = recordWin(saved, g, 'en')
  assert.equal(score.gain, score.points)
  assert.equal(saved.run.bottles, 2)
  assert.equal(saved.run.supports, 2)
  assert.equal(score.gift, null)
  assert.ok(score.runScore > 0 && score.streak === 1)
  // Excellent shot awards random +1 bonus gift (drink or support, capped at MAX_ITEMS)
  const excellent = new Game(saved.run.round, false, 'smart', {
    bottles: saved.run.bottles, supports: saved.run.supports,
  })
  Object.assign(excellent, { excellent: true, began: 0, time: 3, hits: 180 })
  excellent.score = recordWin(saved, excellent, 'en', () => 0.1)
  assert.deepEqual(excellent.score.gift, { type: 'drink', bottle: 'classic' })
  assert.equal(saved.run.bottles, 3)
  const rankHtml = ranking(saved, true, 'en')
  assert.doesNotMatch(rankHtml, /Stage \d+|Màn \d+/)
  assert.match(rankHtml, /Best Score/)
  const resWin = results(excellent, saved, 'en')
  assert.match(resWin, /Next Challenge/)
  assert.doesNotMatch(resWin, /Next Stage|Stage 0/)
  assert.deepEqual(career(JSON.parse(JSON.stringify(saved))), saved)
  // Resetting run restores 3/3 and clears run score/streak
  resetRun(saved)
  assert.equal(saved.run.bottles, 3)
  assert.equal(saved.run.supports, 3)
  assert.equal(saved.run.score, 0)
  assert.equal(saved.run.streak, 0)
  assert.ok(MAX_ITEMS === 5)
})

test('EN/ES translations and seeded stage shuffling keep rooms unique and difficulty monotonic', () => {
  for (const lang of ['en', 'es']) {
    const g = new Game(0, false, null, { lang })
    assert.ok(t(lang, 'stage').length > 0)
    assert.ok(t(lang, 'zoomIn').length > 0)
    assert.ok(t(lang, 'zoomOut').length > 0)
    assert.ok(t(lang, 'zoomFit').length > 0)
    assert.ok(roomName(0, lang).length > 0)
    assert.ok(toiletName('portal', lang).length > 0)
    assert.ok(pickSpeech('win', lang).length > 0)
    assert.ok(characterLevel(20000, lang).name.length > 0)
    const pauseHtml = pauseMenu(g, true, lang)
    assert.doesNotMatch(pauseHtml, /\/ 20/)
    assert.match(pauseHtml, /class="pause-lang"/)
    assert.doesNotMatch(pauseHtml, /data-action="zoom:/)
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
      assert.ok(seq[i].goals[0] >= 56 && seq[i].goals[0] <= 80)
      // A boss stage is life size and draws a shorter guide; the ramp is over the others.
      if (!seq[i].boss) assert.ok(seq[i].guide < seq[seq[i - 1].boss ? i - 2 : i - 1].guide)
      goals.add(seq[i].goals[0])
    }
    assert.ok(goals.size >= 5)
  }
  assert.ok(seqA[0].goals[0] <= 60, `stage 1 carries no calm bonus, got ${seqA[0].goals[0]}`)
  const subway = Array.from({ length: 43 }, (_, i) => levelAt(i, 0)).find((l) => l.room === 12)
  assert.ok(subway.pest && subway.timeLimit === 15, 'the enclosed subway WC (room 12) should be a 15s pest stage')
})

test('billiards bank/trick shots boost score, ranking shows Top 20 without device fold, and publish dialog puts Post first', async () => {
  const { publishDialog } = await import('../src/dialogs.js')
  const plainRun = career({ seed: 1 })
  const plainGame = new Game(0, false, 'classic', { seed: 1 })
  Object.assign(plainGame, { began: 0, time: 6, hits: 160 })
  const plainScore = recordWin(plainRun, plainGame, 'en')

  const trickRun = career({ seed: 1 })
  const trickGame = new Game(0, false, 'classic', { seed: 1 })
  Object.assign(trickGame, {
    began: 0, time: 6, hits: 160,
    scoredBankHits: 12, maxBouncesScored: 2, scoredLeaks: 2, scoredTricks: 10,
  })
  const trickScore = recordWin(trickRun, trickGame, 'en')
  assert.ok(trickScore.bankBonus > 0)
  assert.ok(trickScore.points > plainScore.points + 300, `${trickScore.points} vs ${plainScore.points}`)

  const top = Array.from({ length: 20 }, (_, i) => ({ name: 'P' + (i + 1), score: 5000 - i * 100, rank: i + 1, me: false }))
  const rankHtml = ranking(plainRun, true, 'en', { rank: 24, total: 30, myScore: 1200, top })
  assert.doesNotMatch(rankHtml, /device-fold|On this device/)
  assert.match(rankHtml, /Global Top 20/)
  assert.match(rankHtml, /P20/)
  assert.match(rankHtml, /#24/)

  const pubHtml = publishDialog({ score: 7209, name: 'SNL', estimate: 2 }, false, 'en')
  assert.ok(pubHtml.indexOf('confirm-score') < pubHtml.indexOf('cancel-score'), 'Post CTA must come before Skip')
  assert.match(pubHtml, /class="stepped big" data-action="confirm-score"/)
})

test('self-hit triggers wild flailing (both feet hop & far hand waves) without touching normal pose', () => {
  const g = new Game(0, true)
  const calm = pose(g, 1.2)
  assert.deepEqual(calm.backFoot, [-41, -10])
  assert.deepEqual(calm.frontFoot, [9, -10])
  g.zone = 'head'
  g.reaction = 1.0
  const flail = pose(g, 1.2)
  assert.ok(flail.backFoot[1] < -13, `backFoot should hop up: ${flail.backFoot[1]}`)
  assert.ok(flail.frontFoot[1] < -13, `frontFoot should hop up: ${flail.frontFoot[1]}`)
  assert.ok(flail.farHand[1] < calm.farHand[1] - 25, 'farHand should flail up')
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

  // Win scenario (default 48° / 68% starts strong; player drinks/compensates as bladder empties)
  const winGame = new Game(0, false)
  winGame.tap(true)
  for (let i = 0; i < 1200 && !winGame.ended; i++) {
    if (winGame.spent === 100 && winGame.bottles > 0) winGame.drink()
    winGame.step()
  }
  assert.ok(winGame.ended && winGame.rating > 0)
  assert.ok(WIN_MOODS.includes(winGame.endMood))
  assert.ok(winGame.endQuote.length > 0)

  // Toilet rotation spans Past -> Present -> Future and never repeats previous id
  assert.deepEqual(
    TOILETS.map((t) => t.id),
    ['stone', 'roman', 'medieval', 'outhouse', 'squat', 'victorian', 'classic', 'gold', 'smart', 'hover', 'portal'],
  )
  for (const lang of ['en', 'es']) {
    assert.ok(TOILETS.every((t) => toiletName(t.id, lang).length > 0))
  }
  let prev = TOILETS[0].id
  for (let i = 0; i < 40; i++) {
    const next = pickRandomToilet(prev)
    assert.notEqual(next, prev)
    assert.ok(TOILETS.some((t) => t.id === next))
    prev = next
  }
})

test('6-tier rank evolution peaks at Prehistoric Apex and boosts aim stability + score bonus', () => {
  const pts = [0, 8000, 20000, 40000, 70000, 120000]
  const tiers = pts.map((p) => characterLevel(p, 'en'))
  assert.deepEqual(
    tiers.map((e) => e.id),
    ['rookie', 'brawler', 'ninja', 'paladin', 'warlord', 'prehistoric'],
  )
  for (let i = 1; i < tiers.length; i++) {
    assert.ok(tiers[i].bulk > tiers[i - 1].bulk)
    assert.ok(tiers[i].swayScale < tiers[i - 1].swayScale)
    assert.ok(tiers[i].scoreBonus > tiers[i - 1].scoreBonus)
  }
  for (const lang of ['en', 'es']) {
    const list = allEvolutions(lang)
    assert.equal(list.length, 6)
    assert.ok(list.every((e) => e.name.length > 0))
  }
  assert.equal(tiers[5].scoreBonus, 1.25)
  assert.equal(tiers[5].swayScale, 0.55)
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
  for (const lang of ['en', 'es']) {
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

test('all 7 toilet materials have distinct physics and 6 signature drinks grant character buffs', () => {
  for (const tl of TOILETS) {
    const mat = toiletMaterial(tl.id)
    assert.ok(mat && mat.fxColors.length === 3)
    assert.equal(mat.id, tl.id)
    for (const lang of ['en', 'es']) {
      assert.ok(materialName(tl.id, lang).length > 0)
    }
  }
  assert.ok(TOILET_MATERIALS.portal.restitution > TOILET_MATERIALS.stone.restitution)
  assert.ok(TOILET_MATERIALS.smart.restitution > TOILET_MATERIALS.classic.restitution)

  const pts = [0, 8000, 20000, 40000, 70000, 120000]
  const drinks = pts.map((p) => characterDrink(p, 'en'))
  assert.equal(new Set(drinks.map((d) => d.vessel)).size, 6)
  assert.ok(drinks[5].waterRefill > drinks[0].waterRefill)
  assert.ok(drinks[5].scoreBuff > drinks[0].scoreBuff)
  // Prehistoric drink activates apex power/steady/wind-shield/score buffs
  const g = new Game(0, false, 'portal', { points: 120000 })
  g.spent = 120
  assert.equal(g.drink(), true)
  assert.equal(g.buffActive, true)
  assert.equal(g.scoreBuff, 1.25)
  assert.ok(g.activeWindShield < 1 && g.activeSpeedBuff > 1)
})

test('anti-probe enforces minimum burst lock and shifts wind/bowl on repeated bursts', () => {
  const g = new Game(0, false)
  g.angle = 12
  g.tap(true)
  // Releasing immediately after 1 drop keeps firing until MIN_BURST is committed
  g.tap(false)
  assert.equal(g.firing, true)
  for (let i = 0; i < MIN_BURST * 3; i++) g.step()
  assert.equal(g.firing, false)
  assert.ok(g.spent >= MIN_BURST)
  assert.equal(g.probed, false)
  // The 2nd burst is free; the 3rd triggers the (smaller) anti-probe wind and/or bowl shift
  g.tap(true)
  assert.equal(g.probed, false)
  g.tap(false)
  for (let i = 0; i < MIN_BURST * 3; i++) g.step()
  g.tap(true)
  assert.equal(g.probed, true)
  assert.ok(g.level.windShift !== 0 || g.level.xShift !== 0)
  for (const lang of ['en', 'es']) {
    assert.ok(SPEECH[lang].lose.length && SPEECH[lang].win.length)
  }
})

test('stickman only chats with in-stage slang lines; the end-of-stage quote still wins', () => {
  for (const lang of ['en', 'es']) {
    for (const index of [0, 3, 8]) {
      const g = new Game(index, false, null, { lang })
      g.feedback = () => {}
      const texts = new Set()
      const watch = () => texts.add(g.speech.text)
      watch()
      g.useSupport()
      g.drink()
      // Aim straight up/down so some shots hit the character (self hits), then repeat bursts
      // quickly (anti-probe) and finally fire a normal arc.
      for (const angle of [170, -80, 90, 48, 12, 48]) {
        g.angle = angle
        g.tap(true)
        for (let i = 0; i < 40 && !g.ended; i++) {
          g.step()
          watch()
        }
        g.tap(false)
        for (let i = 0; i < 25 && !g.ended; i++) {
          g.step()
          watch()
        }
        if (g.cleared) break
        assert.ok(!g.speech.text || g.speech.priority < 5, 'the end quote only appears at the end')
      }
      const chatter = new Set(Object.values(CHATTER[lang]).flat())
      for (const text of texts) assert.ok(!text || chatter.has(text), 'mid-stage speech comes from the chatter pools: ' + text)
      g.angle = 48
      g.power = 68
      g.tap(true)
      for (let i = 0; i < 1500 && !g.ended; i++) g.step()
      assert.ok(g.ended)
      assert.ok(g.endQuote.length > 0)
      assert.equal(g.speech.text, g.endQuote)
      assert.equal(g.speech.priority, 5)
    }
  }
})

test('retryRun: once per stage, drops the streak, keeps score, no refunds, identical stage', () => {
  const saved = career({ best: [] })
  saved.seed = 4242
  saved.run = { round: 3, score: 1200, streak: 4, bottles: 3, supports: 3, retried: false }
  const g = new Game(3, false, 'smart', { seed: saved.seed, bottles: 3, supports: 3 })
  g.spent = 150
  assert.equal(g.drink(), true)
  assert.equal(g.useSupport(), true)
  const before = levelAt(3, saved.seed)
  const res = retryRun(saved, g)
  assert.deepEqual(res, { ok: true, index: 3 })
  assert.equal(saved.run.streak, 0)
  assert.equal(saved.run.score, 1200)
  assert.equal(saved.run.round, 3)
  assert.equal(saved.run.retried, true)
  // Inventory as held now (2/2), never restored to the stage start (3/3)
  assert.equal(saved.run.bottles, 2)
  assert.equal(saved.run.supports, 2)
  // The restarted game is the very same stage: same goals, room, weather, wind, layout
  const again = new Game(res.index, false, g.toilet, {
    seed: saved.seed,
    bottles: saved.run.bottles,
    supports: saved.run.supports,
  })
  assert.deepEqual(again.level, { ...before, windShift: 0, xShift: 0, toilet: g.toilet })
  assert.equal(again.toilet, g.toilet)
  assert.equal(again.spent, 0)
  assert.equal(again.bottles, 2)
  // Second attempt on the same stage is refused and changes nothing
  saved.run.streak = 2
  assert.deepEqual(retryRun(saved, again), { ok: false, reason: 'used' })
  assert.equal(saved.run.streak, 2)
  // Not offered once the stage has ended
  const fresh = { run: { round: 0, score: 0, streak: 1, bottles: 3, supports: 3, retried: false } }
  const done = new Game(0, false, null, {})
  done.ended = true
  assert.deepEqual(retryRun(fresh, done), { ok: false, reason: 'ended' })
  assert.equal(fresh.run.streak, 1)
  assert.equal(fresh.run.retried, false)
})

test('retried flag persists, is validated, and clears on a win or a new run', () => {
  const saved = career({ run: { round: 2, score: 10, streak: 1, bottles: 2, supports: 2, retried: true } })
  assert.equal(saved.run.retried, true)
  assert.equal(career({ run: { round: 2, retried: 'yes' } }).run.retried, false)
  assert.equal(career({}).run.retried, false)
  assert.deepEqual(career(JSON.parse(JSON.stringify(saved))), saved)
  const g = new Game(2, false, 'smart', { seed: saved.seed, bottles: 2, supports: 2 })
  g.began = 0
  g.time = 8
  g.hits = 148
  recordWin(saved, g, 'en')
  assert.equal(saved.run.round, 3)
  assert.equal(saved.run.retried, false)
  saved.run.retried = true
  resetRun(saved)
  assert.equal(saved.run.retried, false)
})

test('pause menu offers Retry (with cost), shows it disabled once used, and hides it after the stage ends', () => {
  const g = new Game(1, false, null, { lang: 'es' })
  const data = { run: { round: 1, score: 50, streak: 2, bottles: 3, supports: 3, retried: false } }
  const open = pauseMenu(g, true, 'es', data)
  assert.match(open, /data-action="retry"/)
  assert.doesNotMatch(open, /data-action="retry" disabled/)
  assert.match(open, /Pierdes la racha/)
  assert.match(open, /data-action="newrun"/)
  data.run.retried = true
  const used = pauseMenu(g, true, 'es', data)
  assert.match(used, /data-action="retry" disabled/)
  assert.match(used, /Reintento usado/)
  assert.match(pauseMenu(g, true, 'en', data), /Retry used/)
  assert.match(pauseMenu(g, true, 'es', data), /Reintento usado/)
  assert.match(pauseMenu(g, true, 'en', data, true, true), /newrun confirm[^>]*>.*Tap again to confirm/)
  g.ended = true
  assert.doesNotMatch(pauseMenu(g, true, 'en', data), /data-action="retry"/)
})

test('active flag: validated, cleared by a win, retry and new run', () => {
  assert.equal(career({}).run.active, false)
  assert.equal(career({ run: { round: 2, active: 'yes' } }).run.active, false)
  const saved = career({ run: { round: 2, score: 10, streak: 3, bottles: 2, supports: 1, active: true } })
  assert.equal(saved.run.active, true)
  assert.deepEqual(career(JSON.parse(JSON.stringify(saved))), saved)
  const g = new Game(2, false, 'smart', { seed: saved.seed, bottles: 2, supports: 1 })
  assert.deepEqual(retryRun(saved, g), { ok: true, index: 2 })
  assert.equal(saved.run.active, false)
  saved.run.active = true
  resetRun(saved)
  assert.equal(saved.run.active, false)
  const won = career({ run: { round: 2, score: 10, streak: 3, active: true } })
  const w = new Game(2, false, 'smart', { seed: won.seed })
  w.began = 0
  w.time = 8
  w.hits = 148
  recordWin(won, w, 'en')
  assert.equal(won.run.active, false)
})

test('reloadPenalty: a reload mid-stage is a retry, a reload after a retry loses the run', () => {
  const idle = career({ run: { round: 4, score: 900, streak: 5, bottles: 2, supports: 2 } })
  assert.equal(reloadPenalty(idle), null)
  assert.equal(idle.run.streak, 5)
  assert.equal(idle.run.retried, false)

  const mid = career({ run: { round: 4, score: 900, streak: 5, bottles: 1, supports: 2, active: true } })
  const seed = mid.seed
  assert.equal(reloadPenalty(mid), 'retry')
  assert.equal(mid.run.streak, 0)
  assert.equal(mid.run.retried, true)
  assert.equal(mid.run.active, false)
  assert.equal(mid.run.score, 900)
  assert.equal(mid.run.round, 4)
  // Inventory is whatever was saved when the stage started being played: no refund
  assert.equal(mid.run.bottles, 1)
  assert.equal(mid.run.supports, 2)
  assert.equal(mid.seed, seed)
  // Not applied twice
  assert.equal(reloadPenalty(mid), null)
  assert.equal(mid.run.streak, 0)

  // Second reload on the same stage (retry already spent): the run is forfeited
  mid.run.active = true
  mid.run.streak = 2
  assert.equal(reloadPenalty(mid), 'lost')
  assert.deepEqual(mid.run, {
    round: 0,
    orderVersion: 3,
    score: 0,
    streak: 0,
    bottles: 3,
    bottleTypes: Array(3).fill('classic'),
    supports: 3,
    retried: false,
    active: false,
    revived: false,
    cleaning: null,
    day: new Date().toISOString().slice(0, 10),
  })
  assert.notEqual(mid.seed, seed)
  assert.equal(reloadPenalty({}), null)
})

test('reload notices exist in every language', () => {
  for (const code of ['en', 'es']) {
    assert.ok(UI[code].reloadRetryNote, code + '.reloadRetryNote')
    assert.ok(UI[code].reloadLostNote, code + '.reloadLostNote')
  }
  assert.equal(UI.vi, undefined)
  assert.equal(UI.en.reloadLostNote, 'Run lost: reloaded after retry')
})

test('weighted bottle rewards are applied at most once and survive a legacy save round trip', () => {
  for (const [roll, type] of [[0, 'classic'], [0.4, 'xl'], [0.7, 'zen']]) {
    const data = career({ run: { bottles: 2, supports: 4 } })
    assert.deepEqual(data.run.bottleTypes, ['classic', 'classic'])
    const game = new Game(0, false, null, data.run)
    Object.assign(game, { hits: 180, began: 0, time: 3, excellent: true })
    const rolls = [0.1, roll]
    const win = recordWin(data, game, 'en', () => rolls.shift())
    assert.deepEqual(win.gift, { type: 'drink', bottle: type })
    assert.deepEqual(data.run.bottleTypes, [type, 'classic', 'classic'])
    assert.equal(recordWin(data, game, 'en', () => assert.fail('rerolled a recorded win')), undefined)
    assert.deepEqual(career(JSON.parse(JSON.stringify(data))).run.bottleTypes, data.run.bottleTypes)
  }
  const full = career({ run: { bottles: 5, supports: 4 } })
  const game = new Game(0, false, null, full.run)
  Object.assign(game, { hits: 180, began: 0, time: 3, excellent: true })
  assert.equal(recordWin(full, game, 'en', () => assert.fail('rolled a full bottle inventory')).gift.type, 'support')
  assert.equal(full.run.bottles, 5)
})

test('typed bottles retain character effects, respect the tank cap and record the consumed type', () => {
  const g = new Game(0, false, null, { bottleTypes: ['xl', 'zen', 'classic'] })
  assert.equal(g.drink(), false)
  g.spent = TANK
  assert.equal(g.drink(), false)
  g.spent = 120
  assert.equal(g.drink(), true)
  assert.equal(g.spent, 34)
  assert.equal(g.lastDrink.name, 'Orange juice')
  assert.equal(g.drinkInfo.name, 'Lavender tea')
  g.spent = 100
  assert.equal(g.drink(), true)
  assert.equal(g.spent, 42)
  assert.equal(g.activeSwayScale, 0.55)
  g.time += 6
  assert.equal(g.activeSwayScale, 1)
  g.spent = 12
  assert.equal(g.drink(), true)
  assert.equal(g.spent, 0)
  assert.equal(g.bottles, 0)
  g.spent = 12
  assert.equal(g.drink(), false)
  const ninja = new Game(0, false, null, { points: 20000, bottleTypes: ['zen'] })
  ninja.spent = 120
  assert.equal(ninja.drink(), true)
  assert.equal(ninja.activeSwayScale, 0.8 * 0.25 * 0.55)
  assert.equal(ninja.scoreBuff, 1)
})

test('Global Top 20 removes device fold, publishDialog prioritizes Post, results trims clutter, and trick shots pay bonus', () => {
  const board = {
    rank: 22,
    total: 30,
    myScore: 4200,
    top: Array.from({ length: 20 }, (_, i) => ({ name: 'P' + (i + 1), score: 10000 - i * 100, rank: i + 1, me: false })),
  }
  const d = career({ name: 'Tester', bestScore: 4200 })
  const rankHtml = ranking(d, true, 'en', board, {})
  assert.doesNotMatch(rankHtml, /device-fold|On this device/)
  assert.match(rankHtml, /Global Top 20/)
  assert.match(rankHtml, /#22/)
  assert.match(rankHtml, /class="me pinned"/)

  const pubHtml = publishDialog({ score: 7209, name: 'SNL', estimate: 2 }, false, 'en')
  assert.match(pubHtml, /class="stepped big" data-action="confirm-score"/)
  assert.match(pubHtml, /class="stepped gate-ghost" data-action="cancel-score"/)
  assert.doesNotMatch(pubHtml, /class="stepped big" data-action="cancel-score"/)

  const lost = new Game(0, false, null, { bottles: 3 })
  lost.ended = true
  lost.bankHits = 133
  const resHtml = results(lost, career({ run: { bottles: 3 } }), 'en')
  assert.doesNotMatch(resHtml, /Once per run|recover stamina|Bank shots: <strong>133/)

  // Billiards multi-bounce + tricky angle scoring pays strictly higher bonus points
  const plainData = career({ seed: 1 })
  const trickData = career({ seed: 1 })
  const plain = new Game(1, false, null, { seed: 1 })
  const trick = new Game(1, false, null, { seed: 1 })
  Object.assign(plain, { began: 0, time: 6, hits: 160, spent: 170 })
  Object.assign(trick, { began: 0, time: 6, hits: 160, spent: 170, scoredBankHits: 20, maxBouncesScored: 2, scoredLeaks: 2, scoredTricks: 15 })
  const pScore = recordWin(plainData, plain, 'en')
  const tScore = recordWin(trickData, trick, 'en')
  assert.ok(tScore.bankBonus > pScore.bankBonus && tScore.bankBonus >= 500, `bankBonus ${tScore.bankBonus}`)
  assert.ok(tScore.points > pScore.points)
  assert.equal(tScore.maxBounces, 2)
})
