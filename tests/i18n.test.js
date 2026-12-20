import test from 'node:test'
import assert from 'node:assert/strict'
import { detectLang, UI, LANGS } from '../src/i18n.js'

test('detectLang picks the first supported browser language, else English', () => {
  assert.equal(detectLang(['vi-VN', 'en-US']), 'vi')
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
