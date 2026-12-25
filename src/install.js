// Installing to the home screen, and the service worker that makes the installed game work offline.
const web = !__PIPI_API__ // a native shell has its own of both
let offered = null // the browser's install prompt, kept for the button
let installed = false
let changed = () => {}
export const onInstallChange = (listener) => (changed = listener)

const standalone = () => !!globalThis.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true
// iPhone and iPad have no prompt: Safari installs from its Share sheet. An iPad calls itself a Mac.
const iosSafari = () => {
  const ua = navigator.userAgent
  const apple = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
  return apple && /Safari\//.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(ua) && /^https?:/.test(location.protocol)
}

// false, true (the browser can prompt) or 'ios' (only instructions can be given).
export function canInstall() {
  if (!web || installed || standalone()) return false
  if (offered) return true
  return iosSafari() ? 'ios' : false
}
// Prompts if it can; 'ios' tells the caller to show the instructions.
export function install() {
  const can = canInstall()
  if (can !== true) return can
  const prompt = offered
  offered = null // a prompt can be used once
  Promise.resolve(prompt.prompt()).catch(() => {}).finally(() => changed())
  return can
}

addEventListener('beforeinstallprompt', (event) => {
  if (!web) return
  event.preventDefault()
  offered = event
  changed()
})
addEventListener('appinstalled', () => {
  installed = true
  offered = null
  changed()
})

// On localhost only with #sw, so tests that stand in for the server see every request.
const local = ['localhost', '127.0.0.1'].includes(location.hostname)
if (web && navigator.serviceWorker && (local ? location.hash.includes('sw') : location.protocol === 'https:')) {
  const register = async () => {
    try {
      await navigator.serviceWorker.register('/sw.js')
      // Every picture is fetched ahead only for the installed game, and never on a data saver.
      if (!standalone() || navigator.connection?.saveData) return
      const ready = await navigator.serviceWorker.ready
      ready.active?.postMessage({ type: 'fill' })
    } catch {}
  }
  if (document.readyState === 'complete') register()
  else addEventListener('load', register, { once: true })
}
