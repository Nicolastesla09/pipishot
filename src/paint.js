// Compact helpers for drawing layered, lit shapes in local coordinates.
export function stops(gradient, palette) {
  palette.forEach((entry, i) => {
    if (typeof entry === 'string') gradient.addColorStop(i / (palette.length - 1), entry)
    else gradient.addColorStop(...entry)
  })
  return gradient
}
export function brushes(c) {
  const linear = (x0, y0, x1, y1, ...colors) => stops(c.createLinearGradient(x0, y0, x1, y1), colors)
  const radial = (x0, y0, r0, x1, y1, r1, ...colors) =>
    stops(c.createRadialGradient(x0, y0, r0, x1, y1, r1), colors)
  function fill(path, color, outline, width = 1) {
    const p = typeof path === 'string' ? new Path2D(path) : path
    if (color) {
      c.fillStyle = color
      c.fill(p)
    }
    if (outline) {
      c.lineWidth = width
      c.strokeStyle = outline
      c.stroke(p)
    }
  }
  function stroke(path, color, width) {
    fill(path, null, color, width)
  }
  function oval(x, y, rx, ry, color, rotation = 0, outline = null, width = 1) {
    c.beginPath()
    c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rotation, 0, 2 * Math.PI)
    if (color) {
      c.fillStyle = color
      c.fill()
    }
    if (outline) {
      c.lineWidth = width
      c.strokeStyle = outline
      c.stroke()
    }
  }
  function box(x, y, w, h, r, color, outline, width = 1) {
    c.beginPath()
    c.roundRect(x, y, w, h, r)
    if (color) {
      c.fillStyle = color
      c.fill()
    }
    if (outline) {
      c.lineWidth = width
      c.strokeStyle = outline
      c.stroke()
    }
  }
  return { c, fill, stroke, oval, box, linear, radial }
}

// Tiny deterministic generator for texture detail (grain, speckle, tile tint).
export function prng(seed) {
  let s = seed | 0
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Soft ground shadow: a radial-gradient ellipse (no blur filters).
export function contact(b, x, y, w, h, strength = 0.6) {
  const { c, oval, radial } = b
  c.save()
  c.translate(x, y)
  c.scale(w, h)
  oval(
    0,
    0,
    1,
    1,
    radial(0, 0, 0, 0, 0, 1, 'rgba(19,13,9,' + strength + ')', 'rgba(23,21,14,' + strength * 0.52 + ')', '#23150500'),
  )
  c.restore()
}

// Static artwork is painted once into an offscreen canvas and then blitted every frame.
// `owner` (object) holds the cache entry; `sig`/`rev` force a repaint when they change, as do a
// device-pixel-ratio change or a scale drift above 1%. `build(sx, sy, rev)` returns the box
// {x, y, w, h} of the art relative to the anchor (ax, ay) plus `draw(brushes)` that paints it
// in anchor-relative CSS pixels. Small scale drift (zoom easing) just stretches the bitmap.
const artStore = new WeakMap()
export function stamp(c, owner, sig, rev, ax, ay, dpr, sx, sy, build) {
  let e = artStore.get(owner)
  if (
    !e ||
    e.sig !== sig ||
    e.rev !== rev ||
    e.dpr !== dpr ||
    Math.abs(sx / e.sx - 1) > 0.01 ||
    Math.abs(sy / e.sy - 1) > 0.01
  ) {
    const a = build(sx, sy, rev)
    const x = Math.floor(a.x),
      y = Math.floor(a.y),
      w = Math.ceil(a.x + a.w) - x,
      h = Math.ceil(a.y + a.h) - y
    const cv = e?.cv || document.createElement('canvas')
    cv.width = Math.max(1, Math.ceil(w * dpr))
    cv.height = Math.max(1, Math.ceil(h * dpr))
    const g = cv.getContext('2d')
    g.setTransform(dpr, 0, 0, dpr, -x * dpr, -y * dpr)
    g.lineJoin = g.lineCap = 'round'
    a.draw(brushes(g))
    e = { cv, sig, rev, dpr, sx, sy, x, y, w, h }
    artStore.set(owner, e)
  }
  c.save()
  c.translate(Math.round(ax * dpr) / dpr, Math.round(ay * dpr) / dpr)
  c.scale(sx / e.sx, sy / e.sy)
  c.drawImage(e.cv, e.x, e.y, e.w, e.h)
  c.restore()
}
