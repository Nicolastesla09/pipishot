import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { localDB } from '../worker/local.js'
import { KEEP_MS } from '../worker/challenge.js'
import { stageFrameResponse } from '../worker/stage-frame.js'
import { trialOf } from '../src/trial.js'
import { playMeta } from '../src/playmeta.js'
import { PREVIEW_CARD_PATH } from '../src/scorelink.js'

const code = 's-12-3-rc0fsc-p33zccc-q2fuaf2b'
const home = 'https://pew.example'
const post = home + '/api/stage-frame?play=' + code
const photo = readFileSync(new URL('../art/challenge-scenes/p28.jpg', import.meta.url))
const upload = (body, origin = home) => new Request(post, {
  method: 'POST', body, headers: { origin, 'content-type': 'image/jpeg', 'content-length': String(body.length) },
})
const meta = frame => playMeta(new URLSearchParams({ play: code, hit: '59', scene: 'p28', frame }), home)

test('the Tower Service Walk rematch has the same target, obstacles and rules as the shared stage', () => {
  const { level } = trialOf(code)
  assert.equal(level.room, 28)
  assert.equal(level.fixture, 'tyre')
  assert.deepEqual(level.bumpers.map(b => b.kind), ['cushion'])
  assert.equal(level.wall, undefined)
  assert.equal(level.goals[0], 57)
  assert.equal(level.timeLimit, 15)
  assert.equal(meta('none').image, home + PREVIEW_CARD_PATH)
  assert.equal(meta('none').imageType, 'image/png')
  assert.ok(!meta('https://invalid.example/image').url.includes('invalid.example'))
})

test('a chat preview is isolated from ghosts, other codes and expired turns', async () => {
  const { DB } = localDB(['migrations/0002_challenges.sql'])
  const now = Date.now()
  const saved = await stageFrameResponse(upload(photo), DB, now)
  assert.equal(saved.status, 200)
  const { id } = await saved.json()
  const { image, url } = meta(id)
  assert.equal(image, post + '&id=' + id)
  assert.equal(new URL(url).searchParams.get('frame'), id)
  const read = (link = image, method = 'GET', time = now) => stageFrameResponse(new Request(link, { method }), DB, time)
  const res = await read()
  const bytes = Buffer.from(await res.arrayBuffer())
  assert.equal(res.headers.get('content-type'), 'image/jpeg')
  assert.equal(bytes.readUInt16BE(), 0xffd8)
  assert.equal(bytes.readUInt16BE(bytes.length - 2), 0xffd9)
  assert.ok(!bytes.includes('ICC_PROFILE'))
  assert.equal((await read(image, 'HEAD')).headers.get('content-length'), String(bytes.length))
  assert.equal((await read(image.replace('rc0fsc', 'rc0fsd'))).status, 404)
  assert.equal((await read(image, 'GET', now + KEEP_MS)).status, 404)
  assert.equal(DB.prepare('SELECT id FROM challenges WHERE id = ?').bind(id).first(), undefined)
})

test('invalid, cross-site and oversized photos are rejected before storage', async () => {
  const { DB } = localDB(['migrations/0002_challenges.sql'])
  const wrongSize = Buffer.from(photo)
  wrongSize[wrongSize.indexOf(Buffer.from([255, 192, 0, 17])) + 6] = 0
  for (const bytes of [Buffer.from('not an image'), wrongSize, photo.subarray(0, -2), Buffer.concat([photo, Buffer.from('extra')])])
    assert.equal((await stageFrameResponse(upload(bytes), DB)).status, 400)
  assert.equal((await stageFrameResponse(upload(photo, 'https://other.example'), DB)).status, 403)
  assert.equal((await stageFrameResponse(upload(Buffer.alloc(131073)), DB)).status, 413)
  assert.equal(DB.prepare('SELECT COUNT(*) AS n FROM challenges').first().n, 0)
})
