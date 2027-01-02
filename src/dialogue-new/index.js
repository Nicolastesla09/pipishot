// Canonical index for the 18-page / 450-line new dialogue library (EN, ES, ZH).
import { TOPICS } from './schema.js'
import { NEW_EN } from './en.js'
import { NEW_ES } from './es.js'
import { NEW_ZH } from './zh.js'

export { TOPICS }
export const NEW_BY_LANG = { en: NEW_EN, es: NEW_ES, zh: NEW_ZH }
export const ALL_NEW_LINES = [...NEW_EN, ...NEW_ES, ...NEW_ZH]

export function newLinesFor(lang, event = null) {
  const list = NEW_BY_LANG[lang] || NEW_EN
  return event ? list.filter((row) => row.event === event) : list
}
