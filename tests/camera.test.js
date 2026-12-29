import { test } from 'node:test'
import assert from 'node:assert/strict'
import { arcadeProjection, arenaWidth } from '../src/camera.js'
import { WIDTH } from '../src/physics.js'

test('the arena fills a standard display and leaves equal side space on ultrawide', () => {
  assert.equal(arenaWidth(390, 844), 390)
  assert.equal(arenaWidth(1280, 720), 1280)
  assert.equal(arenaWidth(2560, 1080), 1920)
})

test('the arcade projection caps ultrawide width and scales both axes together', () => {
  const standard = arcadeProjection(1920, 1080, 880)
  const wide = arcadeProjection(3440, 1080, 880)
  assert.equal(standard.x, wide.x)
  assert.equal(wide.x * WIDTH, 1920)
  const legacyAspect = (880 / 3.84) / (880 / 3.88)
  assert.equal(wide.aspect, legacyAspect)
  assert.ok(Math.abs(standard.y - wide.y) < 2)
  assert.ok(Math.abs(wide.y / wide.x - wide.aspect) < 1e-12)
})

test('the arena keeps the existing portrait projection and collision aspect', () => {
  const portrait = arcadeProjection(390, 844, 570)
  const width = 390 / (WIDTH + 1.86)
  assert.equal(portrait.x, width)
  assert.equal(portrait.y, width * 1.58)
  assert.equal(portrait.aspect, 1.58)
})
