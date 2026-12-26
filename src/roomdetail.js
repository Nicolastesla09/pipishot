// Extra hand-drawn set dressing for the ten code-painted rooms (10-19). Each function paints onto
// the finished wall bitmap (so the floor reflection mirrors it too), once, at no per-frame cost.
// Props stand on the wall/floor seam `S` or hang from the top; sizes derive from the unit `u`.
const TAU = Math.PI * 2
const pick = (rnd, list) => list[Math.floor(rnd() * list.length) % list.length]
const spread = (rnd, w, n, margin = 0.06) => {
  const out = []
  for (let i = 0; i < n; i++) out.push(w * (margin + ((1 - 2 * margin) * (i + 0.2 + rnd() * 0.6)) / n))
  return out
}
function shadow(c, x, y, r) {
  c.fillStyle = '#00000038'
  c.beginPath()
  c.ellipse(x, y, r, r * 0.18, 0, 0, TAU)
  c.fill()
}
function rrect(c, x, y, w, h, r, fill, stroke, lw = 1) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = lw
    c.stroke()
  }
}
function glowDot(b, x, y, r, col) {
  const { c } = b
  c.fillStyle = b.radial(x, y, 0, x, y, r, col + 'cc', col + '55', col + '00')
  c.fillRect(x - r, y - r, r * 2, r * 2)
}

// 10 Circus: ring-side equipment — spoked-wheel popcorn wagon, performers' pedestals, a trunk.
function circus(b, w, S, u, rnd) {
  const { c } = b
  const wagon = w * 0.13,
    s = u * 0.1
  shadow(c, wagon, S - 2, s * 1.6)
  rrect(c, wagon - s, S - s * 2.3, s * 2, s * 1.1, 2, '#c8b89030', '#8c6c3c', 2)
  for (let i = 0; i < 60; i++) {
    c.fillStyle = pick(rnd, ['#d8c898', '#c4ac74', '#b49c68'])
    c.beginPath()
    c.arc(wagon - s * 0.85 + rnd() * s * 1.7, S - s * 1.3 - rnd() * rnd() * s * 0.55, s * 0.07, 0, TAU)
    c.fill()
  }
  rrect(c, wagon - s * 1.15, S - s * 2.55, s * 2.3, s * 0.28, 3, '#6c2428')
  rrect(c, wagon - s * 1.05, S - s * 1.2, s * 2.1, s * 0.7, 3, b.linear(wagon - s, 0, wagon + s, 0, '#4c161a', '#842c30', '#3c1014'), '#a8884c', 1.2)
  for (const k of [-0.62, 0.62]) {
    const x = wagon + k * s,
      y = S - s * 0.42
    c.strokeStyle = '#2c1c10'
    c.lineWidth = s * 0.11
    c.beginPath()
    c.arc(x, y, s * 0.4, 0, TAU)
    c.stroke()
    c.lineWidth = 1.2
    c.beginPath()
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 4
      c.moveTo(x - Math.cos(a) * s * 0.4, y - Math.sin(a) * s * 0.4)
      c.lineTo(x + Math.cos(a) * s * 0.4, y + Math.sin(a) * s * 0.4)
    }
    c.stroke()
  }
  for (const [x, r, hh] of [[w * 0.84, u * 0.085, u * 0.12], [w * 0.92, u * 0.06, u * 0.08]]) {
    shadow(c, x, S - 2, r * 1.4)
    c.fillStyle = b.linear(x - r, 0, x + r, 0, '#1c2c38', '#4c6474', '#141e28')
    c.beginPath()
    c.moveTo(x - r, S - 2)
    c.lineTo(x - r * 0.72, S - hh)
    c.lineTo(x + r * 0.72, S - hh)
    c.lineTo(x + r, S - 2)
    c.fill()
    c.fillStyle = '#a89870'
    c.beginPath()
    c.ellipse(x, S - hh, r * 0.72, r * 0.16, 0, 0, TAU)
    c.fill()
  }
}

