import { TOILET_NAMES, normalizeLang } from './i18n.js'

// 7 distinct toilet designs calibrated identically to porcelain.png (640x640).
// Opening center: (260, 342), base y: 590, rim width: x in [128, 392], tank: x in [365, 595].

export const TOILETS = [
  { id: 'classic', name: 'Sứ Cổ Điển' },
  { id: 'golden', name: 'Hoàng Kim 24K' },
  { id: 'smart', name: 'Thông Minh Nhật' },
  { id: 'cyber', name: 'Cyberpunk Neon' },
  { id: 'crystal', name: 'Pha Lê Băng' },
  { id: 'rustic', name: 'Gỗ Mộc Cổ' },
  { id: 'jade', name: 'Ngọc Bích Hoàng Gia' },
]

export function defaultToilet(index) {
  return TOILETS[Math.abs(index) % TOILETS.length].id
}

export function pickRandomToilet(prevId, rand = Math.random) {
  const pool = TOILETS.filter((t) => t.id !== prevId)
  return pool[Math.floor(rand() * pool.length) % pool.length].id
}

export function toiletName(id, lang = 'vi') {
  const names = TOILET_NAMES[normalizeLang(lang)]
  return names[id] || names.classic
}

const cache = new Map()

function makeCanvas() {
  if (typeof document === 'undefined') return null
  const el = document.createElement('canvas')
  el.width = 640
  el.height = 640
  return el
}

const THEMES = {
  golden: {
    outline: '#5c3c05',
    body: ['#fff6b3', '#f5c736', '#c88c11', '#7d4f04'],
    tank: ['#fff4aa', '#eebd2b', '#b87d0d', '#6e4504'],
    lid: ['#fff9cc', '#ffd54a', '#b8820f'],
    rim: ['#fff9d6', '#ffd23b', '#9e6b0a'],
    water: ['#165a78', '#22a3c4', '#7cecff'],
    accent: '#fff3a0',
    glow: '#ffcf33',
    handle: ['#ffffff', '#ffe57a', '#a87008'],
  },
  smart: {
    outline: '#2b3b44',
    body: ['#f7fbfd', '#dce7ee', '#b2c4cf', '#7c919e'],
    tank: ['#ffffff', '#e6eff4', '#bfd0da', '#8da0ac'],
    lid: ['#f2f8fb', '#cfdbe3', '#96a9b5'],
    rim: ['#eef6fa', '#c5d6e0', '#8fa3af'],
    water: ['#0c638c', '#18a8d8', '#8af2ff'],
    accent: '#30e6ff',
    glow: '#35e8ff',
    handle: ['#30e6ff', '#0b7ea8', '#083a4f'],
  },
  cyber: {
    outline: '#140826',
    body: ['#3a2b5c', '#251c42', '#17112c', '#0e091d'],
    tank: ['#4b3575', '#2a1f4a', '#191230', '#0c081a'],
    lid: ['#593c8c', '#2b1c4f', '#150e2b'],
    rim: ['#ff3ea5', '#6e28e6', '#21e6ff'],
    water: ['#053d5c', '#00d9ff', '#ff6fe8'],
    accent: '#28f3ff',
    glow: '#ff3ea5',
    handle: ['#28f3ff', '#ff3ea5', '#5f1bc9'],
  },
  crystal: {
    outline: '#2b6a88',
    body: ['#eaffff', '#b8f0ff', '#71cceb', '#3891b8'],
    tank: ['#f2ffff', '#c7f5ff', '#7fd4f2', '#439bc2'],
    lid: ['#f7ffff', '#ccf7ff', '#62b8de'],
    rim: ['#ffffff', '#d7f9ff', '#5cbce3'],
    water: ['#0d5278', '#2bb5e0', '#c4fbff'],
    accent: '#ffffff',
    glow: '#9cf4ff',
    handle: ['#ffffff', '#94ecff', '#2a85ab'],
  },
  rustic: {
    outline: '#2e190b',
    body: ['#a66b38', '#7d4a22', '#573114', '#381d0b'],
    tank: ['#b87941', '#875126', '#5c3416', '#3a1f0c'],
    lid: ['#c4884d', '#8a5528', '#4f2c12'],
    rim: ['#d19b63', '#8c582b', '#523015'],
    water: ['#1b4f5c', '#2c828f', '#7fd0cc'],
    accent: '#e3b868',
    glow: '#c98e3e',
    handle: ['#f2d28b', '#b88332', '#593b0f'],
  },
  jade: {
    outline: '#0d3629',
    body: ['#93f2cb', '#3ebd90', '#1e7d5d', '#0e4735'],
    tank: ['#a8f7d6', '#46c99a', '#218765', '#104f3b'],
    lid: ['#c0fce4', '#4ecfa0', '#1b6e52'],
    rim: ['#ffe89e', '#d6aa38', '#7a5a12'],
    water: ['#0b4d4f', '#1c9e99', '#8af7e8'],
    accent: '#ffdf75',
    glow: '#46f0b6',
    handle: ['#fff1b0', '#e0b33a', '#85610d'],
  },
}

