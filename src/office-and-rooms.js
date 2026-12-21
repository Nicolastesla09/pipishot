// Scenic wall paintings use a normalized canvas. They share the original floor/reflection pass.
const rooms = [
  ['#d5c7ad', '#655b4a', 'office', ['#587985', '#85979b', '#35454c']],
  ['#8bacc6', '#263b50', 'bridge', ['#d8eeff', '#567082', '#edf1ce']],
  ['#d6a167', '#6b402b', 'ruins', ['#94633f', '#d7ad7b', '#633a27']],
  ['#bccbcb', '#49605e', 'bath', ['#90aba3', '#527d79', '#e1eade']],
  ['#b7d5e5', '#536879', 'cable', ['#f4dfc1', '#516c88', '#dd6448']],
  ['#7bb0bb', '#3a586b', 'office', ['#98d4dc', '#42728c', '#edf6da']],
  ['#927e9a', '#413443', 'office', ['#675774', '#b992a0', '#fed69b']],
  ['#9f493e', '#502735', 'circus', ['#d7a35d', '#a73e3b', '#74304f']],
  ['#667b9c', '#28364a', 'tower', ['#99a7b6', '#c29b59', '#202635']],
  ['#537d6a', '#243b3b', 'rainhouse', ['#a8c1a5', '#62835d', '#324735']],
  ['#83a0ad', '#344253', 'weather', ['#e6d6a8', '#37526c', '#fbefd0']],
  ['#617083', '#283140', 'port', ['#9b604c', '#be9b67', '#496e77']],
  ['#d99b70', '#544339', 'canyon', ['#b87550', '#854c46', '#ffe1ac']],
  ['#865d40', '#433127', 'clocks', ['#d6a765', '#512f2b', '#f7d999']],
  ['#293a63', '#293246', 'orbit', ['#76adc0', '#1d2941', '#efd688']],
  ['#afcbc9', '#456172', 'storage', ['#d4e2e7', '#7096ae', '#536379']],
  ['#435b85', '#293a59', 'lab', ['#7bbab9', '#273c61', '#abc6e3']],
  ['#609065', '#394e35', 'garden', ['#c9d789', '#2e6251', '#edbd7e']],
  ['#6c6e6b', '#303839', 'turbine', ['#9fa8a6', '#414954', '#d4a250']],
  ['#8ca6ba', '#354858', 'polar', ['#e0e7ea', '#c07754', '#203a58']],
]

const ellipse = (c, x, y, rx, ry, color) => {
  c.fillStyle = color
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
  c.fill()
}

const polygon = (c, color, points) => {
  c.fillStyle = color
  c.beginPath()
  for (const [x, y] of points) c.lineTo(x, y)
  c.closePath()
  c.fill()
}

