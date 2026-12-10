import { useEffect } from 'react'
import { useUI } from '../state/ui'

/** Applies the theme preference to <html data-theme> and follows the OS when set to "system". */
export function useApplyTheme() {
  const pref = useUI((s) => s.theme)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = pref === 'dark' || (pref === 'system' && mq.matches)
      document.documentElement.dataset.theme = dark ? 'dark' : 'light'
      document
        .querySelectorAll('meta[name="theme-color"]')
        .forEach((m) => m.setAttribute('content', dark ? '#000000' : '#f2f2f7'))
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [pref])
}

/**
 * True refraction (SVG displacement inside backdrop-filter) only renders in
 * Chromium. Safari/Firefox ignore or break it, so we opt in by feature check.
 */
export function enableRefractionIfSupported() {
  const brands = (navigator as Navigator & { userAgentData?: { brands: { brand: string }[] } }).userAgentData?.brands
  const chromium = brands?.some((b) => b.brand === 'Chromium') ?? false
  if (chromium) document.documentElement.classList.add('refraction')
}
