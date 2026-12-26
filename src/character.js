import { normalizeLang } from './i18n.js'
import { createPicker } from './picker.js'
import * as en from './lines-en.js'
import * as es from './lines-es.js'
import * as zh from './lines-zh.js'
import * as ja from './lines-ja.js'
import * as pt from './lines-pt.js'
import * as id from './lines-id.js'
import { OFFICE_LINES } from './officelines.js'

const LINES = { en, es, zh, ja, pt, id }
const each = (name) => Object.fromEntries(Object.entries(LINES).map(([code, lines]) => [code, lines[name]]))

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
export const SPEECH = each('speech')
export const CHATTER = each('chatter')
export const CHATTER_CATEGORIES = Object.keys(CHATTER.en)

// Lines said in the visit stages: questions, the stickman's answers, goodbyes, Mr. Idead.
export const VISIT = each('visit')
for (const [code, lines] of Object.entries(OFFICE_LINES)) Object.assign(VISIT[code], lines)

// Seconds a bubble needs: a moment to notice it, then each word (each character in Chinese and Japanese).
const PACE = { zh: 0.22, ja: 0.16 }
export function readTime(text, lang = 'en') {
  const code = normalizeLang(lang)
  const units = (PACE[code] || 0.38) * (code === 'zh' || code === 'ja'
    ? [...String(text).replace(/\s/g, '')].length
    : String(text).split(/\s+/).filter(Boolean).length)
  return Math.min(6.5, Math.max(3.2, 1 + units))
}

const pick = createPicker()

// The IT man's four lines, as one string with | between them: the famous set first, then the others.
export function pickItSet(first, lang = 'en', rand = Math.random) {
  const code = normalizeLang(lang)
  const sets = VISIT[code].itSet
  return (first ? sets[0] : pick('it:' + code, sets.slice(1), rand)).split('|')
}

// Whether Mr. Idead brings the family this time: every other visit.
export const pickFamilyTurn = (rand = Math.random) => pick('idead:family', [false, true], rand)

// A random in-stage line of `category`, not repeated until its pool has been through.
export function pickChatter(category, lang = 'en', rand = Math.random) {
  const code = normalizeLang(lang)
  const pool = CHATTER[code][category] || VISIT[code][category] || CHATTER.en[category]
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
