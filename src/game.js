import { G, TANK, RIM, MIN_BURST, MAX_LEAKS, launch, fly, STEP, stars, weatherOf, clamp, targetX, bladderPressure, dimsOf, REAL_G, REAL_M, fixtureSplash } from './physics.js'
import { haunts, actNear } from './haunt.js'
import { MATERIALS, fixtureOf, levelFixture, impact, addFilm, stepFilms, arcNear } from './fixtures.js'
import { flowMlPerS, physiqueFactor, CAPACITY_ML } from './bio.js'
import { MOP_PASSES, MOP_PASS_TIME, MOP_RETURN_TIME, mopEntranceTime, mopPlan, mopStroke, mopSweep, mopWipe } from './mop.js'
import { bodyCollider, stepPose } from './rig.js'
import { starterLevel, COACH_SECONDS } from './starter.js'
import { trialOf } from './trial.js'
import { tt } from './trial-i18n.js'
import { wetFooting, SHAKE, bidetState, crosses, gather, setOff, staggerState, wet as soakFloor } from './specials.js'
import { SILENT, NINJA, silentLevel, zoneOf, addNoise, calmDown, outcomeOf, seeded } from './silent.js'
import { momentOf, better } from './moments.js'
import { spill, stepLiquid, stepParticles, readPuddles } from './liquid.js'
import { adaptive, baseStage, campaignLength, endlessCardAt, levelAt } from './levels.js'
import { absurdAim, TAUNT_COOLDOWN, BACKWARD_DEG } from './taunt.js'
import { pickMood, pickSpeech, pickChatter, pickFamilyTurn, pickItSet, readTime } from './character.js'
import { cueForCategory } from './voices.js'
import { speakerOfRole } from './voice-profiles.js'
import { rainyScene, MOOD_LINES, MOOD_FIRST, MOOD_EVERY } from './moods.js'
import { encounterOf } from './encounters.js'
import { shortBoss, BOSS_VOLUME_ML, bossState, visitOf, visitClock, visitSchedule, nextAsk, personOf, roleOf, talkOf, groupVisit, IDEAD, IT_MAN, IT_SILENCE, IT_STEP,
  SLEEPER, KIND, ELDER, CONFIDENT_SWAY, CONFIDENT_WIND } from './boss.js'
import { SNAKE, company, gossipOf, isOfficePlace, overhear, snakeState, snakeGone } from './office.js'
import { clubOf, isClubPlace, CLUB_AIRS } from './club.js'
import { OFFICE_AIRS } from './places.js'
import { dogPosition, dogBlocks, drunkLabel } from './dog.js'
import { pestState } from './pests.js'
import { quakeState, lidState, ghostAlpha, isHaunted } from './hazards.js'
import { defaultToilet, toiletMaterial, toiletPool } from './toilets.js'
import { isOldPlace } from './places.js'
import { normalizeLang, roomName, t } from './i18n.js'
import { BREWS, brewFactors, freshBrew, markDrop, pour, stepBrew } from './bar.js'
import { EVOLUTIONS, characterLevel, bottleDrink, readBottles, MAX_ITEMS, START_ITEMS } from './ranking.js'

// Evaporate one tank unit at a time so the last shot, burst lock and cooldown
// keep the same integer accounting as a normal tank. One percent per game second.
const EVAPORATION_TICKS = Math.round(100 / (TANK * STEP))
export const BOOST = 35
export const ML_PER_UNIT = CAPACITY_ML / TANK // one tank unit on a Reality Check stage
export const SLOWMO = 0.35 // game speed during a near miss at the rim (Reality Check)
const SLOWMO_TIME = 0.55 // game seconds, so about 1.6 s on the wall clock
const NEAR_MISS_GAP = 5 // game seconds between two near-miss slow motions
const SO_CLOSE = 0.06 // world units from the edge of a drain hole
export const WATER_BOOST = 70
export const DRINK_DURATION = 0.9
export const BUFF_DURATION = 5.5
export const BOTTLES = START_ITEMS
export const SUPPORTS = START_ITEMS
export const MAX_SHIFTS = 2 // the bowl/wind may jump at most twice per stage (3rd and 6th burst)
export const MAX_SPRAY = 96 // splashed drops in the air at once on a fixture stage
const MAX_FX = 160
export { MOP_PASSES, MOP_PASS_TIME, MOP_PASS_MAX } from './mop.js'
export { MAX_ITEMS, MIN_BURST, MAX_LEAKS }

