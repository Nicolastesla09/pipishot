// Canonical index for the 36-page / 900-line new dialogue library (Phase 04).
import { TOPICS } from './schema.js'
import { NEW_EN } from './en.js'
import { NEW_ES } from './es.js'
import { NEW_ZH } from './zh.js'
import { NEW_JA } from './ja.js'
import { NEW_PT } from './pt.js'
import { NEW_ID } from './id.js'

export { TOPICS }
export const NEW_BY_LANG = { en: NEW_EN, es: NEW_ES, zh: NEW_ZH, ja: NEW_JA, pt: NEW_PT, id: NEW_ID }
export const ALL_NEW_LINES = [...NEW_EN, ...NEW_ES, ...NEW_ZH, ...NEW_JA, ...NEW_PT, ...NEW_ID]

export function newLinesFor(lang, event = null) {
  const list = NEW_BY_LANG[lang] || NEW_EN
  return event ? list.filter((row) => row.event === event) : list
}
