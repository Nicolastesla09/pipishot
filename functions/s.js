// Cloudflare Pages Function for /s: the public score preview page (Open Graph tags for Facebook, X,
// Telegram…; people are sent on to the game). No bindings, no secrets: it only reads the query.
import { scoreResponse } from '../src/scorelink.js'
export const onRequest = ({ request }) => scoreResponse(request)
