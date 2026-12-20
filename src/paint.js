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
    const p = new Path2D()
    p.ellipse(x, y, rx, ry, rotation, 0, 2 * Math.PI)
    fill(p, color, outline, width)
  }
  function box(x, y, w, h, r, color, outline, width = 1) {
    const p = new Path2D()
    p.roundRect(x, y, w, h, r)
    fill(p, color, outline, width)
  }
  return { c, fill, stroke, oval, box, linear, radial }
}
