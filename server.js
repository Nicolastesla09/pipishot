import { createServer } from 'node:http'
import { readFile } from 'node:fs'
import { CARD_PATH, SHARE_PATH, SCORE_IMAGE, scoreResponse } from './src/scorelink.js'
import { onRequest as scoreImage } from './functions/score-card.js'
const port = Number(process.env.PORT) || 3000
createServer(async (req, res) => {
  const path = req.url.split('?')[0]
  if (path === SHARE_PATH || path === SCORE_IMAGE) {
    const request = new Request('http://' + req.headers.host + req.url, { method: req.method })
    const preview = path === SCORE_IMAGE ? await scoreImage({ request }) : scoreResponse(request)
    res.writeHead(preview.status, Object.fromEntries(preview.headers))
    return res.end(Buffer.from(await preview.arrayBuffer()))
  }
  if (path === CARD_PATH) {
    return readFile(new URL('./dist' + CARD_PATH, import.meta.url), (err, image) => {
      if (err) return res.writeHead(404).end()
      res.writeHead(200, { 'Content-Type': 'image/png' }).end(image)
    })
  }
  // Only the exact names of the on-demand pictures.
  const scene = path.match(/^\/scenes\/((?:room-(?:4[3-9]|5[0-4])|wc-(?:[3-9]|1[0-3])|man-(?:[0-9]|10)|(?:cornucopia|nautilus|trough|waterfall|gramophone|ice|tyre|haybale|gargoyle|well|treetrunk|cauldron)-(?:back|front))\.webp)$/)
  if (scene) {
    readFile(new URL('./dist/scenes/' + scene[1], import.meta.url), (e, webp) => {
      if (e) return res.writeHead(404).end()
      res.writeHead(200, { 'Content-Type': 'image/webp' }).end(webp)
    })
    return
  }
  if (!['/', '/index.html'].includes(path)) {
    res.writeHead(404).end()
    return
  }
  readFile(new URL('./dist/index.html', import.meta.url), (e, html) => {
    if (e) return res.writeHead(503).end('Run npm run build')
    res
      .writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
      .end(html)
  })
}).listen(port, '0.0.0.0', () => console.log(`Serving PipiShot on port ${port}`))
