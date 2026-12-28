import { ashAt } from './wild.js'

const ink = '#121a2b'
const frac = x => x - Math.floor(x)
const gear = {
  desert: ['#ffe698', '#bd7141', '#71442c'], winter: ['#ff8983', '#bf274d', '#592646'],
  rain: ['#ffed86', '#ffb411', '#995009'], hardhat: ['#ffdf64', '#ff7827', '#9b3313'],
  climb: ['#abffcf', '#1ca696', '#115768'], space: ['#ffffff', '#b8dbea', '#54678e'],
  dive: ['#44e3ed', '#1971a7', '#0c2549'],
}

export function jacket(b, p) {
  const [sx, sy] = p.shoulders, [hx, hy] = p.hip
  const colors = gear[p.outfit]
  const path = 'M' + sx + ' ' + sy + 'L' + hx + ' ' + hy
  b.stroke(path, ink, 26)
  b.stroke(path, b.linear(sx - 10, sy, sx + 10, sy, ...colors), 22)
  b.stroke(path, '#fcf5cb96', 2)
  for (const k of [0.15, 0.78]) {
    const x = sx + k * (hx - sx), y = sy + k * (hy - sy)
    b.box(x - 11, y, 22, 4, 2, p.outfit === 'winter' ? '#fff5db' : '#293443')
  }
  if (p.outfit === 'dive' || p.outfit === 'space') {
    b.box(sx - 22, sy, 12, 35, 5, b.linear(sx - 22, sy, sx - 10, sy, '#426477', '#f2f8ff', '#4d6571'), ink, 2)
    b.box(sx - 22, sy + 18, 12, 6, 1, '#efad34')
  }
}

export function headgear(b, p) {
  const { fill, stroke, oval, box, linear } = b
  const type = p.outfit
  const paint = linear(-15, -42, 8, -8, ...gear[type])
  if (type === 'space' || type === 'dive') {
    if (type === 'space') {
      oval(0, 0, 39, 39, '#47ccff38', 0, ink, 9)
      oval(0, 0, 39, 39, null, 0, paint, 6)
      stroke('M-27 -18 Q-17 -34 3 -32', '#efffff', 3.5)
    } else {
      box(-35, -1, 44, 9, 3, '#0b2137')
      box(-5, -6, 39, 20, 8, '#35edff66', ink, 4)
      stroke('M4 2 L10 -3 M13 2 L19 -3', '#ffffffcc', 1.8)
      stroke('M20 21 Q-12 44 -29 17', '#182b3e', 5)
      oval(17, 20, 8, 6, '#37dbe9', 0, ink, 3)
    }
    box(-42, -5, 12, 20, 4, paint, ink, 2)
  } else {
    const winter = type === 'winter'
    fill('M-36 -10 Q-37 -43 -2 -43 Q31 -42 35 -12 Z', paint, ink, 2.5)
    if (type === 'desert') {
      oval(0, -12, 51, 7, paint, -0.06, ink, 2)
      stroke('M-32 -22 Q0 -15 31 -22', '#743626', 6)
    } else if (winter) {
      oval(-4, -44, 9, 9, '#fff6dd', 0, ink, 1.5)
      box(-38, -20, 75, 11, 5, '#fff6dd', ink, 2)
      stroke('M-22 29 Q-8 39 15 32', '#f13454', 9)
    } else {
      box(-37, -17, 80, 8, 3, paint, ink, 2)
      if (type === 'rain') fill('M-34 -15 Q-43 6 -24 32 L-34 39 Q-51 0 -34 -25Z', paint, ink, 2)
      else box(-6, -44, 13, 26, 5, paint, ink, 1.6)
    }
  }
  if (p.cough) {
    oval(17, 17, 6, 2 + p.cough * 5, ink)
    for (let j = 0; j < 5; j++) oval(30 + j * 9 * p.cough, 16 + Math.sin(j * 4) * j * 2, 2 + j, 2 + j, '#fff1de9a')
  }
}

function snowman(b, m, g) {
  const { c, stroke, fill, oval, box, radial } = b
  c.save()
  c.translate(m.w * 0.57, m.ground - m.u * 0.55)
  const size = m.u * 0.011
  c.scale(size, size)
  oval(0, 0, 68, 8, '#12223e55')
  stroke('M-26 -58 L-64 -86 L-66 -98 M-63 -85 L-77 -88 M35 -60 L61 -81 L72 -80 M61 -81 L61 -94', '#512c20', 5)
  const snow = (y, radius) => oval(0, y, radius, radius, radial(-13, y - 14, 3, 0, y, radius, '#fff', '#d5f2ff', '#7299c3'), 0, '#384d7090', 2)
  snow(-35, 45)
  snow(-90, 33)
  for (const y of [-42,-24]) oval(0, y, 4, 4, ink)
  box(-32, -68, 62, 10, 5, '#cc2c3c', ink, 1.5)
  box(11, -64, 10, 31, 3, '#cc2c3c', ink, 1)
  box(-24, -141, 48, 28, 5, '#13223d')
  box(-24, -122, 48, 8, 1, '#ee4556')
  box(-36, -115, 72, 6, 3, ink)
  const target = g.drops.at(0)
  const look = target ? Math.tanh((m.X(target.x) - m.w * 0.57) / m.u) : -1
  for (const x of [-18, 3]) {
    oval(x, -94, 8, 9, 'white', 0, ink, 1.2)
    oval(x + 4 * look, -94, 3.8, 4.7, ink)
  }
  fill('M-9 -88 L-40 -80 L-7 -80 Z', '#ff7e12', '#b14017', 1.3)
  for (let j = -2; j <= 2; j++) oval(-4 + j * 6, -72 - j * j * 1.3, 1.8, 1.8, ink)
  c.restore()
}

