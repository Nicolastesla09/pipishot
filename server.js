import { createServer } from 'node:http'
import { readFile } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { sceneKeys } from './src/challenge-scenes.js'
import { CARD_PATH, PREVIEW_CARD_PATH, SHARE_PATH, SCORE_IMAGE, scoreResponse } from './src/scorelink.js'
import { onRequest as gamePage } from './functions/index.js'
import { onRequest as scoreImage } from './functions/score-card.js'
const port = Number(process.env.PORT) || 3000
// The built files; DIST=path serves another build.
const dist = pathToFileURL(resolve(process.env.DIST ? process.env.DIST : new URL('./dist', import.meta.url).pathname) + '/')
// The installable app's files, by exact name.
const APP = new Map([
  ['/manifest.webmanifest', 'application/manifest+json'],
  ['/sw.js', 'text/javascript; charset=utf-8'],
  ...['icon-192', 'icon-512', 'maskable-512', 'apple-touch-icon'].map((name) => ['/icons/' + name + '.png', 'image/png']),
  ...['portrait-1', 'portrait-2', 'landscape-1'].map((name) => ['/screenshots/' + name + '.webp', 'image/webp']),
])
const challengeScenes = new Set(sceneKeys.map((key) => '/challenge-scenes/' + key + '.jpg'))
createServer(async (req, res) => {
  const path = req.url.split('?')[0]
  if (/^\/api\/(party|room|stage-frame)(?:\/|$)/.test(path)) {
    try {
      const { socialAPI } = await import('./worker/local.js')
      return await socialAPI(req, res)
    } catch {
      return res.writeHead(503).end()
    }
  }
  if (path === SHARE_PATH || path === SCORE_IMAGE) {
    const request = new Request('http://' + req.headers.host + req.url, { method: req.method })
    const preview = path === SCORE_IMAGE ? await scoreImage({ request }) : scoreResponse(request)
    res.writeHead(preview.status, Object.fromEntries(preview.headers))
    return res.end(Buffer.from(await preview.arrayBuffer()))
  }
  if (path === CARD_PATH || path === PREVIEW_CARD_PATH) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return readFile(new URL('.' + path, dist), (err, image) => {
      if (err) return res.writeHead(404).end()
      res.writeHead(200, { 'Content-Type': 'image/png', 'X-Content-Type-Options': 'nosniff' }).end(image)
    })
  }
  if (challengeScenes.has(path)) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return readFile(new URL('.' + path, dist), (err, image) => {
      if (err) return res.writeHead(404).end()
      res.writeHead(200, {
        'Content-Type': 'image/jpeg',
        'Content-Length': image.length,
        'X-Content-Type-Options': 'nosniff',
      }).end(req.method === 'HEAD' ? undefined : image)
    })
  }
  // Only the exact names of the on-demand pictures.
  const scene = path.match(/^\/scenes\/((?:room-(?:5|6|8|12|14|16|19|37|40|4[3-9]|5[0-9]|6[0-9]|7[0-9]|8[0-9]|9[0-4])|toilet-(?:eggshell|bonepit|limestone|brick|kawaya|bamboo|lacquer|glyph|closestool|stone|roman|medieval|outhouse|victorian)|wc-(?:[3-9]|1[0-3])|man-(?:[0-9]|1[0-5])|dancer-[0-2]|snake-peek|roach-close|ghost-(?:far|near|lunge[23]?)|scare-(?:crawl2?|tall2?|dummy2?|rocker2?|doll2?|hand|arm|door2?)|(?:cornucopia|nautilus|trough|waterfall|gramophone|ice|tyre|haybale|gargoyle|well|treetrunk|cauldron|eggurinal|tallurinal|hoodurinal)-(?:back|front))\.webp)$/)
  if (scene) {
    readFile(new URL('scenes/' + scene[1], dist), (e, webp) => {
      if (e) return res.writeHead(404).end()
      res.writeHead(200, { 'Content-Type': 'image/webp' }).end(webp)
    })
    return
  }
  const sound = path.match(/^\/sound\/(horror-bed|ghost-near|ghost-lunge|scare-(?:scratch|crack|box|laugh|breath|creak|knock|heart|whisper|scream))\.mp3$/)
  if (sound) {
    return readFile(new URL('.' + path, dist), (e, mp3) => {
      if (e) return res.writeHead(404).end()
      res.writeHead(200, { 'Content-Type': 'audio/mpeg' }).end(mp3)
    })
  }
  if (APP.has(path)) {
    return readFile(new URL('.' + path, dist), (e, body) => {
      if (e) return res.writeHead(404).end()
      const headers = { 'Content-Type': APP.get(path), 'X-Content-Type-Options': 'nosniff' }
      if (path === '/sw.js') headers['Cache-Control'] = 'no-cache'
      res.writeHead(200, headers).end(body)
    })
  }
  if (!['/', '/index.html'].includes(path)) {
    res.writeHead(404).end()
    return
  }
  readFile(new URL('index.html', dist), async (e, html) => {
    if (e) return res.writeHead(503).end('Run npm run build')
    const headers = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }
    const next = () => new Response(req.method === 'HEAD' ? null : html, { headers })
    const page = path === '/' && (req.method === 'GET' || req.method === 'HEAD')
      ? await gamePage({ request: new Request('http://' + req.headers.host + req.url, { method: req.method }), next })
      : next()
    res.writeHead(page.status, Object.fromEntries(page.headers)).end(Buffer.from(await page.arrayBuffer()))
  })
}).listen(port, '0.0.0.0', () => console.log(`Serving PipiShot on port ${port}`))