// 11 Rooftop: AC units, vent stacks, water tank on legs, antenna with red beacon.
function rooftop(b, w, S, u, rnd) {
  const { c } = b
  for (const x of spread(rnd, w, 3)) {
    const kind = Math.floor(rnd() * 3)
    shadow(c, x, S - 1, u * 0.14)
    if (kind === 0) {
      const aw = u * 0.2,
        ah = u * 0.11
      rrect(c, x - aw / 2, S - ah, aw, ah, 3, b.linear(0, S - ah, 0, S, '#a9b2bb', '#6d7782'), '#2a3038')
      c.fillStyle = '#2a3038'
      c.beginPath()
      c.arc(x - aw * 0.18, S - ah / 2, ah * 0.36, 0, TAU)
      c.fill()
      c.strokeStyle = '#8f99a3'
      for (let i = 0; i < 4; i++) {
        c.beginPath()
        c.moveTo(x + aw * 0.05, S - ah * (0.25 + i * 0.2))
        c.lineTo(x + aw * 0.42, S - ah * (0.25 + i * 0.2))
        c.stroke()
      }
    } else if (kind === 1) {
      const tw = u * 0.14,
        th = u * 0.12
      for (const lx of [x - tw * 0.4, x + tw * 0.4]) rrect(c, lx - 2, S - th * 0.8, 4, th * 0.8, 0, '#3a3f48')
      rrect(c, x - tw / 2, S - th * 1.6, tw, th * 0.9, tw * 0.2, b.linear(x - tw / 2, 0, x + tw / 2, 0, '#8a6a48', '#c49a6a', '#6a4c30'), '#2c1c10')
      c.fillStyle = '#5a3c24'
      c.beginPath()
      c.moveTo(x - tw / 2, S - th * 1.6)
      c.lineTo(x, S - th * 1.95)
      c.lineTo(x + tw / 2, S - th * 1.6)
      c.fill()
    } else {
      const ph = u * 0.18
      rrect(c, x - 2, S - ph, 4, ph, 0, '#59616b')
      c.strokeStyle = '#59616b'
      c.lineWidth = 1.2
      for (let i = 1; i < 5; i++) {
        c.beginPath()
        c.moveTo(x - u * 0.03, S - ph * i * 0.2)
        c.lineTo(x + u * 0.03, S - ph * (i * 0.2 + 0.18))
        c.stroke()
      }
      glowDot(b, x, S - ph, u * 0.05, '#ff3a3a')
      c.fillStyle = '#ff6a6a'
      c.beginPath()
      c.arc(x, S - ph, 2.2, 0, TAU)
      c.fill()
    }
  }
}

// 12 Subway: where the tunnel mouth and the two columns stand, and the bare wall left between them.
export function subwayPlan(w, S, u) {
  const tx = w * 0.5,
    tw = Math.max(u * 0.9, 190),
    top = S * 0.2,
    colW = Math.max(u * 0.14, 30),
    cols = [w * 0.1, w * 0.9]
  const free = []
  let from = 0
  for (const [mid, half] of [[cols[0], colW / 2 + 2], [tx, tw / 2 + 5], [cols[1], colW / 2 + 2]]) {
    if (mid - half > from) free.push([from, mid - half])
    from = Math.max(from, mid + half)
  }
  if (w > from) free.push([from, w])
  return { tx, tw, top, colW, cols, free }
}