const SAID_FOR = 5 // s a remark can stay up
export class Game {
  constructor(index, motion = true, toilet = null, opts = {}) {
    this.index = index
    // Everything a replay needs: how the stage was made, each input by step, each line that was said.
    const { rand, lineRand, tape, luck, ...setup } = opts
    this.luck = tape ? tape.luck : luck ?? Math.floor(Math.random() * 0x7fffffff)
    this.replayed = tape || null
    this.lineAt = 0
    this.steps = 0
    this.tape = tape || { index, motion, toilet, setup: structuredClone(setup), luck: this.luck, inputs: [], lines: [], voicesVersion: 1, voices: [] }
    this.voiceAt = 0
    this.onVoice = null
    this.moment = null
    this.lastLanding = null
    // 3 AM: a fixed room, toilet and physique, and nothing taken from the career.
    const silent = !!opts.silent
    if (silent) {
      toilet = 'classic'
      // Empty pockets: a refill would undo the tank and noise rules, and none of the run's are spent.
      opts = { lang: opts.lang, rand: opts.rand, lineRand: opts.lineRand, bottles: 0, supports: 0 }
      this.luck = SILENT.seed
    }
    // A trial: room, toilet, pockets, physique and luck all come from its code.
    // An old dare's version keeps its rules (the wide bowl of version 1) for the ghost and the reply.
    const trial = silent ? null : trialOf(opts.trial, opts.trialVersion)
    if (trial) {
      toilet = trial.toilet
      opts = { lang: opts.lang, rand: opts.rand, lineRand: opts.lineRand, bottleTypes: trial.bottles, supports: trial.supports, points: EVOLUTIONS[(trial.tier || 1) - 1].min }
      // At the open bar only the mystery bottle has luck in it, and that is new each time.
      if (trial.rule !== 'free') this.luck = trial.seed
    }
    this.bar = trial?.rule === 'free'
    this.trial = trial ? { rule: trial.rule } : undefined
    this.code = silent ? '3am' : trial?.code
    this.silent = silent ? { noise: 0, peak: 0, points: 0, met: false, lit: false, outcome: '', over: 0, at: 0 } : undefined
    this.seed = silent ? SILENT.seed : opts.seed || 0
    this.orderVersion = opts.orderVersion
    this.card = opts.starter === undefined ? endlessCardAt(index, this.orderVersion, opts.card) : undefined
    if (!tape && this.card !== undefined) this.tape.setup.card = this.card
    this.day = opts.day
    this.lang = normalizeLang(opts.lang)
    this.rankPoints = opts.points || 0
    this.evolution = characterLevel(this.rankPoints, this.lang)
    this.startingTier = this.evolution.level
    // A Starter stage stands in for the campaign's.
    this.starter = opts.starter
    const planned = silent
      ? silentLevel(roomName(SILENT.room, this.lang), setup.silentVersion)
      : trial
      ? { ...trial.level, name: trial.level.specialRule ? tt(this.lang, 'name_' + trial.level.specialRule) : roomName(trial.level.room, this.lang) }
      : opts.starter === undefined
        ? levelAt(index, this.seed, this.lang, opts.orderVersion, opts.day, this.card)
        : starterLevel(opts.starter, this.lang)
    this.level = { ...planned, windShift: 0, xShift: 0 }
    // Numbered specials and landscapes give a shared stage the same rim luck and anti-probe jumps.
    if (!tape && this.level.specialLuck !== undefined) this.tape.luck = this.luck = this.level.specialLuck
    // opts.place and opts.snake (tests, localhost): an arcade stage in that place, with the snake's visit.
    if (!this.level.boss && (opts.place !== undefined || opts.snake)) {
      const room = opts.place ?? (isOfficePlace(this.level.room) ? this.level.room : 69)
      Object.assign(this.level, { room, name: roomName(room, this.lang) })
      delete this.level.fixture
      delete this.level.toiletId
      if (isOfficePlace(room)) {
        this.level.gossip ??= gossipOf(this.seed + index + 1)
        delete this.level.rope
        if (!OFFICE_AIRS.includes(this.level.weather || 'calm')) {
          for (const key of ['wind', 'gust', 'gustRate']) delete this.level[key]
          this.level.weather = 'calm'
        }
        // Nor the thin rain of a sad stage, for pictures.
        if (this.level.mood === 'sad') this.level.mood = 'comic'
      } else if (isClubPlace(room)) {
        this.level.club ??= clubOf(this.seed + index + 1, room)
        this.level.drunk ||= 0.85
        this.level.fixture = opts.fixture || ['hoodurinal', 'eggurinal', 'tallurinal'][room - 79]
        delete this.level.rope
        delete this.level.quake
        delete this.level.lid
        delete this.level.move
        delete this.level.dog
        delete this.level.pest
        if (!CLUB_AIRS.includes(this.level.weather || 'calm')) {
          for (const key of ['wind', 'gust', 'gustRate']) delete this.level[key]
          this.level.weather = 'calm'
        }
        if (!['comic', 'calm'].includes(this.level.mood)) this.level.mood = 'comic'
      }
      if (opts.snake) this.level.snake ??= { seed: this.level.gossip?.seed ?? 1 }
    }
    // Resolve after all room overrides, for campaign, custom stages and shared turns.
    // Older challenge logs retain the original rain threshold and full tank.
    if (!trial || this.level.trialVersion >= 4) {
      if (rainyScene(this.level)) {
        this.level.wetGround = true
        this.level.outfit ??= 'rain'
      }
      this.evaporates = this.level.weather === 'heat'
      const encounter = encounterOf(this.level)
      if (encounter) {
        this.level.encounter = encounter
        this.level.outfit ??= encounter === 'alien' ? 'space' : 'winter'
      }
    }
    if (trial && !tape) this.tape.setup.trialVersion = this.level.trialVersion
    // The acts a horror stage was dealt (haunt.js); none on old tapes.
    this.cast = opts.cast?.slice()
    if (this.cast?.[0] === '@') this.level.mood = 'horror'
    this.resetWatch()
    const { devices, slick } = this.level
    if (this.bar) this.level.brew = freshBrew(this.luck)
    if (devices || slick || this.level.wetGround) this.level.events = []
    if (devices?.some((it) => it.act === 'dog')) this.level.dog = { calls: this.level.events }
    // Special rules: until when he is soaked, until when he has lost control, and what happened.
    this.soaked = this.accident = 0
    this.feats = { slips: 0, soaks: 0, dodges: 0, parries: 0, accidents: 0, chains: 0, caught: 0 }
    this.toilet = toilet || this.level.toiletId ||
      (isOldPlace(this.level.room) ? toiletPool(this.level.room)[0] : defaultToilet(baseStage(index, this.orderVersion) ?? index))
    this.level.toilet = this.toilet
    // opts.visit (tests, localhost): a men's-room stage played as a visit; a number also picks who.
    // 'devs' and 'flatter' bring the whole group. The sleep leader does not visit: he takes the urinal.
    if (this.level.boss && opts.visit !== undefined && opts.visit !== false) {
      if (typeof opts.visit === 'string') this.level.boss = groupVisit(this.level.boss, opts.visit, (opts.seed || 0) & 1)
      else if (opts.visit === SLEEPER) {
        this.level.boss = { ...this.level.boss, who: SLEEPER }
        delete this.level.boss.kind
        delete this.level.boss.group
      } else {
        this.level.boss = visitOf(this.level.boss)
        delete this.level.boss.group
        if (typeof opts.visit === 'number') this.level.boss.who = opts.visit
      }
    }
    if (this.level.boss?.kind === 'visit') this.level.timeLimit = visitClock(this.level.boss, this.level.timeLimit)
    else if (!trial) shortBoss(this.level)
    this.forceFamily = opts.family
    // An arcade stage can stand on a fixture instead: it has no lid and it does not slide about.
    const fixture = this.level.reality ? null : fixtureOf(opts.fixture || this.level.fixture)
    if (fixture) {
      this.level.fixture = fixture.id
      delete this.level.lid
      delete this.level.move
    } else delete this.level.fixture
    this.resetSplash()
    this.aspect = 1
    this.zone = ''
    this.reaction = this.selfHits = 0
    this.bottleTypes = readBottles(opts.bottleTypes, opts.bottles)
    this.drinkAnim = 0
    this.buffUntil = 0
    this.speedBuff = 1
    this.swayBuff = 1
    this.windShield = 1
    this.scoreBuff = 1
    this.supports = Number.isInteger(opts.supports) ? clamp(opts.supports, 0, MAX_ITEMS) : SUPPORTS
    this.supportActive = false
    this.supportFired = false
    this.confident = false // the kind manager has had his say
    this.confidentAt = 0
    this.bursts = 0
    this.burstLock = 0
    this.releasing = false
    this.probed = false
    this.excellent = false
    this.cleared = false
    this.emote = ''
    this.emoteUntil = 0
    this.beads = []
    this.lastShot = -1
    this.misses = { short: 0, far: 0, wall: 0 }
    this.bankHits = 0
    this.scoredBankHits = 0
    this.maxBouncesScored = 0
    this.scoredLeaks = 0
    this.scoredTricks = 0
    this.trickPop = null
    this.bumperFlash = []
    this.bumperHit = []
    this.endMood = ''
    this.endQuote = ''
    this.speech = { text: '', until: 0, priority: 0, started: 0 }
    this.lastBankFeedback = -2
    const [angle, power] = this.level.aim || [48, 68]
    this.angle = angle
    this.tilt = this.angle
    this.kick = this.kickSpeed = 0
    this.wetSpots = []
    this.impact = -1
    this.power = power
    this.motion = motion
    this.time = 0
    this.ticks = 0
    this.spent = 0
    this.evaporated = 0
    this.hits = 0
    this.parcels = 0
    if (adaptive(this.orderVersion) && index >= campaignLength(this.orderVersion))
      this.shotStats = { low: 0, volume: 0, longest: 0, burst: 0, from: 0 }
    this.nearUntil = -NEAR_MISS_GAP
    this.nearMiss = null
    this.exitMps = 0
    this.firing = false
    this.ended = false
    this.drops = []
    this.fx = []
    this.cooldown = 0
    this.feedback = () => {}
    // Three separate sources, so that decoration can never move an outcome: what a drop at the lip
    // does, where an anti-probe jump goes, and how things look.
    this.rand = typeof opts.rand === 'function' ? opts.rand : seeded(this.luck)
    this.fate = silent ? this.rand : seeded(this.luck ^ 0x2545f491)
    this.decor = seeded(this.luck ^ 0x5bd1e995)
    this.lineRand = typeof opts.lineRand === 'function' ? opts.lineRand : Math.random
    this.streak = opts.streak || 0
    this.endKind = ''
    this.shifts = 0
    this.leaks = 0
    this.lastSay = -99
    this.said = {}
    this.lastTaunt = -99
    this.aimBad = 0
    this.selfStains = []
    this.dogOut = false
    this.pestOut = false
    this.ask = null // what the boss or a visitor is saying
    this.wantAsk = false
    this.later = null // the stickman's reply, held until the other bubble is gone
    this.lag = 0 // how far real time has run ahead of game time in slow motion
    this.visit = null // the visit under way: { index, family, asked, parted }
    this.resetGossip()
    this.soClose = null // the marker at the drain hole after a near miss
    this.asking = false
    this.mop = null
    if (opts.helped) this.supportActive = true
    this.sampled = [this.angle, this.power, this.aspect, this.level.scale]
    if (opts.mop) this.startMop(opts.mop.done || 0, opts.mop.puddles, opts.mop.scale)
  }
  // Office places: what is whispered behind his back ({ text, by, started, until }) and how he has been doing.
  resetGossip() {
    this.whisper = null
    this.snakeLine = null
    this.whispers = 0
    this.nextWhisper = 1.5
    this.heard = -1
    this.hearing = false
    this.snakePhase = ''
    this.snakeTalk = 0
    this.gossipMood = 'gossipPlain'
    this.missRun = 0
  }
  // What an act of a horror stage answers to: when the stream last started and stopped, and when water
  // last went in. Looks only.
  resetWatch() {
    this.watch = { on: false, since: 0, stops: [], hits: 0, hit: -9, good: -9 }
  }
  stepWatch() {
    const w = this.watch
    if (this.firing !== w.on) {
      w.on = this.firing
      w.since = this.time
      if (!w.on) w.stops = [...w.stops, this.time].slice(-8)
    }
    if (this.hits > w.hits) {
      if (this.time - w.hit > 0.7) w.good = this.time
      w.hit = this.time
      w.hits = this.hits
    }
  }
  // An act whose pictures have not come gives way to another; written down, so a replay does the same.
  recast(slot, entry) {
    if (!this.cast) return
    this.note('c', slot, entry)
    this.cast = this.cast.map((old, i) => (i === slot + (this.cast[0] === '@') ? entry : old))
  }
  // ---- The tape ------------------------------------------------------------------------------------
  // Inputs are written down against the step they came before. A replayed game writes nothing.
  note(code, ...args) {
    if (this.replayed || this.ended) return
    this.sample()
    this.tape.inputs.push([this.steps, code, ...args])
  }
  // The dials and the shape of the screen may be set at any time: they are read as each step begins.
  sample() {
    const [angle, power, aspect, scale] = this.sampled
    if (this.angle !== angle || this.power !== power) this.tape.inputs.push([this.steps, 'a', this.angle, this.power])
    if (this.aspect !== aspect || this.level.scale !== scale) this.tape.inputs.push([this.steps, 'v', this.aspect, this.level.scale])
    else if (this.angle === angle && this.power === power) return
    this.sampled = [this.angle, this.power, this.aspect, this.level.scale]
  }
  // Emit a VoiceCue for live playback, record it to tape.voices (versioned), or replay the recorded cue.
  emitVoice(category, text, opts = {}) {
    if (!text) return null
    if (this.replayed?.voices?.length) {
      const rec = this.replayed.voices[this.voiceAt]
      if (rec) {
        this.voiceAt++
        this.onVoice?.(rec)
        return rec
      }
    }
    const cue = cueForCategory(category, text, this.lang, { at: this.time, ...opts })
    if (!this.replayed) {
      this.tape.voicesVersion ||= 1
      this.tape.voices ||= []
      this.tape.voices.push(cue)
    }
    this.onVoice?.(cue)
    return cue
  }
  // A line is chosen once. A replay reads it back, and leaves the memory of what was said alone.
  choose(pick) {
    if (this.replayed?.lines) return this.replayed.lines[this.lineAt++]
    const line = pick()
    // A dare brings inputs but no words: its ghost thinks of its own.
    if (!this.replayed) this.tape.lines.push(line)
    return line
  }
  // The one thing worth seeing again.
  spot(kind, at, weight = 0) {
    this.moment = better(this.moment, momentOf(kind, this.steps, at, weight))
  }
  // The stream cut off from outside: a second finger, a lost window, a menu.
  halt() {
    this.note('x')
    this.interruptStream()
  }
  // Splashed drops in the air, wet streaks on the wall and, for a fixture, where the water has gone.
  resetSplash() {
    this.spray = []
    this.films = []
    this.tally = { absorbed: 0, film: 0, lost: 0 }
    this.lastCrown = -1
  }
  get dogBlocked() {
    return !!this.level.dog && dogBlocks(this.level.dog, this.time)
  }
  get pestState() {
    return this.mop ? null : pestState(this.level.pest, this.time)
  }
  get pestBlocked() {
    return !!this.pestState?.active
  }
  get bossState() {
    return this.mop ? null : bossState(this.level.boss, this.time)
  }
  get shotBlock() {
    return this.timeUp
      ? 'timeUpNote'
      : this.dogBlocked
        ? 'dogWait'
        : this.bossState?.looking
          ? this.blockName
          : this.pestBlocked
            ? 'pestWait'
            : this.time < this.soaked
              ? 'soakWait'
              : ''
  }
  // Why he cannot go while he is watched: by whom, and how.
  get blockName() {
    const boss = this.level.boss
    if (boss.kind !== 'visit') return 'bossWait'
    if (boss.group === 'devs') return 'breathWait'
    return boss.group === 'flatter' || personOf(boss) === IT_MAN ? 'eavesdropWait' : 'visitWait'
  }
  interruptStream() {
    this.firing = false
    this.releasing = false
    this.burstLock = 0
    if (this.supportFired) this.supportActive = this.supportFired = false
  }
  get evaporating() {
    return this.evaporates && !this.mop && !this.ended && !this.cleared && !this.timeUp && this.spent < TANK
  }
  evaporate() {
    const loss = Math.min(1, TANK - this.spent)
    this.spent = Math.min(TANK, this.spent + loss)
    this.evaporated += loss
    if (this.spent === TANK) {
      this.interruptStream()
      this.supportActive = false
    }
  }
  get timeLeft() {
    return this.level.timeLimit ? Math.max(0, this.level.timeLimit - this.time) : null
  }
  get timeUp() {
    return !!this.level.timeLimit && !this.cleared && !this.mop && this.time >= this.level.timeLimit
  }
  get drunkLevel() {
    return this.level.drunk || 0
  }
  get drunkText() {
    return this.drunkLevel ? drunkLabel(this.drunkLevel) : ''
  }
  // The clock bubbles are read on: real seconds, so slow motion cannot stretch them.
  get talk() {
    return this.time + this.lag
  }
  // Is his bubble, or the stickman's, still being read?
  get askUp() {
    const a = this.ask
    return !!a && (this.talk < a.until || (a.kind === 'ask' && !!this.bossState?.looking))
  }
  get talking() {
    return !!this.speech.text && this.talk < this.speech.until
  }
  // Short in-stage remark: one bubble at a time, never cut short (except by a priority 4 line), and
  // small talk is skipped when it could not be read before the next question. Returns whether it spoke.
  say(category, { priority = 2, duration = 2.8, cool = 3.4, reply = false, greet = false } = {}) {
    // Nobody talks at 3 AM.
    if (this.ended || this.cleared || this.endQuote || this.silent) return false
    // One speaker at a time: while the colleagues or the snake have the floor, his remark waits.
    if (priority < 4 && this.othersSpeak) {
      if (priority >= 3) this.later = { category, priority, duration, expires: this.time + 8 }
      return false
    }
    // Where acts are dealt he only has his nerves, and no word that would still be up near one.
    if (this.cast && haunts(this.level) && category !== 'hurry' &&
      (category !== 'moodHorror' || actNear(this.level, this.time, this.motion, this.cast, 2 + SAID_FOR))) return false
    if (!reply && priority < 4 && this.talk - this.lastSay < cool) return false
    // In Starter nothing talks over the coach line; only the boss's own question and the clock do.
    if (this.starter !== undefined && priority < 4 && this.time < COACH_SECONDS) return false
    // A visitor's line is never cut; the boss's gives way to a priority 4 line only.
    if (this.askUp && (priority < 4 || this.ask.kind !== 'glance')) {
      if (priority >= 3) this.later = { category, priority, duration, expires: this.time + 8 }
      return false
    }
    if (this.talking && !(priority >= 4 && priority > this.speech.priority)) return false
    if (priority < 3 && this.speech.text && this.talk < this.speech.until + 1.5) return false
    const text = this.choose(() => pickChatter(category, this.lang, this.lineRand))
    if (!text) return false
    duration = Math.max(duration, readTime(text, this.lang))
    if (priority < 4 && !greet && this.level.boss && !this.mop && nextAsk(this.level.boss, this.time) - this.time < duration) return false
    if (this.askUp) this.ask.until = this.talk
    this.speech = { text, until: this.talk + duration, priority, started: this.talk }
    this.lastSay = this.talk
    this.emitVoice(category, text, { duration, priority })
    return true
  }
  // His question, goodbye or idead.
  asks(kind, category, least = 0) {
    // The special boss always opens with the same question.
    const text = this.choose(() => category === 'bossFinal' ? tt(this.lang, category) : pickChatter(category, this.lang, this.lineRand))
    const length = Math.max(least, readTime(text, this.lang))
    this.ask = { kind, text, started: this.talk, until: this.talk + length }
    const person = this.level.boss ? personOf(this.level.boss) : undefined
    this.emitVoice(category, text, { duration: length, priority: 3, person })
  }
  // Visit stages: the door, the question, the goodbye, and who follows Mr. Idead in.
  stepVisit() {
    const boss = this.level.boss,
      state = this.bossState,
      v = state.visit
    if (!v) return
    const person = personOf(boss),
      group = boss.group,
      role = group ? (group === 'devs' ? 'Devs' : 'Flat') : roleOf(person),
      idead = !group && person === IDEAD,
      it = !group && person === IT_MAN,
      talk = talkOf(person)
    if (this.visit?.index !== v.index) {
      // Mr. Idead brings the family on his second visit, or every other time he drops by.
      const family = idead && (this.forceFamily ?? (v.index > 0 ||
        (visitSchedule(boss).length === 1 && this.choose(() => pickFamilyTurn(this.lineRand)))))
      this.visit = { index: v.index, family, asked: false, parted: false, left: false, line: 0 }
      this.feedback('door')
      // The stickman says who it is, while he walks in.
      this.greet('greet' + role)
    }
    if (v.script) this.stepScript(v)
    if (!group && state.phase === 'stay' && !this.visit.asked) {
      this.visit.asked = true
      // Only the hurry call can still be up: it is said again after him.
      if (this.talking && this.speech.priority === 4) this.said.hurry = false
      this.speech.until = Math.min(this.speech.until, this.talk)
      if (it) {
        // He stares first. The bubble then grows a line at a time.
        this.ask = { kind: 'ask', text: '...', lines: this.choose(() => pickItSet(v.index === 0, this.lang, this.lineRand)), shown: 0,
          started: this.talk, until: this.talk + 30 }
      } else {
        this.asks('ask', this.visit.family ? 'ideadFamily' : talk.ask, 4)
      }
      if (person === SNAKE) this.feedback('hiss')
      if (person === KIND) this.encourage()
      if (person === ELDER) this.freeSupport()
    }
    const ask = this.ask
    if (ask?.lines) {
      const n = Math.min(4, Math.max(0, Math.floor((this.time - v.stop - IT_SILENCE) / IT_STEP + 1 + 1e-6)))
      if (n > ask.shown) {
        ask.shown = n
        ask.text = ask.lines.slice(0, n).join('\n')
        // Once the last line is out, the whole of it stays long enough to read.
        if (n === 4) ask.until = this.talk + readTime(ask.lines.join(' '), this.lang)
        // IT Man: emit each beat separately at exact 0.9s cadence with speaker it.7.
        this.emitVoice('itSet', ask.lines[n - 1], { speaker: 'it.7', priority: 4, id: `${this.lang}.itSet.${n}` })
      }
    }
    if (!group && this.time >= v.free && !this.visit.parted) {
      this.visit.parted = true
      if (!it) this.asks('bye', talk.bye)
      if (person === SNAKE) this.feedback('hiss')
      if (!(this.later?.priority >= 4))
        this.later = { category: talk.reply, priority: 3, duration: 0, expires: this.time + 8 }
    }
    if (state.phase === 'out' && !this.visit.left) {
      // A group says no goodbye: he has the last word once they have gone through.
      if (group) this.later = { category: group === 'devs' ? 'devsReply' : 'flatReply', priority: 3, duration: 0, expires: this.time + 8 }
      this.visit.left = true
      this.feedback('door')
    }
  }
  // The kind manager's words: steadier and less blown about, until the stage ends.
  encourage() {
    if (this.confident) return
    this.confident = true
    this.confidentAt = this.time
    this.flashEmote('smug', 2.5)
  }
  // The older colleague's help: an aim support that costs nothing. It serves the next full burst.
  freeSupport() {
    if (this.supportActive) return
    this.supportActive = true
    this.supportFired = false
    this.flashEmote('sniper', 1.6)
    this.feedback('support')
  }
  // The next line of a group's scene, when its time comes. The flatterers chirp.
  stepScript(v) {
    const next = v.script[this.visit.line]
    if (!next || this.time < next.at) return
    this.visit.line++
    if (this.talking && this.speech.priority === 4) this.said.hurry = false
    this.speech.until = Math.min(this.speech.until, this.talk)
    this.asks('line', next.key)
    Object.assign(this.ask, { by: next.by, chirp: next.key.startsWith('flat') })
    if (this.ask.chirp) this.feedback('chirp')
  }
  // Hello to whoever walks in; if something else is still being said, it follows.
  greet(category) {
    if (!this.say(category, { priority: 3, greet: true }))
      this.later = { category, priority: 3, duration: 0, expires: this.time + 6 }
  }
  // Once his bubble is gone: the question that had to wait, then the stickman's reply if still apt.
  stepTalk() {
    if (this.wantAsk && !this.talking) {
      this.wantAsk = false
      const first = !this.said.ask && this.level.boss.ask
      this.said.ask = true
      this.asks('glance', first || talkOf(personOf(this.level.boss)).glance, (this.bossState?.until || this.time) + 0.7 - this.time)
    }
    const next = this.later
    if (!next || this.askUp || this.talking || this.othersSpeak) return
    this.later = null
    const stale = this.time > next.expires || (/Block$/.test(next.category) && !this.shotBlock) ||
      (next.category === 'hurry' && this.timeLeft < 1)
    if (!stale)
      this.say(next.category, { priority: next.priority, duration: next.duration, reply: true, greet: /^greet/.test(next.category) })
  }
  // A jibe at the player's skill: once per kind per stage, well spaced, and (at priority 2) never
  // over the boss, hurry-up or intro lines.
  taunt(kind) {
    if (this.said[kind] || this.time - this.lastTaunt < TAUNT_COOLDOWN) return
    // The boss has not been announced yet: let him be.
    if (this.level.boss && !this.said.intro) return
    if (!this.say(kind, { duration: 3.2, cool: 1.4 })) return
    this.said[kind] = true
    this.lastTaunt = this.time
  }
  // ---- Cleaning phase after a revive: three passes with the mop, then the stage restarts ----------
  // `puddles` are the landings of the lost attempt. With nothing to reach, the phase ends at once.
  startMop(done = 0, puddles = [], scale = 1) {
    const entranceTime = mopEntranceTime(this.level)
    const plan = mopPlan({ ...this.level, scale }, readPuddles(puddles))
    if (!plan.order.length) done = MOP_PASSES
    this.mop = { done, cleaning: false, t: 0, complete: false, hold: 0, ...plan,
      entranceTime, entrance: this.motion && !done ? 0 : entranceTime }
    for (const pass of plan.passes.slice(0, done)) for (const t of pass.targets) mopWipe(this.mop, t, t.to)
    this.wetSpots = plan.spots.filter((spot) => spot.cleaned < 1)
    this.say('mop', { priority: 4, duration: 3.4 })
  }
  get mopReady() {
    const m = this.mop
    return !!m && m.entrance >= m.entranceTime && !m.cleaning && m.done < MOP_PASSES
  }
  mopPress() {
    const m = this.mop
    if (!this.mopReady) return false
    this.note('m')
    m.cleaning = true
    m.t = 0
    this.feedback('mop')
    return true
  }
  endMop() {
    if (!this.mop?.complete) return
    this.note('e')
    this.ticks = 0
    this.resetWatch()
    this.mop = null
    this.wetSpots = []
    this.selfStains = []
    this.lastTaunt = -99
    this.beads = []
    this.resetSplash()
    this.time = 0
    this.began = undefined
    this.speech = { text: '', until: 0, priority: 0, started: 0 }
    this.lastSay = -99
    this.ask = this.later = this.visit = null
    this.wantAsk = false
    this.asking = false
    this.confident = false
    this.resetGossip()
    this.say('revive', { priority: 4, duration: 2.6 })
  }
  stepMop() {
    const m = this.mop
    if (m.entrance < m.entranceTime) {
      m.entrance = Math.min(m.entranceTime, m.entrance + STEP)
      return
    }
    if (m.cleaning) {
      const pass = m.passes[m.done]
      const before = mopSweep(m)
      m.t += STEP
      const sweep = mopSweep(m)
      if (sweep !== null) {
        if (before === null) this.feedback('scrub')
        // The leading bristles remove the part of the puddle they cross.
        mopWipe(m, mopStroke(m).target, sweep)
        this.wetSpots = this.wetSpots.filter((spot) => spot.cleaned < 1)
      }
      if (m.t >= pass.duration) {
        for (const t of pass.targets) mopWipe(m, t, t.to)
        this.wetSpots = this.wetSpots.filter((spot) => spot.cleaned < 1)
        m.cleaning = false
        m.t = 0
        m.done++
        this.feedback('wipe')
      }
    } else if (m.done >= MOP_PASSES && !m.complete) {
      m.hold += STEP
      if (m.hold >= MOP_RETURN_TIME) m.complete = true
    }
  }
  get stamina() {
    return bladderPressure(this.spent)
  }
  get rating() {
    return stars(this.hits, this.level.goals)
  }
  get accuracy() {
    return Math.min(100, Math.floor((this.hits * 100) / TANK + 1e-6))
  }
  get buffActive() {
    return this.time < this.buffUntil
  }
  get activeSwayScale() {
    return this.evolution.swayScale * (this.buffActive ? this.swayBuff : 1) * (this.bar ? this.brews.sway : 1)
      * (this.confident ? CONFIDENT_SWAY : 1)
  }
  get activeSpeedBuff() {
    const drink = (this.buffActive ? this.speedBuff : 1) * (this.bar ? this.brews.speed : 1)
    // Reality Check: drink and physique change the driving pressure, speed goes with its square root.
    return this.level.reality ? drink * Math.sqrt(physiqueFactor(this.evolution?.bulk ?? 1)) : drink
  }
  get slowmo() {
    return this.time < this.nearUntil
  }
  get activeWindShield() {
    return (this.buffActive ? this.windShield : 1) * (this.bar ? this.brews.wind : 1) * (this.confident ? CONFIDENT_WIND : 1)
  }
  get brews() {
    return brewFactors(this.level, this.time)
  }
  get activePower() {
    const pFactor = this.stamina >= 20 ? 0.61 + 0.0039 * this.stamina : 0.34 + 0.0174 * this.stamina
    return (
      this.power *
      pFactor *
      weatherOf(this.level).speedScale *
      this.activeSpeedBuff
    )
  }
  setLang(lang) {
    const code = normalizeLang(lang)
    // The turn is over: nothing is played again from here, but the card quotes him in the new language.
    if (!this.ended) this.note('l', code)
    else if (this.endKind && code !== this.lang) this.endQuote = this.speech.text = pickSpeech(this.endKind, code)
    this.lang = code
    this.level.name = this.level.specialRule ? tt(this.lang, 'name_' + this.level.specialRule) : roomName(this.level.room, this.lang)
    this.evolution = characterLevel(this.rankPoints, this.lang)
  }
  // The stickman only speaks at the end of a stage (the win/lose quote); everything else is
  // conveyed by emotes and expressions, never by text bubbles.
  endSpeech(category) {
    this.endKind = category
    this.endQuote = this.choose(() => pickSpeech(category, this.lang, this.lineRand))
    this.ask = this.later = null
    this.wantAsk = false
    this.speech = { text: this.endQuote, until: this.talk + Math.max(6, readTime(this.endQuote, this.lang)), priority: 5, started: this.talk }
    // Defer voice until final rating resolves when a clear could still upgrade to perfect.
    if (this.ended || !this.rating) {
      this.emitVoice('speech.' + category, this.endQuote, { duration: Math.max(6, readTime(this.endQuote, this.lang)), priority: 5, speaker: 'stickman' })
    }
  }
  // Which pool the end-of-stage quote comes from. It is still one quote per stage.
  get winKind() {
    if (this.level.boss && this.level.boss.kind !== 'visit') return 'bossBeaten'
    if (this.bankHits > 0) return 'bank'
    if (this.bursts <= 1 && this.wetSpots.length <= 2) return 'perfect'
    if (this.streak >= 2) return 'streak'
    return this.spent >= TANK * 0.75 ? 'barely' : 'win'
  }
  get loseKind() {
    return this.accuracy >= this.level.goals[0] * 0.8 ? 'nearMiss' : 'lose'
  }
  flashEmote(name, duration = 1.3) {
    this.emote = name
    this.emoteUntil = this.time + duration
  }
  useSupport() {
    if (this.silent?.outcome || this.mop || this.timeUp || this.cleared || this.supports <= 0 || this.supportActive || this.ended || this.spent >= TANK) return false
    this.note('s')
    this.supports--
    this.supportActive = true
    this.supportFired = false
    this.flashEmote('sniper', 1.6)
    this.feedback('support')
    return true
  }
  get bottles() {
    return this.bottleTypes.length
  }
  get drinkInfo() {
    return this.bottles ? bottleDrink(this.rankPoints, this.bottleTypes[0], this.lang) : null
  }
  drink() {
    if (
      this.mop || this.timeUp || this.silent?.outcome ||
      this.bottles <= 0 ||
      this.ended ||
      this.cleared ||
      this.spent <= 0 ||
      this.spent >= TANK
    )
      return false
    this.note('d')
    const d = this.drinkInfo
    this.spent = Math.max(0, this.spent - (d.waterRefill || WATER_BOOST))
    this.bottleTypes.shift()
    this.lastDrink = d
    this.drinkAnim = DRINK_DURATION
    this.buffUntil = this.time + BUFF_DURATION
    this.speedBuff = d.speedBuff || 1
    this.swayBuff = d.swayBuff || 1
    this.windShield = d.windShield || 1
    this.scoreBuff = Math.max(this.scoreBuff, d.scoreBuff || 1)
    this.feedback('drink')
    return true
  }
  // A drink from the open bar, at any time while water is in play: with a full tank it only works, and with
  // an empty one it saves the turn. Null when it cannot be had.
  serve(id) {
    if (!this.bar || !Object.hasOwn(BREWS, id) || this.ended || this.cleared || this.endMood) return null
    this.note('k', id)
    const drink = pour(this.level, id, this.time)
    // Another drink may have pushed the beer out, and the room it made with it.
    this.spent = Math.max(drink.floor, Math.min(this.spent, TANK) - drink.refill)
    this.lastDrink = { id: drink.id, ...BREWS[drink.id] }
    this.drinkAnim = DRINK_DURATION
    this.feedback('drink')
    return drink
  }
  triggerAntiProbe() {
    // Probing the aim with many short bursts is punished, but sparingly: the crosswind and the bowl
    // jump only on the 3rd and 6th burst (at most MAX_SHIFTS per stage), and by a smaller amount.
    // A trial keeps still: every drop already costs score there. Where the nerves come in waves,
    // stopping and starting is how it is played.
    const legacyTrial = this.trial && this.level.trialVersion < 3
    if (legacyTrial || this.level.nerves || this.shifts >= MAX_SHIFTS || (this.bursts !== 3 && this.bursts !== 6)) return
    this.shifts++
    this.probed = true
    const roll = this.fate
    const wDir = roll() < 0.5 ? -1 : 1
    const air = this.level.reality || this.silent ? 0.3 : 1 // indoor air in m/s, and a smaller room
    const wDelta = (1.0 + roll() * 1.0) * air
    this.level.windShift = clamp((this.level.windShift || 0) + wDir * wDelta, -3.2 * air, 3.2 * air)
    if (this.level.urinal) return // it is screwed to the wall
    const xDir = roll() < 0.5 ? -1 : 1
    const xDelta = (0.2 + roll() * 0.2) * air
    let nextXShift = clamp((this.level.xShift || 0) + xDir * xDelta, -0.85 * air, 0.65 * air)
    // Never shift the bowl into a mid-room wall barrier.
    if (this.level.wall) {
      const minXShift = this.level.wall[0] + 1.15 - this.level.x
      nextXShift = Math.max(minXShift, nextXShift)
    }
    this.level.xShift = nextXShift
  }
  emit() {
    if (this.spent >= TANK || this.cooldown > 0 || this.mop || this.shotBlock) return
    const spread = Math.sin(this.spent * 0.246) * 0.65 + Math.cos(this.spent * 0.48) * 0.35
    const pressure = this.stamina
    const drop = launch(
      this.angle,
      this.power,
      pressure,
      spread,
      this.level,
      this.time,
      this.activeSwayScale,
      this.activeSpeedBuff,
    )
    let vol = 1
    if (this.level.reality) {
      // Q = v * A over the 2 ticks until the next parcel, never more than is left.
      this.exitMps = Math.hypot(drop.vx, drop.vy) * REAL_M // what the velocity chip shows
      // The short boss round starts with a smaller voided volume. Keep the
      // same pressure curve, outlet, speed cap and physical flow in mL/s.
      const mlPerUnit = this.level.boss?.sprint ? BOSS_VOLUME_ML / TANK : ML_PER_UNIT
      vol = Math.min(TANK - this.spent, (flowMlPerS(this.exitMps) * 2 * STEP) / mlPerUnit)
      drop.vol = vol
    }
    this.drops.push({ ...drop, id: this.parcels++, launchAngle: this.angle, pressure })
    if (this.shotStats) {
      const stats = this.shotStats
      if (stats.burst !== this.bursts) {
        stats.burst = this.bursts
        stats.from = this.parcels - 1
      }
      stats.volume += vol
      if (this.angle >= -5 && this.angle <= 28) stats.low++
      stats.longest = Math.max(stats.longest, this.parcels - stats.from)
    }
    if (this.parcels === 1 || (this.spent === 0 && !this.bar)) this.began = this.time
    this.lastShot = this.time
    this.spent = this.spent + vol > TANK - 1e-6 ? TANK : this.spent + vol
    if (this.burstLock > 0) this.burstLock--
    const fill = (TANK - this.spent) / TANK
    this.cooldown = this.level.reality
      ? fill >= 0.09 ? 2 : 2 + (this.parcels % 3 === 0 ? 2 : 0)
      : fill >= 0.22 ? 2 : fill >= 0.09 ? 3 : 4 + (this.spent % 3 === 0 ? 3 : 0)
    if (this.level.submerged) this.cooldown *= 2
    if (this.bar) this.cooldown *= this.brews.slow
    if (this.spent >= TANK) {
      this.firing = false
      this.releasing = false
      this.burstLock = 0
      this.supportActive = false
      this.supportFired = false
    } else if (this.releasing && this.burstLock <= 0) {
      this.firing = false
      this.releasing = false
    }
  }
  tap(on) {
    if (on || this.firing) this.note('t', on ? 1 : 0)
    if (this.accident) return // nothing he can do about it now
    if (this.cleared || this.ended || this.mop || (on && (this.silent?.outcome || this.silent?.met))) {
      this.firing = false
      this.releasing = false
      this.burstLock = 0
      return
    }
    if (on && this.shotBlock) {
      this.interruptStream()
      this.denyShot()
      return
    }
    const wasFiring = this.firing
    if (on && this.spent < TANK && !this.ended) {
      if (!wasFiring) {
        this.bursts++
        this.burstLock = this.level.minBurst || MIN_BURST
        if (this.bursts >= 2) this.triggerAntiProbe()
        // Turned right round: say so before the stream reaches his own legs.
        if (Math.abs(this.angle) > BACKWARD_DEG && !this.said.tauntAim && absurdAim(this)) this.taunt('tauntAim')
      }
      this.firing = true
      this.releasing = false
      if (this.supportActive) this.supportFired = true
      this.emit()
    } else {
      if (wasFiring && this.supportActive && this.supportFired) {
        this.supportActive = false
        this.supportFired = false
      }
      // Chilli: it does not stop when he does.
      if (this.bar && wasFiring && !this.releasing) this.burstLock = Math.max(this.burstLock, Math.round(this.brews.late * 60))
      if (wasFiring && this.burstLock > 0) {
        // Anti-probe burst lock: commit remaining drops in the current burst.
        this.releasing = true
      } else {
        this.firing = false
        this.releasing = false
      }
    }
  }
  denyShot() {
    if (this.time - (this.lastDeny ?? -9) < 0.9) return
    this.lastDeny = this.time
    this.flashEmote('shocked', 1.1)
    this.feedback('deny')
    // In front of a visitor he can only stare.
    if (!this.timeUp && !this.soaked && !(this.level.boss?.kind === 'visit' && !this.pestBlocked)) {
      const cat = this.level.boss ? 'bossBlock' : this.pestBlocked ? 'pestBlock' : 'dogBlock'
      this.say(cat, { priority: 3, duration: 2.2, cool: 2.4 })
    }
  }
  // Splash-back: drops landing on either inner lip (front or back) of the rim realistically split:
  // some deflect inward into the bowl, others mist outward. Total inward leaks stay capped at 8%.
  rimLeak(d, hit) {
    if (this.level.urinal || this.level.fixture || this.leaks >= MAX_LEAKS || hit.type !== 'rim' || (this.bar && this.level.trialVersion < 3)) return false
    const dims = dimsOf(this.level) // rel is in arcade bowl units, like the porcelain profile
    const rel = (d.x - targetX(this.level, this.time + (hit.t || 0) * STEP)) / (this.level.scale || 1) / dims.kx
    if (d.y < dims.rim + (this.level.lift || 0) - 0.03 * dims.ky || d.vy >= 0 || hit.ny < 0.35) return false
    const onFront = rel >= -0.55 && rel <= -0.4
    const onBack = rel >= 0.38 && rel <= 0.54
    if (!onFront && !onBack) return false
    const inner = onFront
      ? clamp((rel + 0.565) / 0.2, 0, 1) // 0 outer wall .. 1 front inner lip
      : clamp((0.55 - rel) / 0.17, 0, 1) // 0 outer edge .. 1 back inner lip
    const steep = clamp(-d.vy / Math.max(1, Math.hypot(d.vx, d.vy)), 0, 1)
    const chance = 0.03 + 0.08 * inner + 0.04 * steep
    return this.rand() < chance
  }
  ricochet(d, hit) {
    this.bankHits++
    this.bumperFlash[hit.bumperIndex] = this.time
    this.bumperHit[hit.bumperIndex] = { x: d.x, y: d.y, nx: hit.nx, ny: hit.ny }
    this.flashEmote('genius', 1.2)
    if (this.time - this.lastBankFeedback > 0.07) {
      this.feedback('bounce')
      this.lastBankFeedback = this.time
    }
    if (!this.motion) return
    const sparks = ['#eafcff', '#bfe9f4', '#ffffff', '#9fd6e8']
    for (let i = 0; i < 4; i++) {
      const a = Math.atan2(hit.ny, hit.nx) + (this.decor() - 0.5) * 1.4
      const v = 1.6 + this.decor() * 2.2
      this.fx.push({
        x: d.x,
        y: d.y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        color: sparks[i % sparks.length],
        life: 0.22 + this.decor() * 0.2,
        surface: 0,
        size: 1.2 + this.decor() * 1.1,
      })
    }
  }
  celebrate(d) {
    const confetti = ['#f2f4f7', '#d9b44a', '#a8b4c0', '#e6cf8b']
    for (let i = 0; i < 24; i++) {
      const a = this.decor() * Math.PI,
        v = 2 + this.decor() * 2
      this.fx.push({
        x: d.x,
        y: d.y,
        vx: Math.cos(a) * v,
        vy: 1.3 + Math.sin(a) * v,
        confetti: true,
        color: confetti[i % confetti.length],
        life: 0.5 + this.decor() * 0.42,
        size: 1.2 + this.decor() * 0.9,
      })
    }
  }
  // A parcel lands inside a fixture: what splashes flies on, the rest is caught here and now.
  catchOn(d, hit) {
    const out = fixtureSplash(this.level, d, hit, this.rand, Math.min(4, MAX_SPRAY - this.spray.length))
    for (const drop of out.drops) this.spray.push(drop)
    this.tally.absorbed += out.absorbed
    this.tally.film += out.film
    if (this.motion && hit.fix === 'wall' && out.mat.absorb < 0.8) {
      const f = levelFixture(this.level)
      addFilm(this.films, f.inner, hit.seg, hit.u, arcNear(f.inner, f.sump), out.film, out.mat)
    }
    return { ...d, vol: out.absorbed + out.film }
  }
  // The crown a steep hit throws off water.
  crown(d) {
    if (!this.motion || this.fx.length > MAX_FX || this.time - this.lastCrown < 0.07) return
    if (-d.vy < 1.6 * Math.abs(d.vx)) return
    this.lastCrown = this.time
    for (let i = 0; i < 6; i++) {
      const side = i % 2 ? 1 : -1
      this.fx.push({
        x: d.x + side * 0.03,
        y: d.y + 0.01,
        vx: side * (0.35 + this.decor() * 0.7),
        vy: (0.7 + this.decor() * 0.9) * (this.level.fixture ? 1.7 : 1), // up out of a pot
        color: i < 4 ? '#ffe27a' : '#fffbe0',
        life: 0.16 + this.decor() * 0.14,
        surface: d.y - 0.03,
        size: 0.8 + this.decor() * 0.7,
      })
    }
  }
  // Men's room: the porcelain throws a little spray back and keeps a wet streak (looks only).
  porcelainSplash(d, hit) {
    if (!this.motion || hit.seg === undefined) return
    const mat = MATERIALS.porcelain
    const run = dimsOf(this.level).porcelain[hit.run]
    addFilm(this.films, run, hit.seg, hit.u, arcNear(run, [0, 0]), d.vol ?? 1, mat)
    if (this.fx.length > MAX_FX) return
    for (const s of impact(d.vx, d.vy, hit.nx, hit.ny, mat, this.decor).drops)
      this.fx.push({
        x: d.x + hit.nx * 0.01,
        y: d.y + hit.ny * 0.01,
        vx: s.vx * 0.6,
        vy: s.vy * 0.6,
        color: '#ffe57a',
        life: 0.14 + this.decor() * 0.14,
        surface: 0,
        size: 0.6 + this.decor() * 0.5,
      })
  }
  // A 3 AM parcel lands once: it makes its noise and, inside the bowl, counts its volume once.
  silentSplash(d, hit) {
    const s = this.silent
    const zone = zoneOf(hit, d.y)
    const volume = d.vol ?? 1
    const inside = zone in NINJA
    if (!s.outcome) {
      s.landed ??= this.time
      s.noise = addNoise(s.noise, zone, volume)
      s.peak = Math.max(s.peak, s.noise)
      if (inside) {
        const was = this.rating
        this.hits = Math.min(TANK, this.hits + volume)
        s.points += NINJA[zone] * volume
        this.impact = this.time
        if (this.rating > was) this.feedback('star')
      }
      if (hit.type === 'self') {
        this.zone = hit.zone
        this.reaction = Math.max(this.reaction, 1.05)
        this.selfHits++
        if (this.selfStains.filter((z) => z === hit.zone).length < 4) this.selfStains.push(hit.zone)
      }
      if (!s.lit && s.noise >= SILENT.light) {
        s.lit = true
        this.spot('light', d)
        this.feedback('lid')
      }
      if (this.rating >= 1) s.met = true
      if (s.met || s.noise >= SILENT.alarm) this.interruptStream()
      if (s.noise >= SILENT.alarm) this.silentEnd('alarm')
      else if (hit.type === 'self') this.spot('friendly', d)
    }
    this.lastLanding = { x: d.x, y: d.y }
    if (zone === 'water') this.crown(d)
    else if (zone !== 'porcelain' && hit.type !== 'out') spill(this, d, hit)
    if (this.time - (this.lastSplash || 0) > 0.09) {
      this.feedback(zone === 'porcelain' ? 'hush' : zone === 'water' ? 'splash' : 'miss')
      this.lastSplash = this.time
    }
    if (!this.motion) return
    const loud = zone === 'porcelain' ? 1 : 4
    for (let i = 0; i < loud; i++)
      this.fx.push({ x: d.x, y: d.y + 0.01, vx: (this.decor() - 0.5) * (0.3 + loud * 0.4),
        vy: 0.3 + this.decor() * loud * 0.45, color: zone === 'porcelain' ? '#fff2a8' : zone === 'water' ? '#b9f5ff' : '#ffd95e',
        life: 0.14 + this.decor() * 0.16, surface: 0, size: 0.6 + this.decor() * 0.8 })
  }
  silentEnd(outcome) {
    const s = this.silent
    if (s.outcome) return
    s.outcome = outcome
    s.at = this.steps
    this.interruptStream()
    this.cleared = outcome === 'win'
    this.endMood = outcome === 'win' ? 'relieved' : outcome === 'alarm' ? 'shocked' : 'embarrassed'
    if (outcome === 'alarm') {
      this.spot('house')
      this.feedback('door')
    } else if (outcome === 'win') this.spot('ninja', this.lastLanding)
    else this.spotLoss()
  }
  // One unit short is said only when it is true: whole units, and one more would have done it.
  spotLoss() {
    const whole = !this.level.reality && !this.level.fixture && Number.isInteger(this.hits)
    const close = whole && stars(this.hits, this.level.goals) < 1 && stars(this.hits + 1, this.level.goals) >= 1
    this.spot(close ? 'oneDrop' : 'short', this.lastLanding)
  }
  // The end of a 3 AM step: who has won, and how long the room is left on show afterwards.
  stepSilent() {
    const s = this.silent
    if (!s.outcome) {
      const outcome = outcomeOf({ noise: s.noise, met: s.met, airborne: this.drops.length > 0,
        empty: this.spent >= TANK, timeUp: this.timeUp })
      if (outcome) this.silentEnd(outcome)
      return
    }
    s.over += STEP
    // The card waits: the family at the door (or his relief) is the punchline.
    this.ended = s.over > (s.outcome === 'alarm' ? 1.9 : 1.2)
  }
  splash(d, hit) {
    if (this.silent) return this.silentSplash(d, hit)
    if (hit.device !== undefined) this.press(hit.device)
    if (hit.nozzle) this.parry()
    if (this.level.fixture) {
      if (hit.fix) d = this.catchOn(d, hit)
      else {
        this.tally.lost += d.vol ?? 1
        // A splashed drop that got out only wets the floor.
        if (d.sec) {
          if (hit.type === 'floor') spill(this, d, hit)
          return
        }
      }
    }
    if (hit.type === 'rim' && this.rimLeak(d, hit)) {
      hit = { ...hit, type: 'water', leaked: true }
      this.leaks += d.vol ?? 1
      this.flashEmote('wink', 1)
      this.say('leak', { priority: 2, cool: 6 })
    }
    const wet = hit.type === 'water'
    // Where a bounce is asked for, water that came straight in is only a splash.
    if (wet && this.level.bank > (d.bounces || 0)) {
      this.unbanked = (this.unbanked || 0) + 1
      this.impact = this.time
      if (this.time - (this.lastSplash || 0) > 0.09) {
        this.feedback('splash')
        this.lastSplash = this.time
      }
      return this.crown(d)
    }
    if (!d.sec) this.lastLanding = { x: d.x, y: d.y }
    const isToiletSolid = hit.type === 'rim' || hit.type === 'lid' || hit.type === 'base'
    const mat = isToiletSolid ? toiletMaterial(this.level.urinal ? 'classic' : this.toilet) : null
    if (wet) {
      const old = this.rating
      this.hits = Math.min(TANK, this.hits + (d.vol ?? 1))
      if (d.launchAngle >= 68 || d.launchAngle <= 25) {
        this.scoredTricks += d.vol ?? 1
      }
      if (hit.leaked) {
        this.scoredLeaks += d.vol ?? 1
        if (!this.trickPop || this.time - this.trickPop.started > 0.8) {
          this.trickPop = { text: t(this.lang, 'popRimIn'), x: d.x, y: d.y + 0.3, started: this.time, until: this.time + 0.85 }
        }
      }
      if ((d.bounces || 0) >= 1) {
        this.scoredBankHits += d.vol ?? 1
        this.maxBouncesScored = Math.max(this.maxBouncesScored, d.bounces)
        this.spot('professor', d, d.bounces)
        if (!this.trickPop || this.time - this.trickPop.started > 0.5) {
          const label = d.bounces >= 2 ? t(this.lang, 'popBankN', { n: d.bounces }) : t(this.lang, 'popBank')
          this.trickPop = { text: label, x: d.x, y: d.y + 0.36, started: this.time, until: this.time + 1.0 }
        }
      }
      const was = this.cleanHits || 0
      this.cleanHits = hit.leaked ? 0 : was + (d.vol ?? 1)
      if (was < 24 && this.cleanHits >= 24 && this.rating === 0) this.say('accurate', { cool: 5 })
      this.impact = this.time
      if (this.rating > old) {
        this.feedback('star')
        if (this.motion) this.celebrate(d)
      }
      if (this.rating >= 1 && !this.cleared) {
        this.cleared = true
        this.clearedAt = this.time
        this.clearedSpent = this.spent
        this.drunkWin = this.drunkLevel
        this.firing = false
        this.releasing = false
        this.burstLock = 0
        this.supportActive = false
        this.supportFired = false
        this.excellent =
          this.bankHits > 0 ||
          (this.bursts <= 1 && this.wetSpots.length <= 2) ||
          this.time - (this.began || 0) < 4.5
        this.endMood = this.choose(() => pickMood(true))
        this.spot('clean', d)
        this.endSpeech(this.winKind)
        if (this.motion) this.celebrate(d)
      }
    }
    if (!wet) this.cleanHits = 0
    this.missRun = wet ? 0 : this.missRun + (d.vol ?? 1)
    if (!wet && this.level.urinal && (hit.type === 'rim' || hit.type === 'wall')) this.nearHole(d)
    if (hit.type === 'self') {
      if (this.reaction < 0.35) {
        if (this.time - (this.lastReaction ?? -1) > 0.22) {
          this.feedback(hit.zone)
          this.lastReaction = this.time
        }
        this.zone = hit.zone
        this.reaction = 1.45
      } else {
        this.reaction = Math.max(this.reaction, 1.05)
      }
      this.selfHits++
      this.spot('friendly', d, d.bounces || 0)
      // A wet patch stays on his clothes (or in his hair) for the rest of the stage.
      if (this.selfStains.filter((z) => z === hit.zone).length < 4) this.selfStains.push(hit.zone)
      this.taunt('tauntSelf')
    } else if (!wet) {
      const why =
        hit.type === 'wall' ? 'wall' : hit.type === 'lid' || hit.type === 'out' ? 'far' : 'short'
      if (this.bar) markDrop(this.level, d.x, d.y, this.time, { x: targetX(this.level, this.time), half: 0.5, y: dimsOf(this.level).rim })
      if (this.level.slick) soakFloor(this.level, d.x, d.vol ?? 1, this.time)
      const before = this.misses[why]
      this.misses[why] += d.vol ?? 1
      if (before < 24 && this.misses[why] >= 24) this.say('confused', { cool: 5 })
      // Just caught the porcelain (or, on a boss stage, the wall): slow down and look (life size only).
      const near = hit.type === 'rim' || (this.level.urinal && hit.type === 'wall')
      if (this.level.reality && near && this.time >= this.nearUntil + NEAR_MISS_GAP) {
        this.nearUntil = this.time + SLOWMO_TIME
        this.nearMiss = { x: d.x, y: d.y }
      }
    }
    if (hit.type === 'out' || d.sec) return
    if (this.level.urinal && hit.type === 'rim') this.porcelainSplash(d, hit)
    if (wet) this.crown(d)
    if (this.time - (this.lastSplash || 0) > 0.09) {
      this.feedback(wet ? 'splash' : 'miss')
      this.lastSplash = this.time
    }
    if (!wet) spill(this, d, hit, mat)
    // Inside a fixture the splashed drops are the splash; loose sparks would sit on its front wall.
    if (!this.motion || hit.fix) return
    const speed = Math.hypot(d.vx, d.vy)
    const colors = wet
      ? ['#46c4ec', '#b9f5ff', '#fff']
      : mat
        ? mat.fxColors
        : ['#ffb633', '#ffe782', '#fffac4']
    const count = mat ? Math.min(8, Math.max(3, Math.round(mat.fxCount * 0.45))) : 3
    const scatter = mat ? mat.scatter : 0.45
    const rest = mat ? mat.restitution : 0.4
    // Realistic split splash on curved inner rim lip: some droplets deflect inward to the bowl, fine mist escapes out.
    if (wet && hit.leaked) {
      const tx = targetX(this.level, this.time + (hit.t || 0) * STEP)
      const inDir = d.x <= tx ? 1 : -1
      for (let i = 0; i < 4; i++) {
        this.fx.push({
          x: d.x,
          y: d.y + 0.015,
          vx: inDir * (0.55 + this.decor() * 0.95),
          vy: 0.75 + this.decor() * 1.15,
          color: i < 2 ? '#ffd95e' : '#9eeeff',
          life: 0.22 + this.decor() * 0.16,
          surface: d.y - 0.06,
          size: 1.0 + this.decor() * 0.9,
        })
      }
      for (let i = 0; i < 2; i++) {
        this.fx.push({
          x: d.x,
          y: d.y + 0.01,
          vx: -inDir * (0.45 + this.decor() * 0.85),
          vy: 0.65 + this.decor() * 0.9,
          color: '#ffe899',
          life: 0.18 + this.decor() * 0.14,
          surface: 0,
          size: 0.75 + this.decor() * 0.6,
        })
      }
    } else if (hit.type === 'rim' && hit.ny > 0.35 && !this.level.fixture) {
      const tx = targetX(this.level, this.time + (hit.t || 0) * STEP)
      const rel = (d.x - tx) / (this.level.scale || 1)
      if (Math.abs(rel) <= 0.58) {
        const inDir = rel <= 0 ? 1 : -1
        for (let i = 0; i < 2; i++) {
          this.fx.push({
            x: d.x,
            y: d.y + 0.015,
            vx: inDir * (0.45 + this.decor() * 0.75),
            vy: 0.55 + this.decor() * 0.85,
            color: '#ffe57a',
            life: 0.2 + this.decor() * 0.14,
            surface: d.y - 0.08,
            size: 0.8 + this.decor() * 0.6,
          })
        }
      }
    }
    // Tangential momentum survives contact; material properties drive realistic bounce spread.
    const dot = d.vx * hit.nx + d.vy * hit.ny
    for (let i = 0; i < count; i++) {
      const impulse = dot * (0.1 + rest * 0.34 + this.decor() * 0.2)
      const spreadX = (this.decor() - 0.5) * (1.8 + scatter * Math.max(1.1, speed * 0.48))
      const vx = (d.vx - dot * hit.nx) * (0.16 + rest * 0.22) - impulse * hit.nx + spreadX
      const vy =
        (d.vy - dot * hit.ny) * (0.12 + rest * 0.18) -
        impulse * hit.ny +
        this.decor() * (0.85 + rest * 0.95)
      this.fx.push({
        x: d.x,
        y: d.y,
        vx,
        vy,
        color: colors[i % colors.length],
        life: 0.18 + this.decor() * (0.22 + rest * 0.14),
        surface: hit.ny ? d.y : 0,
        size: this.decor() * 1.4 + 0.6,
      })
    }
  }
  // ---- Special rules -------------------------------------------------------------------------------
  // Water on a device. It says so at once; what it sets off comes after the pause.
  press(i) {
    const event = setOff(this.level, i, this.time)
    if (!event) return
    this.feats.chains++
    this.feedback(event.act === 'dog' ? 'chirp' : 'click')
  }
  parry() {
    const { level } = this,
      { phase, n } = bidetState(level, this.time)
    if (phase !== 'warn' && phase !== 'spray') return
    if (level.knocks?.n !== n) level.knocks = { n, count: 0 }
    if (++level.knocks.count < level.bidet.need) return
    level.beaten = { n, at: this.time }
    this.feats.parries++
    this.feedback('lid')
    this.flashEmote('smug', 1.4)
  }
  stepSpecials() {
    const { level } = this
    if (this.bar) {
      const gone = stepBrew(level, this.time, STEP, this.firing, this.angle)
      // What only fitted because of the beer goes with it.
      if (gone.includes('beer') && this.spent < 0) this.spent = 0
      if (gone.length) this.feedback('click')
    }
    if (level.shake) this.stepShake()
    if (level.stagger) {
      const on = staggerState(level, this.time).phase === 'on'
      if (on && !this.lurching) this.flashEmote('dizzy', 1.2)
      this.lurching = on
    }
    if (level.bidet) this.stepBidet()
    // What the events do as they begin.
    for (const e of level.events || []) {
      if (e.begun || this.time < e.from) continue
      e.begun = true
      if (e.act === 'slip') {
        level.puddle = 0
        this.feats.slips++
        this.zone = 'leg'
        this.reaction = 1.45
        this.spot('slip')
        this.feedback('leg')
      } else if (e.act !== 'dog') this.feedback({ lid: 'lid', blow: 'quake', spray: 'splash' }[e.act])
    }
  }
  // Holding it in. Only time in which he could have gone counts, and going makes it better.
  stepShake() {
    const { level } = this
    if (this.accident) {
      if (this.time < this.accident && this.spent < TANK) {
        this.firing = true
        return
      }
      this.accident = 0
      level.spurt = false
      level.hold = 0
      this.interruptStream()
    } else if (this.firing) level.hold = Math.max(0, (level.hold || 0) - SHAKE.relief * STEP)
    else if (this.spent < TANK && !this.shotBlock) level.hold = (level.hold || 0) + STEP
    if (!(level.hold >= SHAKE.burst)) return
    level.spurt = true
    this.accident = this.time + SHAKE.spurt
    this.feats.accidents++
    this.bursts++
    this.spot('gush')
    this.flashEmote('shocked', 1.3)
    this.feedback('deny')
  }
  // The nozzle squirts whoever still stands there with his stream on.
  stepBidet() {
    const { phase, n } = bidetState(this.level, this.time)
    const was = this.nozzle || { phase: 'calm', n: -1 }
    if (phase === 'spray' && was.phase !== 'spray') this.feedback('splash')
    if (phase === 'warn' && was.phase !== 'warn') this.feedback('click')
    if (was.phase === 'spray' && phase === 'calm' && !was.hit) this.feats.dodges++
    this.nozzle = { phase, n, hit: was.n === n && was.hit }
    if (phase !== 'spray' || !this.firing || this.nozzle.hit) return
    this.nozzle.hit = true
    this.feats.soaks++
    this.soaked = this.time + 1.3
    this.zone = 'head'
    this.reaction = 1.45
    this.spot('soaked')
    this.feedback('head')
    this.interruptStream()
  }
  // A miss within a few centimetres of the drain hole is marked there.
  nearHole(d) {
    const dims = dimsOf(this.level),
      x = targetX(this.level, this.time),
      across = Math.abs(d.x - x) / (this.level.scale || 1) - dims.drain
    if (across > SO_CLOSE || Math.abs(d.y - dims.floor) > SO_CLOSE) return
    if (this.soClose && this.time < this.soClose.started + 1.2) return
    this.soClose = { x, y: dims.floor, started: this.time, until: this.time + 0.9 }
  }
  get othersSpeak() {
    return [this.whisper, this.snakeLine].some((line) => line && this.talk < line.until)
  }
  // Theirs come first: a remark of his that is up is taken down.
  hush() {
    if (this.talking && this.speech.priority < 4) this.speech.until = this.talk
  }
  // What the colleagues have to say follows how he does.
  get gossipKind() {
    if (this.snakeTalk > 0) return 'gossipSnake'
    if (!this.firing && this.time - Math.max(0, this.lastShot) >= 6) return 'gossipWait'
    return this.missRun >= 16 ? 'gossipTold' : this.cleanHits >= 24 ? 'gossipFlatter' : 'gossipPlain'
  }
  murmur() {
    this.hush()
    const text = this.choose(() => pickChatter(this.gossipKind, this.lang, this.lineRand))
    if (this.snakeTalk > 0) this.snakeTalk--
    const length = Math.min(4, readTime(text, this.lang))
    this.whisper = { text, by: this.whispers++ % this.level.gossip.who.length, started: this.talk, until: this.talk + length }
    this.nextWhisper = this.time + length + 2.5
    this.feedback('murmur')
    const whoId = this.level.gossip.who[this.whisper.by]
    this.emitVoice(this.gossipKind, text, { speaker: speakerOfRole(whoId), duration: length, priority: 2 })
  }
  stepOffice() {
    const { level } = this
    const phase = snakeState(level, this.time)?.phase || ''
    if (phase !== this.snakePhase) {
      if (phase === 'tongue' || phase === 'hood') this.feedback('hiss')
      // His own line, once his head is at the stickman's ear.
      if (phase === 'look') {
        this.hush()
        const text = this.choose(() => pickChatter('snakeAsk', this.lang, this.lineRand))
        this.snakeLine = { text, until: this.talk + 3.1 }
        this.emitVoice('snakeAsk', text, { speaker: 'snake.15', duration: 3.1, priority: 4 })
      }
      this.snakePhase = phase
    }
    if (!company(level)) return
    // While he is in they look busy; the moment he is gone they start about him.
    if (phase) {
      this.whisper = null
      this.nextWhisper = 0
      return
    }
    if (snakeGone(level, this.time) && !this.said.snakeGone) {
      this.said.snakeGone = true
      this.snakeTalk = 2
      this.murmur()
    }
    const heard = overhear(level, this.time)
    // A turn in how he does is remarked on almost at once, not at the next pause.
    const mood = this.gossipKind
    const turned = mood !== this.gossipMood && mood !== 'gossipPlain' && !this.snakeTalk && this.whisper &&
      this.talk - this.whisper.started >= 0.6
    if (turned || mood === 'gossipPlain') this.gossipMood = mood
    if (heard && heard.index !== this.heard) {
      this.heard = heard.index
      this.murmur()
    } else if (turned || (!heard && this.time >= this.nextWhisper &&
      // They let him get his words out before they go on.
      !(this.talking && (this.speech.priority >= 4 || this.talk - this.speech.started < 1.5)))) this.murmur()
    // Now and then he answers.
    if (this.hearing && !heard && this.heard % 2 === 0) this.say('gossipReply', { priority: 3, cool: 1 })
    this.hearing = heard?.phase === 'hear'
  }
  // Dog, clock and chatter, once per step while the stage is live.
  stepEvents() {
    if (this.cleared) return
    if (this.level.wetGround) wetFooting(this.level, this.time, STEP, this.firing && !this.shotBlock, this.tilt)
    if (this.level.wetGround || this.level.specialRule || this.trial?.rule) this.stepSpecials()
    if (this.level.boss?.kind === 'visit') this.stepVisit()
    else if (this.level.boss) {
      // Every time he turns round he asks about work, unless his last question is still up.
      const boss = this.bossState
      if (boss.looking && !this.asking && !this.askUp) this.wantAsk = true
      this.asking = boss.looking
    }
    this.stepTalk()
    if (this.level.gossip || this.level.snake) this.stepOffice()
    const dog = this.level.dog
    if (dog) {
      const out = dogPosition(dog, this.time) > 0.5
      if (out && !this.dogOut) this.feedback('bark')
      this.dogOut = out
    }
    if (this.level.pest) {
      const pOut = this.pestBlocked
      if (pOut && !this.pestOut) {
        this.feedback('deny')
        this.say('pestBlock', { priority: 3, duration: 2.2, cool: 2.8 })
      }
      this.pestOut = pOut
    }
    if (this.shotBlock && this.firing) {
      if (this.bossState?.looking) {
        this.feats.caught++
        this.spot('review')
      }
      this.interruptStream()
      this.denyShot()
    }
    const lvl = this.level
    if (lvl.quake) {
      const shaking = quakeState(lvl, this.time).phase === 'burst'
      if (shaking && !this.quaking) {
        this.feedback('quake')
        if (!this.said.quake) this.said.quake = this.say('quake', { cool: 2.5 })
      }
      this.quaking = shaking
    }
    if (lvl.lid) {
      const { closed } = lidState(lvl, this.time)
      if (closed !== !!this.lidShut) {
        this.feedback('lid')
        if (closed && !this.said.lid) this.said.lid = this.say('lid', { cool: 2.5 })
      }
      this.lidShut = closed
    }
    if (lvl.ghost && !this.said.ghost && ghostAlpha(lvl.ghost, this.time) > 0.7) this.said.ghost = this.say('ghost', { cool: 2.5 })
    // Hopeless aim held for about a third of a second while firing.
    if (this.firing && !this.said.tauntAim && this.ticks % 12 === 0) {
      this.aimBad = absurdAim(this) ? this.aimBad + 1 : 0
      if (this.aimBad >= 3) this.taunt('tauntAim')
    } else if (!this.firing) this.aimBad = 0
    // In the boss's men's room the greeting comes at once, so it is read before he first turns.
    if (!this.said.intro && this.time > (this.level.boss && this.level.boss.kind !== 'visit' ? 0 : 0.6)) {
      this.said.intro = true
      const hard =
        this.index >= 8 &&
        ((lvl.bumpers?.length || 0) >= 2 || lvl.rope || Math.abs(lvl.wind || 0) >= 4 || (lvl.wall && lvl.bumpers))
      if (lvl.boss && lvl.boss.kind !== 'visit') this.greet('greet' + roleOf(personOf(lvl.boss)))
      const cat = lvl.drunk >= 0.67
        ? 'drunkHeavy'
        : lvl.drunk
          ? 'drunk'
          : lvl.dog && !lvl.dog.calls
            ? 'dog'
            : lvl.boss
              ? '' // greeted above, or at the door
              : lvl.pest
                ? 'pest'
                : hard
                  ? 'hard'
                  : ''
      if (cat) this.say(cat, { priority: 3, duration: 3.6 })
    }
    if (lvl.timeLimit && !this.said.hurry && this.timeLeft < 5 && this.time > 0) {
      this.said.hurry = true
      this.say('hurry', { priority: 4, duration: 2.4 })
    }
    // The stage's mood, when he has nothing else to say.
    // In the haunted restroom nothing is funny or wistful: his small talk is all nerves.
    const mood = isHaunted(lvl) && lvl.mood ? 'horror' : lvl.mood
    if (MOOD_LINES[mood] && this.time >= (this.said.mood ?? MOOD_FIRST) && !this.talking) {
      // Tiles, pay and paper rolls are for later ages.
      if (this.say(mood !== 'horror' && isOldPlace(lvl.room) ? 'moodOld' : MOOD_LINES[mood], { priority: 1, duration: 3.4 })) this.said.mood = this.time + MOOD_EVERY
    }
    if (!this.said.low && this.spent >= 150 && this.accuracy < lvl.goals[0] * 0.7) {
      this.said.low = true
      this.say('lowWater', { priority: 2 })
    }
  }
  step() {
    if (this.ended) return
    if (!this.replayed) this.sample()
    this.steps++
    this.reaction = Math.max(0, this.reaction - STEP)
    this.drinkAnim = Math.max(0, this.drinkAnim - STEP)
    stepPose(this, STEP)
    if (this.silent) {
      // The verdict freezes the meter where it was.
      if (!this.silent.outcome) this.silent.noise = calmDown(this.silent.noise, STEP)
      if (this.firing && this.timeUp) this.interruptStream()
    } else if (this.mop) this.stepMop()
    else this.stepEvents()
    if (this.cooldown > 0) this.cooldown--
    if (this.firing) this.emit()
    if ((this.ticks + 1) % EVAPORATION_TICKS === 0 && this.evaporating) this.evaporate()
    stepLiquid(this)
    let collider = null
    const player = this.drops.length || this.spray.length
      ? (x, y, dx, dy) => (collider || (collider = bodyCollider(this)))(x, y, dx, dy)
      : null
    const windScale = this.activeWindShield
    const beams = this.level.devices?.filter((it) => it.beam)
    if (this.drops.length) this.drops = this.drops.filter((d) => {
      const { x, y } = d
      const hit = fly(d, this.level, this.time, player, windScale)
      if (beams) for (const it of beams) if (crosses(it, x, y, d.x, d.y)) this.press(this.level.devices.indexOf(it))
      if (hit?.bounced) {
        this.ricochet(d, hit)
        return true
      }
      if (hit) this.splash(d, hit)
      return !hit
    })
    if (this.level.float) this.drops = gather(this.drops, this.level.float)
    if (this.spray.length)
      this.spray = this.spray.filter((d) => {
        const hit = fly(d, this.level, this.time, player, windScale)
        if (!hit || hit.bounced) return true
        this.splash(d, hit)
        return false
      })
    if (this.films.length) stepFilms(this.films, STEP)
    if (this.fx.length) stepParticles(this.fx, STEP, G * (weatherOf(this.level).gravity || 1), this.level, this.time)
    this.time = ++this.ticks * STEP
    this.stepWatch()
    if (this.slowmo && this.motion) this.lag += STEP / SLOWMO - STEP
    if (this.silent) this.stepSilent()
    else if (this.cleared) {
      this.settle = (this.settle || 0) + STEP
      if ((!this.drops.length && !this.spray.length && this.settle > 0.72) || this.settle > 1.25) {
        this.ended = true
        // Stars earned by the drops still in flight: the result card gets a flawless-clear quote.
        if (this.rating === 3 && this.endKind !== 'perfect' && this.endKind !== 'bossBeaten') this.endSpeech('perfect')
      }
    } else if ((this.spent === TANK || this.timeUp) && !this.drops.length && !this.spray.length) {
      if (!this.endMood) {
        this.endMood = this.choose(() => pickMood(false))
        this.spotLoss()
        this.endSpeech(this.loseKind)
      }
      this.settle = (this.settle || 0) + STEP
      this.ended = this.settle > 0.88
    }
  }
}
