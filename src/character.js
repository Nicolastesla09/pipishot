import { normalizeLang } from './i18n.js'
import { createPicker } from './picker.js'
import * as en from './lines-en.js'
import * as es from './lines-es.js'
import * as zh from './lines-zh.js'

export const WIN_MOODS = [
  'ecstatic',
  'smug',
  'relieved',
  'wink',
  'champion',
  'evil_grin',
  'heart_eyes',
  'money_eyes',
  'boss',
  'zen',
]
export const LOSE_MOODS = [
  'crying',
  'angry',
  'deadpan',
  'shocked',
  'embarrassed',
  'dizzy',
  'soul_out',
  'clown',
  'frozen_statue',
  'rage_fire',
]

// Lines live in lines-<lang>.js. `SPEECH` is the end-of-stage quote (spoken once per stage);
// `CHATTER` the in-stage remarks, rate limited by the game (see Game.say).
export const SPEECH = { en: en.speech, es: es.speech, zh: zh.speech }
export const CHATTER = { en: en.chatter, es: es.chatter, zh: zh.chatter }
export const CHATTER_CATEGORIES = Object.keys(CHATTER.en)

const pick = createPicker()

// A random in-stage line of `category`, not repeated until its pool has been through.
export function pickChatter(category, lang = 'en', rand = Math.random) {
  const code = normalizeLang(lang)
  const pool = CHATTER[code][category] || CHATTER.en[category]
  return pick('chat:' + code + ':' + category, pool, rand)
}

export function pickMood(won, rand = Math.random) {
  const pool = won ? WIN_MOODS : LOSE_MOODS
  return pool[Math.floor(rand() * pool.length) % pool.length]
}

export function pickSpeech(category, lang = 'en', rand = Math.random) {
  if (typeof lang === 'function') {
    rand = lang
    lang = 'en'
  }
  const code = normalizeLang(lang)
  const name = SPEECH[code][category] ? category : 'win'
  return pick(code + ':' + name, SPEECH[code][name], rand)
}
