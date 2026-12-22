import assert from 'node:assert/strict'
import test from 'node:test'
import { clampZoom } from '../src/zoom.js'

test('pinch zoom factors are clamped to 60-150% in whole percents', () => {
  assert.equal(clampZoom(0.1), 0.6)
  assert.equal(clampZoom(0.6), 0.6)
  assert.equal(clampZoom(1.2345), 1.23)
  assert.equal(clampZoom(1.5), 1.5)
  assert.equal(clampZoom(9), 1.5)
})