// Route map posters, benches and a bin by the platform edge, only where the wall has room for them.
function subway(b, w, S, u, rnd) {
  const { c } = b
  for (const [x0, x1] of subwayPlan(w, S, u).free) {
    const room = x1 - x0,
      x = (x0 + x1) / 2
    const pw = Math.min(u * 0.2, room - 4),
      ph = pw * 0.7,
      py = S * 0.42
    if (pw >= 20) {
      rrect(c, x - pw / 2, py, pw, ph, 3, '#d8d6cc', '#2a3a4a', 1.5)
      c.lineWidth = Math.max(1.4, pw * 0.055)
      const cols = ['#e03a3a', '#2f8be6', '#2fb36a', '#f0b020']
      for (let i = 0; i < 3; i++) {
        c.strokeStyle = cols[(i + Math.floor(rnd() * 4)) % 4]
        c.beginPath()
        c.moveTo(x - pw * 0.4, py + ph * (0.25 + i * 0.25))
        c.lineTo(x - pw * 0.1, py + ph * (0.25 + i * 0.25))
        c.lineTo(x + pw * 0.12, py + ph * (0.45 + (i % 2) * 0.1))
        c.lineTo(x + pw * 0.4, py + ph * 0.3)
        c.stroke()
      }
    }
    const bw = Math.min(u * 0.3, room - u * 0.14),
      bh = bw / 0.3
    if (bw >= u * 0.2) {
      const bx = x - u * 0.05
      shadow(c, bx, S - 1, bw * 0.55)
      for (const lx of [bx - bw * 0.42, bx + bw * 0.42]) rrect(c, lx - 2, S - bh * 0.1, 4, bh * 0.1, 0, '#2a2f36')
      rrect(c, bx - bw / 2, S - bh * 0.1, bw, bh * 0.025, 2, '#c9822a', '#4a2a0a')
      rrect(c, bx - bw / 2, S - bh * 0.19, bw, bh * 0.07, 2, '#d89a3a', '#4a2a0a')
    }
    // One bin, past the right of the mouth, at the end of its stretch of wall.
    const nw = u * 0.07,
      nx = x1 - nw * 0.7
    if (x0 > w / 2 && x1 < w && room >= u * 0.4) {
      rrect(c, nx - nw / 2, S - u * 0.12, nw, u * 0.12, 3, b.linear(nx - nw / 2, 0, nx + nw / 2, 0, '#3a8f5a', '#6fd18f', '#2a6a42'), '#123a24')
      c.fillStyle = '#123a24'
      c.fillRect(nx - u * 0.025, S - u * 0.1, u * 0.05, u * 0.012)
    }
  }
}

// 13 Spaceship: console bank with live screens, wall conduits, porthole stars.
function spaceship(b, w, S, u, rnd) {
  const { c } = b
  for (const x of spread(rnd, w, 3, 0.08)) {
    const cw = u * 0.34,
      ch = u * 0.13
    shadow(c, x, S - 1, cw * 0.6)
    rrect(c, x - cw / 2, S - ch, cw, ch, 4, b.linear(0, S - ch, 0, S, '#46546a', '#1c2433'), '#0a0f18', 1.5)
    rrect(c, x - cw * 0.44, S - ch * 1.55, cw * 0.88, ch * 0.62, 3, '#071018', '#6a7a92')
    c.strokeStyle = pick(rnd, ['#44ffd0', '#5ac8ff', '#ffb04a'])
    c.lineWidth = 1.4
    c.beginPath()
    for (let i = 0; i <= 12; i++) {
      const px = x - cw * 0.4 + (cw * 0.8 * i) / 12,
        py = S - ch * 1.24 + Math.sin(i * 1.3 + rnd() * 3) * ch * 0.16
      i ? c.lineTo(px, py) : c.moveTo(px, py)
    }
    c.stroke()
    for (let i = 0; i < 6; i++) {
      c.fillStyle = pick(rnd, ['#ff5a5a', '#5aff9a', '#ffd04a', '#5ac8ff'])
      c.beginPath()
      c.arc(x - cw * 0.38 + i * cw * 0.15, S - ch * 0.4, 2, 0, TAU)
      c.fill()
    }
  }
  c.lineWidth = u * 0.016
  for (const y of [S * 0.12, S * 0.16]) {
    c.strokeStyle = '#3a455a'
    c.beginPath()
    c.moveTo(0, y)
    c.lineTo(w, y)
    c.stroke()
    c.strokeStyle = '#8d9cb455'
    c.lineWidth = 1
    c.beginPath()
    c.moveTo(0, y - u * 0.005)
    c.lineTo(w, y - u * 0.005)
    c.stroke()
    c.lineWidth = u * 0.016
  }
}

