/* global __PIPI_AUTH__ */
import { HTML_LANG } from './i18n.js'

export const AUTH_REQUIRED = typeof __PIPI_AUTH__ !== 'undefined' && __PIPI_AUTH__

async function request(path, body) {
  try {
    const response = await fetch('/api/auth/' + path, {
      credentials: 'same-origin',
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
      ...(body === undefined ? {} : {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
    })
    return response.ok ? await response.json() : { error: response.status }
  } catch {
    return { error: 0 }
  }
}

export const session = () => request('session')
export const setNickname = (accountId, name) => request('name', { accountId, name })
export const logout = accountId => request('logout', { accountId })

let gis
function loadGoogle() {
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id)
  if (!gis) {
    gis = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      const fail = () => {
        clearTimeout(timer)
        script.remove()
        reject(new Error('Google Sign-In unavailable'))
      }
      const timer = setTimeout(fail, 10000)
      script.src = 'https://accounts.google.com/gsi/client'
      script.async = true
      script.onload = () => {
        clearTimeout(timer)
        if (window.google?.accounts?.id) resolve(window.google.accounts.id)
        else fail()
      }
      script.onerror = fail
      document.head.append(script)
    }).catch(error => {
      gis = null
      throw error
    })
  }
  return gis
}

export function preloadGoogle() {
  loadGoogle().catch(() => {})
}

export async function googleButton(element, lang, onResult, deleteAccountId) {
  try {
    const [google, challenge] = await Promise.all([loadGoogle(), request('challenge', {})])
    if (!element.isConnected) return
    if (challenge.error !== undefined) return onResult(challenge)
    google.initialize({
      client_id: challenge.clientId,
      nonce: challenge.nonce,
      auto_select: false,
      button_auto_select: false,
      callback: async ({ credential }) => {
        if (!credential || !element.isConnected || element.dataset.pending) return
        element.dataset.pending = 'true'
        const result = await request(deleteAccountId ? 'delete' : 'google', {
          credential,
          ...(deleteAccountId ? { accountId: deleteAccountId } : {}),
        })
        if (element.isConnected) onResult(result)
      },
    })
    element.innerHTML = ''
    const width = Math.min(280, Math.max(220, Math.floor((element.parentElement?.clientWidth || 280) - 8)))
    google.renderButton(element, {
      // The wide button may greet him by name and address: not in front of a camera.
      ...(document.body.classList.contains('streaming') && { type: 'icon' }),
      theme: 'filled_black',
      size: 'large',
      shape: 'pill',
      width,
      logo_alignment: 'left',
      text: deleteAccountId ? 'signin_with' : 'continue_with',
      locale: HTML_LANG[lang] || lang,
    })
  } catch {
    if (element.isConnected) onResult({ error: 0 })
  }
}

export function disableGoogleAutoSelect() {
  window.google?.accounts?.id?.disableAutoSelect()
}
