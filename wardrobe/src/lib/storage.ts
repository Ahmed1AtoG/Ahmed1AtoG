import { useEffect, useState } from 'react'

/**
 * Asks the browser to keep the closet even when space runs low. Safari can
 * otherwise clear a website's data after weeks without a visit; apps added to
 * the Home Screen are kept either way.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (await navigator.storage?.persisted?.()) return true
    return (await navigator.storage?.persist?.()) ?? false
  } catch {
    return false
  }
}

const isInstalled = () =>
  window.matchMedia?.('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

/** 'protected' when the browser promised to keep data, or the app runs from the Home Screen. */
export function useStorageStatus() {
  const [status, setStatus] = useState<'protected' | 'unprotected' | 'unknown'>('unknown')
  useEffect(() => {
    let live = true
    requestPersistentStorage().then((ok) => live && setStatus(ok || isInstalled() ? 'protected' : 'unprotected'))
    return () => {
      live = false
    }
  }, [])
  return status
}
