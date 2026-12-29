// Bake the game's badge faces into lightweight versus and podium illustrations.
const { chromium } = require('playwright')
const { writeFileSync } = require('node:fs')

async function main() {
  const { faceOf } = await import('../src/badges.js')
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN })
  try {
    const page = await browser.newPage()
    for (const name of ['versus', 'party']) {
      const url = await page.evaluate(({ name, faces }) => {
        const canvas = document.createElement('canvas')
        canvas.width = 600
        canvas.height = 288
        const c = canvas.getContext('2d')
        c.scale(3, 3)
        const path = (d, fill, stroke, width) => {
          const shape = new Path2D(d)
          if (fill) { c.fillStyle = fill; c.fill(shape) }
          if (stroke) { c.lineWidth = width; c.strokeStyle = stroke; c.stroke(shape) }
        }
        const light = (x, y, r, a, b) => {
          const g = c.createRadialGradient(x, y, 0, x, y, r)
          g.addColorStop(0, a)
          g.addColorStop(1, b)
          return g
        }
        function face(i, x, y, size, flip, tilt, color) {
          c.save()
          c.translate(x, y)
          c.rotate(tilt)
          c.scale((flip ? -1 : 1) * size / 100, size / 100)
          c.translate(-50, -52)
          c.lineJoin = c.lineCap = 'round'
          for (const [j, [d, fill, stroke, width]] of faces[i].entries()) {
            path(d, j === 1 ? light(42, 35, 62, '#fff', '#b4c2db') : j === 0 || j === 2 ? color : fill, stroke, width)
          }
          c.restore()
        }
        const party = name === 'party'
        c.fillStyle = party ? light(100, 40, 100, '#c855ff', '#241152') : light(62, 52, 80, '#ff9961', '#961539')
        c.fillRect(0, 0, 200, 96)
        if (!party) path('M115 0H200V96H76Z', light(140, 48, 78, '#56eaff', '#123280'))
        for (let i = 0; i < 32; i++) {
          const a = i * Math.PI / 16
          path('M100 49L' + (100 + Math.cos(a) * 130) + ' ' + (49 + Math.sin(a) * 130) +
            'L' + (100 + Math.cos(a + .06) * 130) + ' ' + (49 + Math.sin(a + .06) * 130) + 'Z', '#ffffff15')
        }
        if (party) {
          for (let i = 0; i < 38; i++) {
            c.save()
            c.translate(i * 57 % 200, i * 31 % 70)
            c.rotate(i)
            c.fillStyle = ['#ffe278', '#78f9ff', '#ff8ecf'][i % 3]
            c.fillRect(0, 0, 2.3, 5)
            c.restore()
          }
          face(2, 49, 44, 45, false, -.16, '#42e3fd')
          face(3, 151, 48, 45, true, .16, '#ff4974')
          face(4, 100, 31, 61, false, 0, '#fa9a26')
          for (const [x, y, color] of [[26, 63, '#63e7ff'], [126, 67, '#ff88a9'], [75, 56, '#ffe07b']]) {
            c.fillStyle = color
            c.fillRect(x, y, 49, 40)
            c.fillStyle = '#23085990'
            c.fillRect(x, y + 3, 49, 40)
          }
        } else {
          face(0, 48, 40, 75, false, .18, '#ff3a44')
          face(1, 152, 40, 75, true, -.18, '#31cfff')
          c.shadowBlur = 16
          c.shadowColor = '#ffec90'
          path('M116 -4L88 38L100 36L81 78L115 28L102 30Z', '#fffbd4')
        }
        return canvas.toDataURL('image/webp', .93)
      }, { name, faces: ['ceo', 'professor', 'drunkenMaster', 'selfService', 'employee'].map(faceOf) })
      writeFileSync('art/' + name + '-title.webp', Buffer.from(url.split(',')[1], 'base64'))
    }
  } finally { await browser.close() }
}
main()