// 14 Ice cave: icicles along the ceiling, frozen crystals and snow drifts at the base.
function ice(b, w, S, u, rnd) {
  const { c } = b
  for (let x = rnd() * u * 0.08; x < w; x += u * (0.05 + rnd() * 0.09)) {
    const len = u * (0.05 + rnd() * rnd() * 0.3),
      bw = u * (0.012 + rnd() * 0.016)
    c.fillStyle = b.linear(x - bw, 0, x + bw, 0, '#e8f9ff', '#a8dcf4', '#6cb6de')
    c.beginPath()
    c.moveTo(x - bw, 0)
    c.lineTo(x + bw, 0)
    c.lineTo(x + bw * 0.1, len)
    c.closePath()
    c.fill()
    c.fillStyle = '#ffffff99'
    c.fillRect(x - bw * 0.5, 0, 1.2, len * 0.7)
  }
  for (const x of spread(rnd, w, 4)) {
    const h = u * (0.1 + rnd() * 0.12)
    shadow(c, x, S - 1, h * 0.5)
    for (let i = -1; i <= 1; i++) {
      const hh = h * (1 - Math.abs(i) * 0.3),
        bx = x + i * h * 0.22
      c.fillStyle = b.linear(bx - h * 0.1, 0, bx + h * 0.1, 0, '#d8f6ff', '#7cc8ee', '#3f8ab8')
      c.beginPath()
      c.moveTo(bx - h * 0.1, S)
      c.lineTo(bx - h * 0.07, S - hh * 0.8)
      c.lineTo(bx, S - hh)
      c.lineTo(bx + h * 0.07, S - hh * 0.8)
      c.lineTo(bx + h * 0.1, S)
      c.closePath()
      c.fill()
      c.strokeStyle = '#ffffffaa'
      c.lineWidth = 1
      c.stroke()
    }
  }
  c.fillStyle = b.linear(0, S - u * 0.05, 0, S, '#ffffff00', '#f4fdffee')
  c.fillRect(0, S - u * 0.05, w, u * 0.05)
}

// 15 Jungle temple: hanging vines with leaves, ferns, carved glyph blocks, fireflies.
function jungle(b, w, S, u, rnd) {
  const { c } = b
  for (const x of spread(rnd, w, 7, 0.02)) {
    const len = u * (0.18 + rnd() * 0.4)
    c.strokeStyle = '#2f6a2c'
    c.lineWidth = 1.6
    c.beginPath()
    c.moveTo(x, 0)
    c.bezierCurveTo(x + u * 0.03, len * 0.3, x - u * 0.03, len * 0.6, x + u * 0.01, len)
    c.stroke()
    for (let i = 1; i < 6; i++) {
      const ly = (len * i) / 6,
        lx = x + Math.sin(i * 2.1) * u * 0.02,
        d = i % 2 ? 1 : -1
      c.fillStyle = i % 2 ? '#3e8a3a' : '#57a84a'
      c.beginPath()
      c.ellipse(lx + d * u * 0.016, ly, u * 0.022, u * 0.009, d * 0.6, 0, TAU)
      c.fill()
    }
  }
  for (const x of spread(rnd, w, 5)) {
    shadow(c, x, S - 1, u * 0.1)
    for (let i = -3; i <= 3; i++) {
      c.strokeStyle = i % 2 ? '#2f7a30' : '#4a9a3c'
      c.lineWidth = 2.2
      c.beginPath()
      c.moveTo(x, S)
      c.quadraticCurveTo(x + i * u * 0.025, S - u * 0.08, x + i * u * 0.055, S - u * (0.1 - Math.abs(i) * 0.012))
      c.stroke()
    }
  }
  for (let i = 0; i < 14; i++) glowDot(b, rnd() * w, S * (0.25 + rnd() * 0.6), u * 0.02 + rnd() * u * 0.015, '#d8ff7a')
}

