// Cloudflare Pages Function for `/` with ?play=, ?c=, or ?mode= query params.
// Rewrites Open Graph tags so chat previews show the real stage/challenge title and hero art.
import { playMeta, rewriteMeta } from '../src/playmeta.js'

export async function onRequest({ request, next }) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return next()
  const url = new URL(request.url)
  const meta = playMeta(url.searchParams, url.origin)
  if (!meta) return next()
  const res = await next()
  const ct = res.headers.get('content-type') || ''
  if (!res.ok || !ct.includes('text/html')) return res
  const headers = new Headers(res.headers)
  headers.set('cache-control', 'public, max-age=300')
  headers.set('x-content-type-options', 'nosniff')
  headers.delete('content-length')
  headers.delete('etag')
  const html = request.method === 'HEAD' ? null : rewriteMeta(await res.text(), meta)
  return new Response(html, { status: res.status, headers })
}
