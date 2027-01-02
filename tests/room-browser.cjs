// A private room between two separate browser profiles, through the real Worker on an in-memory database:
//   npm run build && node --test tests/room-browser.cjs
const test = require('node:test')
const assert = require('node:assert/strict')
const { SIZES, UPRIGHT, WIDE, aim, clash, db, dir, finish, open, press, screen, sized, spill, start, url } = require('./play.cjs')
const shot = dir('room')
const career = { seed: 145, starter: 3, run: { orderVersion: 2, round: 3, score: 700, streak: 2 } }
let LANGS, duo

test.before(async () => {
  ;({ LANGS } = await import('../src/i18n.js'))
  ;({ duo } = await import('../src/duo-i18n.js'))
  await start()
})
test.after(finish)
const text = (p) => p.locator('#panel').innerText().then((s) => s.replace(/\s+/g, ' '))
const says = (p, key, vars) => p.waitForFunction((t) => (document.querySelector('dialog[open] #panel')?.innerText || '').replace(/\s+/g, ' ').toLowerCase().includes(t.toLowerCase()), duo('en', key, vars), { timeout: 60000 }).catch(async () => assert.fail('no "' + key + '" in: ' + (await text(p).catch(() => 'nothing open'))))
const playing = (p) => p.waitForFunction(() => !document.querySelector('dialog[open]'), null, { timeout: 30000 })
const at = (p, name) => p.waitForFunction((name) => document.querySelector('dialog[open]')?.dataset.screen === name, name, { timeout: 100000 })
const hub = async (p) => {
  await p.keyboard.press('Escape')
  await press(p, 'modes')
}
const host = async (opts = {}) => {
  const p = await open('', { save: career, ...opts })
  await hub(p)
  await press(p, 'room')
  await press(p, 'room-open')
  await says(p, 'roomWait')
  await press(p, 'room-copy')
  await p.waitForFunction(() => window.copied)
  const link = (await p.evaluate(() => window.copied)).match(/http\S+/)[0]
  assert.match(link, /\?room=[a-z2-7]{6}$/)
  return [p, link.split('/').pop()]
}
const pick = async (p, code) => {
  await p.locator('.room-pick summary').click()
  await press(p, 'room-pick:' + code)
}

test('invite, play at the same time, lose the line in the middle, come back, agree, and play again', async () => {
  const [a, path] = await host()
  await shot(a, 'waiting')
  // Somebody with nothing saved, on another device, opens the link: no menu, no sign-in, no Starter.
  const b = await open(path, { opts: sized([360, 640]) })
  await says(b, 'roomHere')
  await says(a, 'roomHere')
  await pick(a, 't-bidet')
  await b.waitForFunction(() => /Toilet Revenge/.test(document.querySelector('#panel').innerText))
  await shot(b, 'guest')
  await press(b, 'room-ready')
  await says(a, 'roomTheirReady')
  await press(a, 'room-ready')
  await a.locator('.room-count').waitFor()
  await shot(a, 'count')
  await Promise.all([playing(a), playing(b)])
  const gap = await Promise.all([a, b].map((p) => p.evaluate(() => performance.timeOrigin + performance.now())))
  assert.ok(Math.abs(gap[0] - gap[1]) < 1500, 'they start together')
  // Both fire. Each sees the other's stream a moment later.
  for (const p of [a, b]) {
    await aim(p, 55, 40)
    await p.keyboard.down('Space')
  }
  await a.waitForTimeout(2500)
  assert.deepEqual(await clash(a), [])
  assert.deepEqual(await clash(b), [])
  assert.equal(await a.locator('#rival').isVisible(), true)
  assert.ok(db.prepare('SELECT upto_a FROM rooms').get().upto_a > 0, 'his inputs are on their way while he plays')
  // The line of the second one goes. He is told, and plays on to the end of his turn.
  b.down = true
  await b.locator('#line:not([hidden])').waitFor({ timeout: 15000 })
  assert.equal(await b.locator('#line').innerText(), duo('en', 'roomOffline'))
  const [line, sign] = await Promise.all(['#line', '#sign'].map((id) => b.locator(id).boundingBox()))
  assert.ok(line && sign && (line.y + line.height <= sign.y || line.x + line.width <= sign.x),
    'the room connection status stays clear of the Toilet Revenge sign at 360×640')
  await shot(b, 'offline')
  await shot(a, 'a-plays')
  const kept = db.prepare('SELECT upto_b FROM rooms').get().upto_b
  await Promise.all([at(a, 'room'), at(b, 'room')])
  for (const p of [a, b]) await p.keyboard.up('Space')
  await says(a, 'roomSent')
  await says(b, 'roomUnsent')
  await shot(b, 'unsent')
  await says(a, 'roomAway')
  assert.equal(db.prepare('SELECT upto_b FROM rooms').get().upto_b, kept)
  b.down = false
  await Promise.all([at(a, 'result'), at(b, 'result')])
  const [ra, rb] = [await text(a), await text(b)]
  await shot(a, 'result-a')
  await shot(b, 'result-b')
  const verdict = (s) => ['roomWon', 'roomLost', 'duelDraw'].find((key) => s.toLowerCase().startsWith(duo('en', key).toLowerCase()))
  const other = { roomWon: 'roomLost', roomLost: 'roomWon', duelDraw: 'duelDraw' }
  assert.equal(verdict(rb), other[verdict(ra)], ra + ' | ' + rb)
  const scores = (s) => s.match(/Score ([\d,]+) ([\d,]+)/).slice(1)
  assert.deepEqual(scores(ra), scores(rb).reverse(), 'the two devices worked out the same numbers')
  assert.deepEqual(await spill(a), [])
  assert.deepEqual(await spill(b), [])
  // Again. A reload in the middle gives the round up, and leads back to the room.
  await press(a, 'room-ready')
  await says(b, 'roomTheirReady')
  await press(b, 'room-ready')
  await Promise.all([playing(a), playing(b)])
  await aim(a, 5, 100)
  await a.keyboard.down('Space')
  await b.waitForTimeout(1000)
  await b.reload()
  await at(a, 'result')
  await a.keyboard.up('Space')
  assert.match(await text(a), new RegExp('^' + duo('en', 'roomWon'), 'i'))
  assert.match(await text(a), new RegExp(duo('en', 'roomNoTheirs')))
  await at(b, 'room')
  await says(b, 'roomNext', { name: 'Toilet Revenge' })
  // One of them goes, and the other is told.
  await press(b, 'room-leave')
  await says(a, 'roomLeft')
  await shot(a, 'left')
  await press(a, 'room-leave')
  await at(a, 'pause')
  assert.equal(new URL(a.url()).search, '')
  const run = await a.evaluate(() => JSON.parse(localStorage.getItem('pipi-duck-1')).run)
  assert.deepEqual([run.round, run.score, run.streak], [3, 700, 2], 'the campaign is as it was')
  assert.equal(await a.evaluate(() => localStorage.getItem('pipishot-modes-1')), null)
  await a.context().close()
  await b.context().close()
})

