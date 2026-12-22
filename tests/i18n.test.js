import test from 'node:test'
import assert from 'node:assert/strict'
import * as i18n from '../src/i18n.js'

const { detectLang, normalizeLang, UI, LANGS, LANG_NAMES } = i18n

test('detectLang picks the first supported browser language, else English', () => {
  assert.equal(detectLang(['vi-VN', 'en-US']), 'en')
  assert.equal(detectLang(['vi-VN']), 'en')
  assert.equal(detectLang(['vi', 'es-ES']), 'es')
  assert.equal(detectLang(['fr-FR', 'es-MX', 'en']), 'es')
  assert.equal(detectLang(['en-GB']), 'en')
  assert.equal(detectLang(['de', 'ja']), 'en')
  assert.equal(detectLang([]), 'en')
})

test('menu strings exist in every language', () => {
  for (const code of LANGS) {
    for (const key of ['menu', 'settings', 'howToPlay', 'roomLabel', 'weatherLabel']) {
      assert.ok(UI[code][key], code + '.' + key)
    }
  }
})

test('English, Spanish and Chinese ship; a stored Vietnamese choice falls back to English', () => {
  assert.deepEqual(LANGS, ['en', 'es', 'zh'])
  assert.deepEqual(Object.keys(LANG_NAMES), ['en', 'es', 'zh'])
  assert.equal(normalizeLang('vi'), 'en')
  assert.equal(normalizeLang('es'), 'es')
  assert.equal(normalizeLang(undefined), 'en')
  assert.equal(UI.vi, undefined)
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

test('every EN string exists in ES and ZH', () => {
  const tables = Object.entries(i18n).filter(([, v]) => v && typeof v === 'object' && 'en' in v && !Array.isArray(v))
  assert.ok(tables.length >= 9)
  for (const [name, table] of tables) {
    if (typeof table.en === 'string') {
      for (const code of LANGS) assert.ok(table[code], name + '.' + code)
      continue
    }
    for (const code of ['es', 'zh']) same(table.en, table[code], name + '.' + code)
  }
})
