// The languages that come as one file each: really translated, and with the lines that were asked for.
import test from 'node:test'
import assert from 'node:assert/strict'
import { ROOM_NAMES, UI } from '../src/i18n.js'
import { REPLAY_TEXT } from '../src/replay-i18n.js'
import { TRIAL_TEXT } from '../src/trial-i18n.js'
import { SHARE_TEXT, TITLE_NAMES } from '../src/share-i18n.js'
import { CHATTER, SPEECH, VISIT } from '../src/character.js'
import { PACKS } from '../src/lang/index.js'
import { LANGS } from '../src/i18n.js'
import { Player } from '../src/replay.js'
import { trialResult } from '../src/trial.js'
import { play } from './trial-bot.js'

test('nothing in the new languages was left in English', () => {
  // Names, units and the few words that are the same in both. ("Ya ya." is good Indonesian too.)
  const alike = /^(?:pts|Lv|SR|ON|Menu|Material|Bronze|Replay|Ranking|Master|Grandmaster|Platinum|Stamina|Top|Total|s|strong|n|p|[^\p{L}])*$/u
  const bare = (s) => s.replace(/\{\w+\}/g, '')
  for (const [code, pack] of Object.entries(PACKS)) {
    const left = []
    const walk = (en, own, path) => {
      if (typeof en === 'object') return Object.keys(en).forEach((k) => walk(en[k], own[k], path + '.' + k))
      if (en === own && !alike.test(bare(en))) left.push(path + ': ' + en)
    }
    for (const [name, all] of Object.entries({ ui: UI, replay: REPLAY_TEXT, trial: TRIAL_TEXT, share: SHARE_TEXT, titles: TITLE_NAMES, rooms: ROOM_NAMES }))
      walk(all.en, pack[name], name)
    for (const lines of [CHATTER, SPEECH, VISIT])
      for (const [key, list] of Object.entries(lines.en))
        for (const line of list) if (line !== 'Ya ya.' && lines[code][key].includes(line)) left.push(key + ': ' + line)
    assert.deepEqual(left, [], code)
  }
})

test('the Vietnamese lines asked for are there, each where it belongs', () => {
  for (const line of ['Bồn cầu bên kia anh ơi.', 'Có cần bật Google Maps không?']) assert.ok(CHATTER.vi.tauntAim.includes(line), line)
  for (const line of ['Anh hỏi nhanh cái này thôi.', 'Mai đi làm sớm nha em.']) assert.ok(CHATTER.vi.bossAsk.includes(line), line)
  assert.ok(SPEECH.vi.win.includes('Mẹ đã có thể yên lòng.'))
  assert.ok(CHATTER.vi.mop.includes('Ủa rồi ai lau?'))
  assert.equal(TRIAL_TEXT.vi.bossFinal, 'Em ơi, file final_final chốt chưa?')
})

test('changing the language in the middle of a turn changes nothing but the words', () => {
  const run = (switches) => {
    const script = { 30: (g) => g.tap(true), 200: (g) => g.tap(false), 320: (g) => g.tap(true) }
    for (const [i, lang] of switches) {
      const before = script[i]
      script[i] = (g) => (before?.(g), g.setLang(lang))
    }
    return play('t-bidet', script, { prepare: (g) => ([g.angle, g.power] = [55, 60]) })
  }
  const facts = (g) => [g.steps, g.time, g.spent, g.hits, g.rating, g.stamina, JSON.stringify([g.feats, trialResult(g)])]
  const plain = run([])
  const mixed = run(LANGS.map((lang, i) => [100 + i * 60, lang]))
  assert.deepEqual(facts(mixed), facts(plain))
  // The recorded turn ends the same way, too.
  const again = new Player(mixed.tape)
  while (!again.game.ended) again.step()
  assert.deepEqual(facts(again.game), facts(mixed))
})

test('one way of writing each letter, or the same word would be drawn two ways', () => {
  for (const [code, pack] of Object.entries(PACKS)) {
    const whole = JSON.stringify([pack, CHATTER[code], SPEECH[code], VISIT[code]])
    assert.equal(whole, whole.normalize('NFC'), code)
  }
})
