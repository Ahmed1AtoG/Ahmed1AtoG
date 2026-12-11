/** "1,250", "1250.5", "EGP 300" → a number; blank → null. Commas are read as thousands separators unless they look decimal. */
export function parsePrice(text: string): number | null {
  const t = text.replace(/[^\d.,]/g, '')
  if (!t) return null
  const normalized = /,\d{1,2}$/.test(t) && !t.includes('.') ? t.replace(',', '.') : t.replace(/,/g, '')
  const n = Number(normalized)
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null
}
