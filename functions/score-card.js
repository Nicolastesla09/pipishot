import { readScoreLink } from '../src/scorelink.js'
import { shareCardPng } from '../src/share-card.js'

export async function onRequest({ request }) {
  if (!['GET', 'HEAD'].includes(request.method))
    return new Response(null, { status: 405, headers: { allow: 'GET, HEAD' } })
  const { info } = readScoreLink(new URL(request.url).searchParams)
  if (!info) return new Response(null, { status: 400 })
  return new Response(request.method === 'HEAD' ? null : await shareCardPng(info), {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=86400',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
