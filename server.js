import { createServer } from 'node:http'
import { readFile } from 'node:fs'
const port = Number(process.env.PORT) || 3000
createServer((req, res) => {
  if (!['/', '/index.html'].includes(req.url.split('?')[0])) {
    res.writeHead(404).end()
    return
  }
  readFile(new URL('./dist/index.html', import.meta.url), (e, html) => {
    if (e) return res.writeHead(503).end('Run npm run build')
    res
      .writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
      .end(html)
  })
}).listen(port, '0.0.0.0', () => console.log(`Serving Pipi Shot on port ${port}`))
