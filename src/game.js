import { G, TANK, launch, fly, STEP, stars, weatherOf, clamp } from './physics.js'
import { bodyCollider, stepPose } from './rig.js'
import { spill, stepLiquid } from './liquid.js'
import { levelAt } from './levels.js'
import { pickMood, pickSpeech } from './character.js'
import { defaultToilet, toiletMaterial } from './toilets.js'
import { normalizeLang, roomName } from './i18n.js'
import { characterLevel, characterDrink, MAX_ITEMS, START_ITEMS } from './ranking.js'

export const BOOST = 35
export const WATER_BOOST = 70
export const DRINK_DURATION = 0.9
export const BUFF_DURATION = 5.5
export const BOTTLES = START_ITEMS
export const SUPPORTS = START_ITEMS
export const MIN_BURST = 10
const SPEECH_COOLDOWN = 7
const PRIORITY_GAP = 4
export { MAX_ITEMS }

export class Game {
  constructor(index, motion = true, toilet = null, opts = {}) {
    this.index = index
    this.seed = opts.seed || 0
    this.lang = normalizeLang(opts.lang)
    this.rankPoints = opts.points || 0
    this.evolution = characterLevel(this.rankPoints, this.lang)
    this.drinkInfo = characterDrink(this.rankPoints, this.lang)
    this.level = { ...levelAt(index, this.seed, this.lang), windShift: 0, xShift: 0 }
    this.toilet = toilet || defaultToilet(index)
    this.aspect = 1
    this.zone = ''
    this.reaction = this.selfHits = 0
    this.stamina = 100
    this.bottles = Number.isInteger(opts.bottles) ? clamp(opts.bottles, 0, MAX_ITEMS) : BOTTLES
    this.drinkAnim = 0
    this.buffUntil = 0
    this.speedBuff = 1
    this.swayBuff = 1
    this.windShield = 1
    this.scoreBuff = 1
    this.supports = Number.isInteger(opts.supports) ? clamp(opts.supports, 0, MAX_ITEMS) : SUPPORTS
    this.supportActive = false
    this.supportFired = false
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
    this.bumperFlash = []
    this.bumperHit = []
    this.endMood = ''
    this.endQuote = ''
    this.speech = { text: '', until: 0, priority: 0, started: 0 }
    this.lastBankFeedback = -2
    this.lineEnd = -99
    this.lastPriorityLine = -99
    this.lastLowWarn = -5
    this.angle = 48
    this.tilt = this.angle
    this.kick = this.kickSpeed = 0
    this.wetSpots = []
    this.impact = -1
    this.power = 68
    this.motion = motion
    this.time = 0
    this.spent = 0
    this.hits = 0
    this.firing = false
    this.ended = false
    this.drops = []
    this.fx = []
    this.cooldown = 0
    this.feedback = () => {}
    const weather = this.level.weather || 'calm'
    const intro = this.level.bumpers?.length && weather === 'calm' ? 'start_bank' : 'start_' + weather
    // The character stays quiet by default: intro only on the very first stage, or sometimes.
    this.say(intro, 1, 2.0, false, index === 0 ? 1 : 0.25)
  }
  get rating() {
    return stars(this.hits, this.level.goals)
  }
  get accuracy() {
    return Math.min(100, Math.floor((this.hits * 100) / TANK))
  }
  get buffActive() {
    return this.time < this.buffUntil
  }
  get activeSwayScale() {
    return this.evolution.swayScale * (this.buffActive ? this.swayBuff : 1)
  }
  get activeSpeedBuff() {
    return this.buffActive ? this.speedBuff : 1
  }
  get activeWindShield() {
    return this.buffActive ? this.windShield : 1
  }
  get activePower() {
    return (
      this.power *
      (0.61 + 0.0039 * this.stamina) *
      weatherOf(this.level).speedScale *
      this.activeSpeedBuff
    )
  }
  setLang(lang) {
    this.lang = normalizeLang(lang)
    this.level.name = roomName(this.level.room, this.lang)
    this.evolution = characterLevel(this.rankPoints, this.lang)
    this.drinkInfo = characterDrink(this.rankPoints, this.lang)
  }
  // Speech is cosmetic. Non-end lines respect a global cooldown measured from the end of the
  // previous line; priority-3 lines (self hits, probe) bypass it but are limited to one per 4 s.
  say(category, priority = 1, duration = 1.8, notify = true, chance = 1) {
    if (priority < 5) {
      if (priority >= 3) {
        if (this.time - this.lastPriorityLine < PRIORITY_GAP) return
      } else if (this.time - this.lineEnd < SPEECH_COOLDOWN) return
      if (chance < 1 && Math.random() >= chance) return
    }
    if (this.time < this.speech.until && priority < this.speech.priority) return
    this.speech = {
      text: pickSpeech(category, this.lang),
      until: this.time + duration,
      priority,
      started: this.time,
    }
    if (priority < 5) {
      this.lineEnd = this.speech.until
      if (priority >= 3) this.lastPriorityLine = this.time
    }
    if (notify && priority >= 2) this.feedback('talk')
  }
  flashEmote(name, duration = 1.3) {
    this.emote = name
    this.emoteUntil = this.time + duration
  }
  useSupport() {
    if (this.supports <= 0 || this.supportActive || this.ended || this.spent >= TANK) return false
    this.supports--
    this.supportActive = true
    this.supportFired = false
    this.flashEmote('sniper', 1.6)
    this.feedback('support')
    this.say('support', 2, 1.8)
    return true
  }
  drink() {
    if (
      this.bottles <= 0 ||
      this.ended ||
      this.cleared ||
      this.spent <= 0 ||
      this.spent >= TANK
    )
      return false
    const d = this.drinkInfo
    this.spent = Math.max(0, this.spent - (d.waterRefill || WATER_BOOST))
    this.bottles--
    this.drinkAnim = DRINK_DURATION
    this.buffUntil = this.time + BUFF_DURATION
    this.speedBuff = d.speedBuff || 1
    this.swayBuff = d.swayBuff || 1
    this.windShield = d.windShield || 1
    this.scoreBuff = Math.max(this.scoreBuff, d.scoreBuff || 1)
    this.feedback('drink')
    this.say('drink', 2, 1.7)
    return true
  }
  triggerAntiProbe() {
    this.probed = true
    // Shift crosswind and nudge bowl position deterministically-yet-unpredictably.
    const wDir = Math.random() < 0.5 ? -1 : 1
    const wDelta = 1.4 + Math.random() * 1.4
    this.level.windShift = clamp((this.level.windShift || 0) + wDir * wDelta, -3.2, 3.2)
    const xDir = Math.random() < 0.5 ? -1 : 1
    const xDelta = 0.28 + Math.random() * 0.27
    let nextXShift = clamp((this.level.xShift || 0) + xDir * xDelta, -0.85, 0.65)
    // Never shift the bowl into a mid-room wall barrier.
    if (this.level.wall) {
      const minXShift = this.level.wall[0] + 1.15 - this.level.x
      nextXShift = Math.max(minXShift, nextXShift)
    }
    this.level.xShift = nextXShift
    this.say('probe', 3, 2.0)
    this.feedback('probe')
  }
  emit() {
    if (this.spent >= TANK || this.cooldown > 0) return
    const spread = Math.sin(this.spent * 0.246) * 0.65 + Math.cos(this.spent * 0.48) * 0.35
    this.drops.push({
      ...launch(
        this.angle,
        this.power,
        100,
        spread,
        this.level,
        this.time,
        this.activeSwayScale,
        this.activeSpeedBuff,
      ),
      id: this.spent,
    })
    if (this.spent === 0) this.began = this.time
    this.lastShot = this.time
    this.spent++
    if (this.burstLock > 0) this.burstLock--
    this.cooldown = 2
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
    if (this.cleared || this.ended) {
      this.firing = false
      this.releasing = false
      this.burstLock = 0
      return
    }
    const wasFiring = this.firing
    if (on && this.spent < TANK && !this.ended) {
      if (!wasFiring) {
        this.bursts++
        this.burstLock = MIN_BURST
        if (this.bursts >= 2) this.triggerAntiProbe()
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
      if (wasFiring && this.burstLock > 0) {
        // Anti-probe burst lock: commit remaining drops in the current burst.
        this.releasing = true
      } else {
        this.firing = false
        this.releasing = false
      }
    }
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
    this.say('bank', 2, 1.6, false, 0.3)
    if (!this.motion) return
    const sparks = ['#eafcff', '#bfe9f4', '#ffffff', '#9fd6e8']
    for (let i = 0; i < 4; i++) {
      const a = Math.atan2(hit.ny, hit.nx) + (Math.random() - 0.5) * 1.4
      const v = 1.6 + Math.random() * 2.2
      this.fx.push({
        x: d.x,
        y: d.y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        color: sparks[i % sparks.length],
        life: 0.22 + Math.random() * 0.2,
        surface: 0,
        size: 1.2 + Math.random() * 1.1,
      })
    }
  }
  celebrate(d) {
    const confetti = ['#ff536b', '#22ecff', '#ffd530', '#fff', '#b0fc52']
    for (let i = 0; i < 28; i++) {
      const a = Math.random() * Math.PI,
        v = 2 + Math.random() * 2
      this.fx.push({
        x: d.x,
        y: d.y,
        vx: Math.cos(a) * v,
        vy: 1.3 + Math.sin(a) * v,
        confetti: true,
        color: confetti[i % confetti.length],
        life: 0.55 + Math.random() * 0.46,
        size: 1.5 + Math.random(),
      })
    }
  }
  splash(d, hit) {
    const wet = hit.type === 'water'
    const isToiletSolid = hit.type === 'rim' || hit.type === 'lid' || hit.type === 'base'
    const mat = isToiletSolid ? toiletMaterial(this.toilet) : null
    if (wet) {
      const old = this.rating
      this.hits++
      this.impact = this.time
      if (this.rating > old) {
        this.feedback('star')
        this.say('star', 2, 1.8, false, 0.3)
        if (this.motion) this.celebrate(d)
      }
      if (this.rating >= 1 && !this.cleared) {
        this.cleared = true
        this.firing = false
        this.releasing = false
        this.burstLock = 0
        this.supportActive = false
        this.supportFired = false
        this.excellent =
          this.bankHits > 0 ||
          (this.bursts <= 1 && this.wetSpots.length <= 2) ||
          this.time - (this.began || 0) < 4.5
        this.endMood = pickMood(true)
        this.endQuote = pickSpeech('win', this.lang)
        this.speech = {
          text: this.endQuote,
          until: this.time + 6,
          priority: 5,
          started: this.time,
        }
        if (this.motion) this.celebrate(d)
      }
    }
    if (hit.type === 'self') {
      if (this.reaction < 0.25 || this.zone !== hit.zone) {
        if (this.time - (this.lastReaction ?? -1) > 0.22) {
          this.feedback(hit.zone)
          this.lastReaction = this.time
        }
        this.reaction = 1.04
        this.say(hit.zone, 3, 1.8, false)
      } else this.reaction = Math.max(this.reaction, 0.83)
      this.zone = hit.zone
      this.selfHits++
    } else if (!wet) {
      const why =
        hit.type === 'wall' ? 'wall' : hit.type === 'lid' || hit.type === 'out' ? 'far' : 'short'
      this.misses[why]++
    }
    if (hit.type === 'out') return
    if (this.time - (this.lastSplash || 0) > 0.09) {
      this.feedback(wet ? 'splash' : 'miss')
      this.lastSplash = this.time
    }
    if (!wet) spill(this, d, hit, mat)
    if (!this.motion) return
    const speed = Math.hypot(d.vx, d.vy)
    const colors = wet
      ? ['#46c4ec', '#b9f5ff', '#fff']
      : mat
        ? mat.fxColors
        : ['#ffb633', '#ffe782', '#fffac4']
    const count = mat ? Math.min(8, Math.max(3, Math.round(mat.fxCount * 0.45))) : 3
    const scatter = mat ? mat.scatter : 0.45
    const rest = mat ? mat.restitution : 0.4
    // Tangential momentum survives contact; material properties drive bounce spread.
    const dot = d.vx * hit.nx + d.vy * hit.ny
    for (let i = 0; i < count; i++) {
      const impulse = dot * (0.12 + rest * 0.45 + Math.random() * 0.28)
      const spreadX = (Math.random() - 0.5) * (2.6 + scatter * Math.max(1.5, speed * 0.65))
      const vx = (d.vx - dot * hit.nx) * (0.18 + rest * 0.25) - impulse * hit.nx + spreadX
      const vy =
        (d.vy - dot * hit.ny) * (0.16 + rest * 0.22) -
        impulse * hit.ny +
        Math.random() * (1.1 + rest * 1.4)
      this.fx.push({
        x: d.x,
        y: d.y,
        vx,
        vy,
        color: colors[i % colors.length],
        life: 0.18 + Math.random() * (0.24 + rest * 0.16),
        surface: hit.ny ? d.y : 0,
        size: Math.random() * 1.6 + 0.6,
      })
    }
  }
  step() {
    if (this.ended) return
    this.reaction = Math.max(0, this.reaction - STEP)
    this.drinkAnim = Math.max(0, this.drinkAnim - STEP)
    stepPose(this, STEP)
    if (this.cooldown > 0) this.cooldown--
    if (this.firing) this.emit()
    stepLiquid(this)
    const player = this.drops.length ? bodyCollider(this) : null
    const windScale = this.activeWindShield
    this.drops = this.drops.filter((d) => {
      const hit = fly(d, this.level, this.time, player, windScale)
      if (hit?.bounced) {
        this.ricochet(d, hit)
        return true
      }
      if (hit) this.splash(d, hit)
      return !hit
    })
    this.fx = this.fx.filter((d) => {
      d.x += d.vx * STEP
      d.y += d.vy * STEP
      d.vy -= G * STEP
      d.life -= STEP
      return d.life > 0 && d.y > (d.surface || 0)
    })
    this.time += STEP
    if (this.cleared) {
      this.settle = (this.settle || 0) + STEP
      if ((!this.drops.length && this.settle > 0.72) || this.settle > 1.25) {
        this.ended = true
      }
    } else if (this.spent === TANK && !this.drops.length) {
      if (!this.endMood) {
        this.endMood = pickMood(false)
        this.endQuote = pickSpeech('lose', this.lang)
        this.speech = {
          text: this.endQuote,
          until: this.time + 6,
          priority: 5,
          started: this.time,
        }
      }
      this.settle = (this.settle || 0) + STEP
      this.ended = this.settle > 0.88
    }
  }
}