// 16 Ship deck: coiled rope, barrels, a lifebuoy and crates along the rail.
function ship(b, w, S, u, rnd) {
  const { c } = b
  for (const x of spread(rnd, w, 3)) {
    const kind = Math.floor(rnd() * 3)
    shadow(c, x, S - 1, u * 0.1)
    if (kind === 0) {
      const bw = u * 0.08,
        bh = u * 0.13
      rrect(c, x - bw, S - bh, bw * 2, bh, bw * 0.5, b.linear(x - bw, 0, x + bw, 0, '#6a4524', '#b98348', '#573819'), '#2a1808')
      c.strokeStyle = '#2d3238'
      c.lineWidth = 2
      for (const f of [0.25, 0.75]) {
        c.beginPath()
        c.moveTo(x - bw, S - bh * f)
        c.lineTo(x + bw, S - bh * f)
        c.stroke()
      }
    } else if (kind === 1) {
      const cs = u * 0.12
      rrect(c, x - cs / 2, S - cs, cs, cs, 2, b.linear(0, S - cs, 0, S, '#b98348', '#8a5a2a'), '#2a1808', 1.4)
      c.strokeStyle = '#5a3a18'
      c.beginPath()
      c.moveTo(x - cs / 2, S - cs)
      c.lineTo(x + cs / 2, S)
      c.moveTo(x + cs / 2, S - cs)
      c.lineTo(x - cs / 2, S)
      c.stroke()
    } else {
      const r = u * 0.075,
        cy = S - r - u * 0.03
      c.lineWidth = r * 0.42
      c.strokeStyle = '#f2f2ee'
      c.beginPath()
      c.arc(x, cy, r, 0, TAU)
      c.stroke()
      c.strokeStyle = '#d83a2a'
      c.setLineDash([r * 0.9, r * 0.9])
      c.beginPath()
      c.arc(x, cy, r, 0, TAU)
      c.stroke()
      c.setLineDash([])
    }
  }
  c.strokeStyle = '#c9a868'
  c.lineWidth = 2
  c.beginPath()
  for (let i = 0; i < 40; i++) {
    const x = w * 0.5 + Math.cos(i * 0.9) * u * 0.08 * (1 - i / 60),
      y = S - u * 0.02 - i * 0.7
    i ? c.lineTo(x, y) : c.moveTo(x, y)
  }
  c.stroke()
}

// 17 Neon arcade: claw machine, prize tokens, light strips and a glowing floor sign.
function arcade(b, w, S, u, rnd) {
  const { c } = b
  for (const x of spread(rnd, w, 2, 0.15)) {
    const mw = u * 0.2,
      mh = u * 0.3
    shadow(c, x, S - 1, mw * 0.7)
    rrect(c, x - mw / 2, S - mh, mw, mh, 5, b.linear(0, S - mh, 0, S, '#3c2c48', '#18141e'), '#8c5c78', 1.4)
    rrect(c, x - mw * 0.4, S - mh * 0.92, mw * 0.8, mh * 0.56, 3, '#0c0820cc', '#5c8c9c', 1.2)
    for (let i = 0; i < 9; i++) {
      c.fillStyle = pick(rnd, ['#a85c78', '#b89858', '#5c90a0', '#70986c'])
      c.beginPath()
      c.arc(x - mw * 0.3 + rnd() * mw * 0.6, S - mh * 0.45 - rnd() * mh * 0.16, u * 0.016, 0, TAU)
      c.fill()
    }
    c.strokeStyle = '#d8d8ee'
    c.lineWidth = 1.4
    c.beginPath()
    c.moveTo(x, S - mh * 0.92)
    c.lineTo(x, S - mh * 0.7)
    c.stroke()
    glowDot(b, x, S - mh * 0.12, mw * 0.5, '#70385c')
  }
  c.save()
  c.globalCompositeOperation = 'lighter'
  for (const [x, col] of [[w * 0.18, '#24505c'], [w * 0.5, '#54284c'], [w * 0.82, '#584828']]) glowDot(b, x, S * 0.1, u * 0.18, col)
  c.restore()
}

