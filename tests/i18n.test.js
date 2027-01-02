import test from 'node:test'
import assert from 'node:assert/strict'
import * as i18n from '../src/i18n.js'
import { REPLAY_TEXT } from '../src/replay-i18n.js'
import { TRIAL_TEXT } from '../src/trial-i18n.js'
import { SHARE_TEXT, TITLE_NAMES } from '../src/share-i18n.js'

const { detectLang, normalizeLang, UI, LANGS, LANG_NAMES } = i18n

test('detectLang picks the first supported browser language, else English', () => {
  assert.equal(detectLang(['vi-VN']), 'en')
  assert.equal(detectLang(['vi-VN', 'ja-JP']), 'en')
  assert.equal(detectLang(['en-US', 'vi-VN']), 'en')
  assert.equal(detectLang(['pt-BR']), 'en')
  assert.equal(detectLang(['pt-PT', 'en']), 'en')
  assert.equal(detectLang(['id-ID']), 'en')
  assert.equal(detectLang(['in-ID']), 'en')
  assert.equal(detectLang(['ko', 'ja-JP']), 'en')
  assert.equal(detectLang(['ko', 'zh-CN']), 'zh')
  assert.equal(detectLang(['fr-FR', 'es-MX', 'en']), 'es')
  assert.equal(detectLang(['en-GB']), 'en')
  assert.equal(detectLang(['de', 'fr']), 'en')
  assert.equal(detectLang([]), 'en')
})

test('menu strings exist in every language', () => {
  for (const code of LANGS) {
    for (const key of ['menu', 'settings', 'howToPlay', 'roomLabel', 'weatherLabel']) {
      assert.ok(UI[code][key], code + '.' + key)
    }
  }
})

test('three languages ship and obsolete settings fall back to English', () => {
  assert.deepEqual(LANGS, ['en', 'es', 'zh'])
  assert.deepEqual(Object.keys(LANG_NAMES), LANGS)
  for (const code of LANGS) assert.equal(normalizeLang(code), code)
  assert.equal(normalizeLang('vi'), 'en')
  assert.equal(normalizeLang('pt'), 'en')
  assert.equal(normalizeLang('id'), 'en')
  assert.equal(normalizeLang('ja'), 'en')
  assert.equal(normalizeLang('fr'), 'en')
  assert.equal(normalizeLang(undefined), 'en')
  assert.equal(i18n.HTML_LANG.zh, 'zh-CN')
  assert.equal(i18n.oneDecimal(3.14, 'es'), '3,1')
  assert.equal(i18n.oneDecimal(3.14, 'zh'), '3.1')
  assert.equal(i18n.formatNumber(12345, 'es'), '12.345')
})

test('every Chinese browser locale picks zh', () => {
  for (const tag of ['zh', 'zh-CN', 'zh-TW', 'zh-HK', 'zh-Hans-SG', 'ZH-hant'])
    assert.equal(detectLang([tag, 'en-US']), 'zh', tag)
})

// Every table keyed by language: same keys as English, nothing empty, same placeholders.
const same = (en, other, path) => {
  if (Array.isArray(en)) {
    assert.ok(Array.isArray(other) && other.length === en.length && en.length > 0, path)
  }
  if (typeof en === 'object') {
    assert.deepEqual(Object.keys(other || {}).sort(), Object.keys(en).sort(), path)
    for (const key of Object.keys(en)) same(en[key], other[key], path + '.' + key)
    return
  }
  assert.ok(typeof other === 'string' && other.length > 0, path)
  const slots = (s) => [...new Set(s.match(/\{\w+\}/g) || [])].sort()
  // worldPostHelp and friends keep the English slots; popups may drop none.
  assert.deepEqual(slots(other), slots(en), path)
}

test('every EN string exists in every other language', () => {
  const tables = Object.entries({ ...i18n, REPLAY_TEXT, TRIAL_TEXT, SHARE_TEXT, TITLE_NAMES }).filter(([, v]) => v && typeof v === 'object' && 'en' in v && !Array.isArray(v))
  assert.ok(tables.length >= 9)
  for (const [name, table] of tables) {
    if (typeof table.en === 'string') {
      for (const code of LANGS) assert.ok(table[code], name + '.' + code)
      continue
    }
    for (const code of LANGS.slice(1)) same(table.en, table[code], name + '.' + code)
  }
})
