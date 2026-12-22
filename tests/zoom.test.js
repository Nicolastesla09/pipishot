import assert from 'node:assert/strict'
import test from 'node:test'
import { clampZoom, wheelZoom } from '../src/zoom.js'

test('pinch zoom factors are clamped to 60-150% in whole percents', () => {
  assert.equal(clampZoom(0.1), 0.6)
  assert.equal(clampZoom(0.6), 0.6)
  assert.equal(clampZoom(1.2345), 1.23)
  assert.equal(clampZoom(1.5), 1.5)
  assert.equal(clampZoom(9), 1.5)
})

test('one wheel notch zooms about 8%, up in and down out', () => {
  assert.equal(clampZoom(wheelZoom(1, -100)), 1.08)
  assert.equal(clampZoom(wheelZoom(1, 100)), 0.92)
  assert.equal(wheelZoom(1.23, 0), 1.23)
})

test('wheel zoom is clamped to 60-150%', () => {
  assert.equal(wheelZoom(1.5, -100), 1.5)
  assert.equal(wheelZoom(0.6, 100), 0.6)
  assert.equal(wheelZoom(1, -99999), 1.5)
})