function renderSkin(id) {
  const canvas = makeCanvas()
  if (!canvas) return null
  const t = THEMES[id]
  if (!t) return null
  const c = canvas.getContext('2d')
  c.lineJoin = 'round'
  c.lineCap = 'round'

  const grad = (x0, y0, x1, y1, colors) => {
    const g = c.createLinearGradient(x0, y0, x1, y1)
    colors.forEach((col, i) => g.addColorStop(i / (colors.length - 1), col))
    return g
  }

  // Drop shadow inside sprite bounds is handled by stage.js; draw pure object.

  // Pedestal base
  c.beginPath()
  c.moveTo(212, 468)
  c.quadraticCurveTo(205, 535, 224, 588)
  c.lineTo(482, 590)
  c.quadraticCurveTo(516, 560, 496, 480)
  c.lineTo(488, 395)
  c.lineTo(252, 420)
  c.closePath()
  c.fillStyle = grad(208, 420, 505, 580, t.body)
  c.fill()
  c.lineWidth = 5
  c.strokeStyle = t.outline
  c.stroke()

  // Base flange highlight
  c.beginPath()
  c.moveTo(222, 580)
  c.quadraticCurveTo(350, 596, 482, 582)
  c.lineWidth = 6
  c.strokeStyle = t.accent
  c.globalAlpha = 0.45
  c.stroke()
  c.globalAlpha = 1

  // Bowl outer shell
  c.beginPath()
  c.moveTo(86, 336)
  c.quadraticCurveTo(88, 405, 130, 444)
  c.quadraticCurveTo(188, 488, 255, 488)
  c.lineTo(488, 442)
  c.lineTo(488, 345)
  c.lineTo(86, 336)
  c.closePath()
  c.fillStyle = grad(86, 340, 470, 470, t.body)
  c.fill()
  c.lineWidth = 5
  c.strokeStyle = t.outline
  c.stroke()

  // Subtle wood grain or crystal facets or cyber circuits
  if (id === 'rustic') {
    c.save()
    c.strokeStyle = '#3b1e0a55'
    c.lineWidth = 3
    for (let y = 365; y < 565; y += 22) {
      c.beginPath()
      c.moveTo(110 + (y > 460 ? 110 : 0), y)
      c.quadraticCurveTo(300, y + 10, 480, y - 6)
      c.stroke()
    }
    // Brass hoop bands around pedestal & bowl
    c.strokeStyle = t.accent
    c.lineWidth = 9
    c.beginPath()
    c.moveTo(212, 520)
    c.quadraticCurveTo(340, 535, 496, 514)
    c.stroke()
    c.beginPath()
    c.moveTo(98, 392)
    c.quadraticCurveTo(260, 422, 462, 388)
    c.stroke()
    c.restore()
  }

  // Tank body
  c.beginPath()
  c.roundRect(368, 46, 218, 308, [26, 26, 18, 18])
  c.fillStyle = grad(368, 46, 586, 354, t.tank)
  c.fill()
  c.lineWidth = 5
  c.strokeStyle = t.outline
  c.stroke()

  // Tank lid cap
  c.beginPath()
  c.roundRect(356, 32, 240, 46, [18, 18, 10, 10])
  c.fillStyle = grad(356, 32, 596, 78, t.lid)
  c.fill()
  c.lineWidth = 5
  c.strokeStyle = t.outline
  c.stroke()

  // Flush handle or themed control panel
  if (id === 'smart') {
    // Sleek glowing LCD control panel
    c.fillStyle = '#0d222e'
    c.strokeStyle = '#6ceeff'
    c.lineWidth = 3
    c.beginPath()
    c.roundRect(410, 118, 130, 62, 12)
    c.fill()
    c.stroke()
    // Indicator dots
    for (let i = 0; i < 4; i++) {
      c.beginPath()
      c.arc(432 + i * 28, 149, 7, 0, Math.PI * 2)
      c.fillStyle = i === 1 ? '#5effa8' : '#30e6ff'
      c.fill()
    }
    // Side heated seat button strip
    c.fillStyle = '#30e6ff'
    c.beginPath()
    c.roundRect(386, 290, 46, 10, 5)
    c.fill()
  } else if (id === 'cyber') {
    // Neon strip accents
    c.save()
    c.shadowColor = '#28f3ff'
    c.shadowBlur = 14
    c.strokeStyle = '#28f3ff'
    c.lineWidth = 5
    c.beginPath()
    c.moveTo(392, 92)
    c.lineTo(562, 92)
    c.lineTo(562, 250)
    c.moveTo(234, 495)
    c.lineTo(476, 495)
    c.stroke()
    c.shadowColor = '#ff3ea5'
    c.strokeStyle = '#ff3ea5'
    c.beginPath()
    c.moveTo(116, 385)
    c.quadraticCurveTo(260, 412, 412, 378)
    c.stroke()
    c.restore()
  } else {
    // Ornate lever handle on left side of tank
    c.fillStyle = grad(385, 105, 455, 130, t.handle)
    c.strokeStyle = t.outline
    c.lineWidth = 3
    c.beginPath()
    c.roundRect(390, 106, 54, 18, 8)
    c.fill()
    c.stroke()
    c.beginPath()
    c.arc(400, 115, 11, 0, Math.PI * 2)
    c.fill()
    c.stroke()
  }

  // Open upright lid (aligned behind opening x in [356..438], y in [95..342])
  c.beginPath()
  c.ellipse(398, 224, 34, 128, -0.14, 0, Math.PI * 2)
  c.fillStyle = grad(364, 100, 434, 340, t.lid)
  c.fill()
  c.lineWidth = 4.5
  c.strokeStyle = t.outline
  c.stroke()

  // Rim outer ellipse
  c.beginPath()
  c.ellipse(260, 342, 166, 32, 0, 0, Math.PI * 2)
  c.fillStyle = grad(94, 320, 426, 368, t.rim)
  c.fill()
  c.lineWidth = 5
  c.strokeStyle = t.outline
  c.stroke()

  // Inner bowl basin / water opening (matches HALF = 0.43 * PPM = 131.6 px radius)
  c.beginPath()
  c.ellipse(260, 344, 132, 22, 0, 0, Math.PI * 2)
  c.fillStyle = grad(260, 322, 260, 366, t.water)
  c.fill()
  c.lineWidth = 3.5
  c.strokeStyle = t.outline
  c.stroke()

  // Special themed decorations
  if (id === 'golden') {
    // Jewels on tank crown
    c.fillStyle = '#ff3859'
    c.strokeStyle = '#6e4504'
    c.lineWidth = 2.5
    for (const x of [428, 476, 524]) {
      c.beginPath()
      c.moveTo(x, 42)
      c.lineTo(x + 12, 55)
      c.lineTo(x, 68)
      c.lineTo(x - 12, 55)
      c.closePath()
      c.fill()
      c.stroke()
    }
    // Diagonal shine streak
    c.fillStyle = '#ffffff58'
    c.beginPath()
    c.moveTo(410, 90)
    c.lineTo(445, 90)
    c.lineTo(395, 320)
    c.lineTo(372, 320)
    c.closePath()
    c.fill()
  } else if (id === 'crystal') {
    // Faceted prism highlights
    c.fillStyle = '#ffffff66'
    c.beginPath()
    c.moveTo(412, 85)
    c.lineTo(485, 85)
    c.lineTo(442, 230)
    c.lineTo(385, 190)
    c.closePath()
    c.fill()
    c.beginPath()
    c.moveTo(150, 385)
    c.lineTo(250, 412)
    c.lineTo(208, 465)
    c.closePath()
    c.fill()
  } else if (id === 'jade') {
    // Golden royal medallion on tank front
    c.beginPath()
    c.arc(482, 198, 34, 0, Math.PI * 2)
    c.fillStyle = grad(448, 164, 516, 232, t.handle)
    c.fill()
    c.lineWidth = 4
    c.strokeStyle = '#7a5a12'
    c.stroke()
    c.beginPath()
    c.arc(482, 198, 22, 0, Math.PI * 2)
    c.fillStyle = '#1e7d5d'
    c.fill()
  }

  return canvas
}

export function toiletSprite(id, classicImg) {
  if (!id || id === 'classic') return classicImg
  if (cache.has(id)) return cache.get(id)
  const sprite = renderSkin(id)
  if (!sprite) return classicImg
  cache.set(id, sprite)
  return sprite
}
