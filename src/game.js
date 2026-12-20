import { G, TANK, launch, fly, STEP, stars, weatherOf } from './physics.js'
import { bodyCollider, stepPose } from './rig.js'
import { spill, stepLiquid } from './liquid.js'
import { levelAt } from './levels.js'
import { pickMood, pickSpeech } from './character.js'
import { defaultToilet } from './toilets.js'
import { normalizeLang, roomName } from './i18n.js'
import { characterLevel } from './ranking.js'

export const BOOST = 35
export const WATER_BOOST = 70
export const DRINK_DURATION = 0.9
export const BOTTLES = 3
export const SUPPORTS = 3

export class Game {
  constructor(index, motion = true, toilet = null, opts = {}) {
    this.index = index
    this.seed = opts.seed || 0
    this.lang = normalizeLang(opts.lang)
    this.rankPoints = opts.points || 0
    this.evolution = characterLevel(this.rankPoints, this.lang)
    this.level = levelAt(index, this.seed, this.lang)
    this.toilet = toilet || defaultToilet(index)
    this.aspect = 1
    this.zone = ''
    this.reaction = this.selfHits = 0
    this.stamina = 100
    this.bottles = BOTTLES
    this.drinkAnim = 0
    this.supports = SUPPORTS
    this.supportActive = false
    this.supportFired = false
    this.cleared = false
    this.emote = ''
    this.emoteUntil = 0
    this.beads = []
    this.lastShot = -1
    this.misses = { short: 0, far: 0, wall: 0 }
    this.bankHits = 0
    this.bumperFlash = []
    this.endMood = ''
    this.endQuote = ''
    this.speech = { text: '', until: 0, priority: 0, started: 0 }
    this.lastBankFeedback = -2
    this.lastBankSpeech = -3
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
    this.say(intro, 1, 2.8, false)
  }
  get rating() {
    return stars(this.hits, this.level.goals)
  }
  get accuracy() {
    return Math.min(100, Math.floor((this.hits * 100) / TANK))
  }
  get activePower() {
    return this.power * (0.61 + 0.0039 * this.stamina) * weatherOf(this.level).speedScale
  }
  setLang(lang) {
    this.lang = normalizeLang(lang)
    this.level.name = roomName(this.level.room, this.lang)
    this.evolution = characterLevel(this.rankPoints, this.lang)
  }
  say(category, priority = 1, duration = 2.2, notify = true) {
    if (this.time < this.speech.until && priority < this.speech.priority) return
    this.speech = {
      text: pickSpeech(category, this.lang),
      until: this.time + duration,
      priority,
      started: this.time,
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
    this.say('support', 2, 1.9)
    return true
  }
  drink() {
    if (
      this.bottles <= 0 ||
      this.ended ||
      this.spent >= TANK ||
      (this.stamina >= 100 && this.spent <= 0)
    )
      return false
    this.stamina = Math.min(100, this.stamina + BOOST)
    this.spent = Math.max(0, this.spent - WATER_BOOST)
    this.bottles--
    this.drinkAnim = DRINK_DURATION
    this.feedback('drink')
    this.say('drink', 2, 1.8)
    return true
  }
  emit() {
    if (this.spent >= TANK || this.cooldown > 0) return
    const spread = Math.sin(this.spent * 0.246) * 0.65 + Math.cos(this.spent * 0.48) * 0.35
    this.drops.push({
      ...launch(
        this.angle,
        this.power,
        this.stamina,
        spread,
        this.level,
        this.time,
        this.evolution.swayScale,
      ),
      id: this.spent,
    })
    if (this.spent === 0) this.began = this.time
    this.lastShot = this.time
    const drain = (0.16 + 0.0024 * this.power) * weatherOf(this.level).staminaRate
    this.stamina = Math.max(0, this.stamina - drain)
    if (this.stamina < 28 && this.time - this.lastLowWarn > 4.5) {
      this.say('low_stamina', 1, 1.9, false)
      this.lastLowWarn = this.time
    }
    this.spent++
    this.cooldown = 2
    if (this.spent >= TANK) {
      this.firing = false
      this.supportActive = false
      this.supportFired = false
    }
  }
  tap(on) {
    if (this.cleared || this.ended) {
      this.firing = false
      return
    }
    const wasFiring = this.firing
    this.firing = on && this.spent < TANK && !this.ended
    if (this.firing) {
      if (this.supportActive) this.supportFired = true
      this.emit()
    } else if (wasFiring && this.supportActive && this.supportFired) {
      this.supportActive = false
      this.supportFired = false
    }
  }
  ricochet(d, hit) {
    this.bankHits++
    this.bumperFlash[hit.bumperIndex] = this.time
    this.flashEmote('genius', 1.2)
    if (this.time - this.lastBankFeedback > 0.07) {
      this.feedback('bounce')
      this.lastBankFeedback = this.time
    }
    if (this.time - this.lastBankSpeech > 2.4) {
      this.say('bank', 2, 1.8, false)
      this.lastBankSpeech = this.time
    }
    if (!this.motion) return
    const sparks = ['#5cf2ff', '#ffe966', '#ffffff', '#7dffb3']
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
    if (wet) {
      const old = this.rating
      this.hits++
      this.impact = this.time
      if (this.rating > old) {
        this.feedback('star')
        this.say('star', 2, 1.9, false)
        if (this.motion) this.celebrate(d)
      }
      if (this.rating >= 1 && !this.cleared) {
        this.cleared = true
        this.firing = false
        this.supportActive = false
        this.supportFired = false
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
        this.say(hit.zone, 3, 2.0, false)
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
    if (!wet) spill(this, d, hit)
    if (!this.motion) return
    const colors = wet ? ['#46c4ec', '#b9f5ff', '#fff'] : ['#ffb633', '#ffe782', '#fffac4']
    // Tangential momentum survives contact. Most of the normal velocity is lost.
    const dot = d.vx * hit.nx + d.vy * hit.ny
    for (let i = 0; i < 3; i++) {
      const impulse = dot * (0.09 + Math.random() * 0.28)
      const vx = (d.vx - dot * hit.nx) * 0.18 - impulse * hit.nx + (Math.random() - 0.5) * 3
      const vy = (d.vy - dot * hit.ny) * 0.16 - impulse * hit.ny + Math.random() * 1.25
      this.fx.push({
        x: d.x,
        y: d.y,
        vx,
        vy,
        color: colors[i],
        life: 0.18 + Math.random() * 0.24,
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
    if (!this.firing && this.spent < TANK && this.time - this.lastShot >= 0.26) {
      this.stamina = Math.min(100, this.stamina + STEP * 15 * this.evolution.staminaRegen)
    }
    if (this.cooldown > 0) this.cooldown--
    if (this.firing) this.emit()
    stepLiquid(this)
    const player = this.drops.length ? bodyCollider(this) : null
    this.drops = this.drops.filter((d) => {
      const hit = fly(d, this.level, this.time, player)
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