function scenery(c, kind, colors, variant) {
  const [a, b, d] = colors
  const rect = (x, y, w, h, color) => {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  const oval = (x, y, rx, ry, color) => ellipse(c, x, y, rx, ry, color)
  const shape = (color, ...points) => polygon(c, color, points)
  switch (kind) {
    case 'office': {
      rect(0, 23, 100, 34, '#25313b')
      if (variant === 0) {
        rect(8, 10, 38, 26, a)
        rect(10, 12, 34, 21, '#bfdae0')
        rect(26, 11, 1, 23, b)
        rect(4, 58, 40, 12, b)
        oval(27, 57, 11, 2.6, '#eee8d6')
      } else if (variant === 5) {
        for (let x = 6; x < 52; x += 8) rect(x, 42, 5, 46, a)
        rect(6, 16, 43, 10, d)
        rect(10, 43, 35, 17, '#acc4c6')
      } else {
        rect(7, 15, 40, 39, a)
        rect(9, 17, 36, 35, '#282a4b')
        for (let x = 11; x < 44; x += 6) {
          rect(x, 28 + x % 9, 3, 22, b)
          rect(x + 1, 39 + x % 3, 1, 6, d)
        }
        rect(14, 60, 26, 31, b)
      }
      for (const x of [56, 77]) {
        rect(x, 25, 20, 71, a)
        rect(x + 1.5, 29, 16, 62, b)
        rect(x + 14, 55, 2, 2, d)
      }
      rect(47, 0, 52, 8, d)
      // Overhead fluorescent tube & subtle enclosed WC wall vent
      rect(34, 2, 26, 3, '#eef8fa')
      rect(35, 5, 24, 2, '#d8f0f555')
      rect(8, 72, 10, 8, '#26343d')
      for (let vy = 73.5; vy < 79.5; vy += 2) rect(9, vy, 8, 0.8, '#10181f')
      break
    }
    case 'bridge':
      for (let x = -10; x < 110; x += 23) shape(a, [x, 0], [x + 1.7, 0], [x + 21, 100], [x + 19.3, 100])
      for (let y = 29; y < 91; y += 20) rect(0, y, 100, 1.3, b)
      for (let x = 0; x < 100; x += 11) rect(x, 61 + x % 23, 7, 35, '#708fa4')
      break
    case 'ruins':
      for (const x of [10, 38, 67, 91]) {
        rect(x - 3, 45, 7, 55, b)
        rect(x - 5, 44, 11, 6, a)
      }
      shape(d, [0, 82], [22, 63], [40, 78], [65, 58], [100, 82], [100, 100], [0, 100])
      break
    case 'bath':
      for (const x of [17, 49, 82]) {
        oval(x, 48, 12, 24, b)
        rect(x - 12, 46, 24, 47, b)
        rect(x - 8, 48, 16, 40, a)
      }
      for (let x = 4; x < 97; x += 15) oval(x, 75 + x % 12, 14, 7, '#d9eee831')
      rect(0, 90, 100, 10, d)
      // Subtle enclosed tiled WC grout lines + exhaust grille
      c.strokeStyle = 'rgba(20, 48, 48, 0.16)'
      c.lineWidth = 0.35
      for (let gx = 0; gx <= 100; gx += 10) {
        c.beginPath()
        c.moveTo(gx, 0)
        c.lineTo(gx, 90)
        c.stroke()
      }
      for (let gy = 10; gy < 90; gy += 12) {
        c.beginPath()
        c.moveTo(0, gy)
        c.lineTo(100, gy)
        c.stroke()
      }
      rect(4, 14, 9, 11, '#263c3c')
      for (let vy = 16; vy < 24; vy += 2.2) rect(5, vy, 7, 0.9, '#122020')
      break
    case 'cable':
      shape(b, [0, 88], [29, 20], [53, 73], [72, 32], [100, 77], [100, 100], [0, 100])
      shape(a, [18, 48], [29, 20], [41, 47], [29, 40])
      shape('#333d4e', [0, 14], [100, 46], [100, 48], [0, 16])
      rect(55, 32, 1.7, 21, '#293b4b')
      rect(48, 49, 16, 22, d)
      rect(50, 52, 12, 9, '#e3edf3')
      break
    case 'circus':
      for (let x = 0; x < 100; x += 12) {
        shape(x % 24 ? b : d, [x, 0], [x + 9, 0], [x + 15, 82], [x + 3, 83])
      }
      for (const x of [11, 72, 82]) {
        rect(x, 72, 14, 25, '#423555')
        oval(x + 7, 72, 7, 3, a)
      }
      break
    case 'tower':
      for (const x of [8, 38, 70, 99]) rect(x, 0, 2, 100, d)
      for (let x = -20; x < 110; x += 27) shape(a, [x, 75], [x + 24, 23], [x + 28, 23], [x + 4, 75])
      rect(0, 76, 100, 4, b)
      break
    case 'rainhouse':
    case 'garden':
      for (let x = 5; x < 100; x += 19) {
        oval(x, 36, 9, 30, a)
        rect(x - 0.8, 7, 1.6, 72, d)
        if (kind === 'garden') {
          oval(x + 4, 65, 9, 8, b)
          oval(x + 5, 67, 2.5, 3, d)
        } else {
          for (let y = 22; y < 74; y += 13) rect(x + y % 4, y, 0.5, 7, '#e4f2ed8c')
          oval(x + 4, 83, 13, 13, b)
        }
      }
      rect(0, 80, 100, 5, b)
      break
    case 'weather':
      oval(52, 45, 33, 46, a)
      oval(52, 44, 29, 40, b)
      for (let i = 0; i < 10; i++) {
        const theta = i * Math.PI / 5
        oval(52 + Math.cos(theta) * 24, 44 + Math.sin(theta) * 32, 1.6, 2.1, d)
      }
      shape(d, [50, 45], [68, 23], [54, 49])
      break
    case 'port':
      for (let i = 0; i < 7; i++) {
        const x = i * 17 - 7
        rect(x, 48 + (i % 3) * 11, 16, 43 - (i % 3) * 11, colors[i % 3])
        for (let r = 2; r < 16; r += 2) rect(x + r, 51 + (i % 3) * 11, 0.5, 36 - (i % 3) * 11, '#16182465')
      }
      shape(b, [12, 47], [22, 6], [68, 6], [68, 10], [25, 10], [18, 47])
      break
    case 'canyon':
      shape(a, [0, 12], [15, 20], [23, 68], [39, 100], [0, 100])
      shape(b, [100, 5], [83, 16], [73, 76], [61, 100], [100, 100])
      shape(d, [0, 56], [19, 65], [50, 76], [83, 64], [100, 51], [100, 55], [83, 68], [50, 80], [19, 69], [0, 60])
      break
    case 'clocks':
      for (const [x, y, r] of [[18, 34, 9], [46, 42, 13], [74, 27, 7], [88, 54, 8]]) {
        oval(x, y, r, r * 1.4, a)
        oval(x, y, r - 1, r * 1.2, d)
        rect(x - .45, y - r + 2, .9, r, b)
        rect(x, y, r * .65, 1, b)
      }
      rect(0, 77, 100, 6, b)
      break
    case 'orbit':
      oval(50, 44, 38, 39, '#677686')
      oval(50, 44, 35, 34, b)
      oval(56, 54, 19, 18, a)
      shape(d, [38, 54], [70, 41], [77, 42], [45, 57])
      for (const x of [14, 29, 77, 82]) oval(x, 26 + x % 31, .6, 1, '#ffffff')
      break
    case 'storage':
      for (const x of [10, 38, 67]) {
        rect(x, 12, 22, 79, b)
        rect(x + 1, 15, 20, 69, a)
        for (let y = 25; y < 81; y += 14) rect(x + 3, y, 16, 5, d)
      }
      // Dim enclosed fluorescent ceiling tube & wall exhaust fan grate
      rect(32, 2, 36, 2.8, '#e3f4ff')
      rect(88, 12, 9, 11, '#2a3c4c')
      for (let vy = 14; vy < 22; vy += 2.2) rect(89, vy, 7, 0.9, '#13202c')
      break
    case 'lab':
      for (const [x, y] of [[19, 31], [47, 51], [80, 35]]) {
        oval(x, y, 11, 22, d)
        oval(x, y, 9, 19, b)
        oval(x + 2, y + 3, 5, 10, a)
        rect(x - 9, y + 20, 18, 6, d)
      }
      break
    case 'turbine':
      for (const x of [26, 72]) {
        oval(x, 48, 19, 34, b)
        for (let i = 0; i < 8; i++) {
          const theta = i * Math.PI / 4
          oval(x + Math.cos(theta) * 12, 48 + Math.sin(theta) * 23, 4, 7, a)
        }
        oval(x, 48, 7, 12, d)
      }
      // Enclosed industrial vent grate
      rect(44, 14, 12, 12, '#22282c')
      for (let vy = 16; vy < 25; vy += 2.2) rect(45, vy, 10, 0.9, '#0f1417')
      break
    case 'polar':
      rect(0, 53, 100, 47, a)
      shape(d, [0, 60], [10, 40], [19, 63], [34, 29], [58, 60], [88, 35], [100, 56])
      rect(29, 63, 49, 22, b)
      rect(38, 68, 14, 8, '#253b51')
      rect(63, 67, 8, 18, d)
      for (const x of [33, 73]) rect(x, 86, 3, 10, d)
      break
  }
}

export const additionalRooms = rooms.map(([top, base, kind, colors], variant) => ({
  refl: 0.2,
  rd: 0.5,
  wall(b, w, h) {
    const { c } = b
    c.fillStyle = b.linear(0, 0, 0, h, top, base)
    c.fillRect(0, 0, w, h)
    c.save()
    c.scale(w / 100, h / 100)
    scenery(c, kind, colors, variant)
    c.restore()
  },
  floor(b, w, h, seam, ground, u, random, reflect) {
    const { c } = b
    c.fillStyle = b.linear(0, seam, 0, h, base, '#171c25')
    c.fillRect(0, seam, w, h - seam)
    reflect()
    c.strokeStyle = '#e3eaf226'
    for (let i = -4; i <= 4; i++) {
      c.beginPath()
      c.moveTo(w * (0.5 + i * 0.045), seam)
      c.lineTo(w * (0.5 + i * 0.25), h)
      c.stroke()
    }
    for (let i = 1; i <= 4; i++) c.strokeRect(0, seam + (h - seam) * (i / 5) ** 2, w, 0.1)
  },
}))
