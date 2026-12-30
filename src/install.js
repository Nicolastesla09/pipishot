// Browser installation stays native. The service worker also supports offline play.
const web = !__PIPI_API__
const standalone = () => !!globalThis.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true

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
