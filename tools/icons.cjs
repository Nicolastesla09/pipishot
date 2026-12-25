// Renders the home-screen icons in art/icons/ from the tab icon, Pipi: `node tools/icons.cjs`.
const fs = require('node:fs')
const path = require('node:path')
const { chromium } = require('playwright')
const root = path.join(__dirname, '..')
const pipi = 'data:image/svg+xml;base64,' + fs.readFileSync(root + '/art/favicon.svg').toString('base64')
// name, size, Pipi's share of the side, corner radius (0 = full bleed). The maskable Pipi is smaller:
// its swept tip has to stay inside the circle of radius 40% that every launcher shape keeps.
const ICONS = [
  ['icon-192', 192, 0.76, 0.22],
  ['icon-512', 512, 0.76, 0.22],
  ['maskable-512', 512, 0.62, 0],
  ['apple-touch-icon', 180, 0.72, 0],
]
;(async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage()
  for (const [name, size, share, radius] of ICONS) {
    await page.setViewportSize({ width: size, height: size })
    await page.setContent('<style>*{margin:0}html,body{background:transparent}div{width:' + size + 'px;height:' + size +
      'px;display:grid;place-items:center;border-radius:' + radius * size + 'px;background:radial-gradient(circle at 50% 52%,' +
      '#4a3a17 0,#2a2314 34%,#0e1116 70%)}img{width:' + share * size + 'px;height:' + share * size + 'px}</style>' +
      '<div><img src="' + pipi + '"></div>')
    await page.locator('img').evaluate((img) => img.decode())
    await page.screenshot({ path: root + '/art/icons/' + name + '.png', omitBackground: radius > 0 })
  }
  await browser.close()
})()
