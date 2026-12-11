import { registerSW } from 'virtual:pwa-register'

/**
 * Registers the service worker and checks for a new version whenever the app
 * comes back to the foreground (and hourly while open). Home-screen apps on
 * iOS are rarely reloaded, so without this they keep showing the old version.
 * With autoUpdate, a found update installs and the page reloads into it.
 */
export function startUpdates() {
  registerSW({
    immediate: true,
    onRegisteredSW(url, reg) {
      if (!reg) return
      const check = async () => {
        if (!navigator.onLine || reg.installing) return
        // Skip when the server is unreachable; the next check will try again
        const res = await fetch(url, { cache: 'no-store' }).catch(() => null)
        if (res?.ok) await reg.update()
      }
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') void check()
      })
      setInterval(check, 60 * 60 * 1000)
    },
  })
}
