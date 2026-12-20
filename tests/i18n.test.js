import test from 'node:test'
import assert from 'node:assert/strict'
import { detectLang, normalizeLang, UI, LANGS, LANG_NAMES } from '../src/i18n.js'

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

test('only English and Spanish ship; a stored Vietnamese choice falls back to English', () => {
  assert.deepEqual(LANGS, ['en', 'es'])
  assert.deepEqual(Object.keys(LANG_NAMES), ['en', 'es'])
  assert.equal(normalizeLang('vi'), 'en')
  assert.equal(normalizeLang('es'), 'es')
  assert.equal(normalizeLang(undefined), 'en')
  assert.equal(UI.vi, undefined)
})