// The artwork is cropped to the same seam as paintPicture.
export function landscapeFx(b, m, g, t) {
  const { room } = g.level
  const { w, ground, u } = m
  const { c, oval, stroke, radial } = b
  const seam = Math.round(ground - u * 0.6)
  const k = Math.max(w / 24, seam / 10)
  c.save()
  if (room === 84) snowman(b, m, g)
  if (room === 87) {
    const { plume } = ashAt(t)
    const y = seam - 4.5 * k
    oval(w / 2, y, k * 2, k * 2, radial(w / 2, y, 0, w / 2, y, k * 2, '#ffeb9a', '#ff520466', '#ff310000'))
    for (let i = 0; i < 52; i++) {
      const f = frac(t * 0.73 + i * 0.617)
      oval(w / 2 + Math.sin(16 * i) * f * 4 * k, y + k * f * (7 * f - 6 - 3 * plume), 1 + i % 3, 2, i % 3 ? '#ff9129' : '#ffde67')
    }
    for (let i = 0; i < 14; i++) {
      const f = frac(t * 0.42 + i / 14), s = k * (0.55 + f * 1.2)
      const x = w / 2 + (m.X(2.2) - w / 2) * f + Math.sin(i * 4) * k * 0.64, cy = y + f * (ground - 1.8 * u - y)
      c.globalAlpha = plume * Math.sin(f * Math.PI)
      oval(x, cy, s, s, radial(x, cy, 0, x, cy, s, '#624544cf', '#392e3400'))
    }
  }
  if (room === 88) {
    for (let i = 0; i < 55; i++) {
      const f = frac(t * (0.12 + i % 5 * 0.027) + i * 0.716)
      const x = (i < 10 ? m.X(2.55) : w * frac(i * 0.348)) + Math.sin(i + t * 2) * 8
      const y = (i < 10 ? ground - 1.65 * u : ground) * (1 - f)
      const size = 1.5 + i % 5
      oval(x, y, size, size, '#5eefff18', 0, '#caffff80', 0.85)
      oval(x - size * 0.31, y - size * 0.42, 1, 1, '#fbffffac')
    }
  }
  if (room === 86) {
    for (let i = 0; i < 86; i++) {
      const lane = i % 3 - 1
      const x = w / 2 + (lane * 3.2 + Math.sin(i * 2.4)) * k
      const y = seam - (4.8 + Math.abs(lane) * 1.45) * k * (1 - frac(i * 0.7 + t * 0.93) ** 2)
      c.fillStyle = '#ddffff85'
      c.fillRect(x, y, 1.4, 0.34 * k)
      oval(x + 4 * Math.cos(t + i), seam - k * 0.3 * (1 + Math.cos(2 * t + i)), k * 0.62, k * 0.39, '#f1ffff14')
    }
  }
  if (room === 90) {
    // A mist-filled drop separates the two ledges under the safety line.
    const left = m.X(3.12), right = m.X(7.43)
    const path = new Path2D()
    path.moveTo(left, seam)
    path.lineTo(right, seam)
    for (const [edge, step] of [[right, 1], [left, -1]]) {
      for (let j = 0; j <= 12; j++) {
        const f = step > 0 ? j / 12 : 1 - j / 12
        path.lineTo(edge + step * u * (Math.sin(j * 4) * 0.15 + f * 0.45), seam + (m.h - seam) * f)
      }
    }
    b.fill(path, b.linear(0, seam, 0, ground + u, '#db9f9b', '#887495', '#282238'))
    for (let i = 0; i < 8; i++) {
      const x = left + (right - left) * frac(i * 0.61 + t * 0.06)
      oval(x, seam + i * 0.16 * u, u * 0.6, u * 0.07, '#fff9ea45')
    }
  }
  if (room === 91) {
    for (let i = 0; i < 4; i++) {
      const f = frac(t * 0.16 + i * 0.26)
      const x = w * f, y = seam * (0.26 + 0.43 * f + i * 0.063)
      stroke('M' + x + ' ' + y + 'l-36 -15', b.linear(x, y, x - 36, y - 15, '#bbffff', '#ffffff00'), 1.5)
    }
  }
  c.restore()
}