test('pausing stops one side only, and a closed round is a closed round', async () => {
  const [a, path] = await host()
  const b = await open(path)
  await pick(a, 't-bell')
  await press(b, 'room-ready')
  await says(a, 'roomTheirReady')
  await press(a, 'room-ready')
  await Promise.all([playing(a), playing(b)])
  await a.keyboard.press('Escape')
  assert.match(await text(a), new RegExp(duo('en', 'roomPause')))
  assert.equal(await a.locator('[data-action=retry]').count(), 0)
  assert.deepEqual(await spill(a), [])
  await aim(b, 5, 100)
  await b.keyboard.down('Space')
  await at(b, 'room')
  await b.keyboard.up('Space')
  // The clock of the room runs out: nobody has to wait for ever.
  db.exec('UPDATE rooms SET deadline = 1')
  await Promise.all([at(a, 'result'), at(b, 'result')])
  assert.match(await text(a), new RegExp(duo('en', 'roomNoMine')))
  await a.keyboard.press('Escape')
  await a.waitForTimeout(200)
  assert.equal(await screen(a), 'result', 'there is no going back into it')
  await a.context().close()
  await b.context().close()
})

test('wrong codes, a full room, no server, and a room out of time all say so and leave a way on', async () => {
  const [a, path] = await host()
  const b = await open(path)
  await says(b, 'roomHere')
  const c = await open(path)
  await says(c, 'err_full')
  await shot(c, 'full')
  assert.deepEqual(await spill(c), [])
  await c.locator('#roomCode').fill('zz zz-ZZ')
  await c.locator('#roomForm button').click()
  await says(c, 'err_gone')
  c.down = true
  await press(c, 'room-open')
  await says(c, 'err_offline')
  c.down = false
  await press(c, 'room-open')
  await says(c, 'roomWait')
  await c.context().close()
  db.exec('UPDATE rooms SET expires_at = 1')
  await says(a, 'err_gone')
  await says(b, 'err_gone')
  await press(a, 'modes')
  assert.equal(await screen(a), 'modes')
  assert.equal(new URL(a.url()).href, url)
  await a.context().close()
  await b.context().close()
})

test('the cards fit every size in every language', async () => {
  for (const size of SIZES)
    await Promise.all(LANGS.map(async (lang) => {
      const name = lang + '-' + size.join('x')
      const p = await open('', { opts: sized(size), save: { ...career, lang }, more: { reducedMotion: 'reduce' } })
      await hub(p)
      assert.deepEqual(await spill(p), [], 'hub ' + name)
      await press(p, 'room')
      assert.deepEqual(await spill(p), [], 'door ' + name)
      if (['es', 'zh'].includes(lang)) await shot(p, 'door-' + name)
      db.exec('DELETE FROM rooms WHERE seat_b IS NOT NULL')
      db.exec("UPDATE rooms SET source = 'x'")
      await press(p, 'room-open')
      await p.locator('.room-code').waitFor()
      await p.locator('.room-pick summary').click()
      assert.deepEqual(await spill(p), [], 'lobby ' + name)
      if (['es', 'zh'].includes(lang)) await shot(p, 'lobby-' + name)
      await p.context().close()
    }))
})
void UPRIGHT
