// Node-only D1 stand-in for the dev server and browser tests. Never imported by Pages.
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import worker from './index.js'

export function localDB(files) {
  const db = new DatabaseSync(':memory:')
  for (const file of files) db.exec(readFileSync(new URL(file, import.meta.url), 'utf8'))
  const DB = {
    batch(queries) {
      db.exec('BEGIN')
      try {
        const result = queries.map(q => q.run())
        db.exec('COMMIT')
        return result
      } catch (err) {
        db.exec('ROLLBACK')
        throw err
      }
    },
    prepare(sql) {
      const stmt = () => db.prepare(sql)
      let args = []
      const query = {
        bind(...values) { args = values; return query },
        first: () => stmt().get(...args), all: () => ({ results: stmt().all(...args) }), run: () => ({ meta: stmt().run(...args) }),
      }
      return query
    },
  }
  return { db, DB }
}

let env
export async function socialAPI(req, res) {
  env ||= localDB(['migrations/0002_challenges.sql', 'migrations/0003_rooms.sql', 'migrations/0004_parties.sql'])
  const chunks = []
  let length = 0
  for await (const chunk of req) {
    length += chunk.length
    if (length > (req.url.startsWith('/api/stage-frame?') ? 128 * 1024 : 26000)) return res.writeHead(413).end()
    chunks.push(chunk)
  }
  const request = new Request('http://' + req.headers.host + req.url, {
    method: req.method, headers: { ...req.headers, 'cf-connecting-ip': req.socket.remoteAddress },
    body: req.method === 'POST' ? Buffer.concat(chunks) : undefined,
  })
  const result = await worker.fetch(request, env)
  res.writeHead(result.status, Object.fromEntries(result.headers)).end(Buffer.from(await result.arrayBuffer()))
}