// 18 Factory: cogs, pipe runs with valves, hazard-stripe crates and steam.
function factory(b, w, S, u, rnd) {
  const { c } = b
  function cog(x, y, r, teeth, col) {
    c.fillStyle = col
    c.beginPath()
    for (let i = 0; i < teeth * 2; i++) {
      const a = (i / (teeth * 2)) * TAU,
        rr = i % 2 ? r * 0.82 : r
      c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr)
    }
    c.closePath()
    c.fill()
    c.fillStyle = '#1a1d20'
    c.beginPath()
    c.arc(x, y, r * 0.3, 0, TAU)
    c.fill()
    c.strokeStyle = '#00000066'
    c.lineWidth = 1
    c.stroke()
  }
  cog(w * 0.14, S * 0.32, u * 0.1, 12, '#7a6a52')
  cog(w * 0.14 + u * 0.17, S * 0.32 + u * 0.05, u * 0.065, 8, '#5f6a72')
  cog(w * 0.84, S * 0.26, u * 0.12, 14, '#6a6258')
  const pipeY = S * 0.2
  c.fillStyle = b.linear(0, pipeY - u * 0.025, 0, pipeY + u * 0.025, '#9aa3a8', '#4a5258', '#2a3034')
  c.fillRect(0, pipeY - u * 0.025, w, u * 0.05)
  for (const x of spread(rnd, w, 4)) {
    rrect(c, x - u * 0.018, pipeY - u * 0.036, u * 0.036, u * 0.072, 2, '#3a4248')
    c.strokeStyle = '#c93a2a'
    c.lineWidth = 2.4
    c.beginPath()
    c.moveTo(x - u * 0.03, pipeY - u * 0.07)
    c.lineTo(x + u * 0.03, pipeY - u * 0.07)
    c.moveTo(x, pipeY - u * 0.036)
    c.lineTo(x, pipeY - u * 0.07)
    c.stroke()
  }
  for (const x of spread(rnd, w, 3, 0.12)) {
    const s = u * 0.12
    shadow(c, x, S - 1, s)
    rrect(c, x - s / 2, S - s, s, s, 2, '#6a7279', '#1a1d20', 1.4)
    c.save()
    c.beginPath()
    c.roundRect(x - s / 2, S - s * 0.3, s, s * 0.22, 0)
    c.clip()
    for (let i = -4; i < 8; i++) {
      c.fillStyle = i % 2 ? '#1a1d20' : '#e8b51c'
      c.beginPath()
      c.moveTo(x - s / 2 + i * s * 0.16, S - s * 0.08)
      c.lineTo(x - s / 2 + i * s * 0.16 + s * 0.16, S - s * 0.08)
      c.lineTo(x - s / 2 + i * s * 0.16 + s * 0.3, S - s * 0.3)
      c.lineTo(x - s / 2 + i * s * 0.16 + s * 0.14, S - s * 0.3)
      c.fill()
    }
    c.restore()
  }
  for (const x of [w * 0.3, w * 0.7]) {
    for (let i = 0; i < 5; i++) glowDot(b, x + Math.sin(i) * u * 0.03, pipeY - u * 0.1 - i * u * 0.05, u * (0.05 + i * 0.012), '#8c969c')
  }
}

// 19 Moon base: crater rims.
function moon(b, w, S, u, rnd) {
  const { c } = b
  for (const x of spread(rnd, w, 5, 0.04)) {
    const r = u * (0.05 + rnd() * 0.09),
      y = S - u * 0.01
    c.fillStyle = b.linear(x - r, 0, x + r, 0, '#00000044', '#00000010', '#ffffff22')
    c.beginPath()
    c.ellipse(x, y, r, r * 0.22, 0, 0, TAU)
    c.fill()
    c.strokeStyle = '#ffffff33'
    c.lineWidth = 1
    c.beginPath()
    c.ellipse(x, y, r, r * 0.22, 0, Math.PI, TAU)
    c.stroke()
  }
}

export const ROOM_DETAIL = [circus, rooftop, subway, spaceship, ice, jungle, ship, arcade, factory, moon]
