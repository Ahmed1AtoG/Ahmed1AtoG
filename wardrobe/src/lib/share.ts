/**
 * Hands a file to the share sheet (Save to Files, Photos, AirDrop, Messages)
 * where the browser has one, and downloads it otherwise.
 */
export async function shareFile(file: File, title: string): Promise<'shared' | 'cancelled'> {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title })
      return 'shared'
    } catch (err) {
      if ((err as Error).name === 'AbortError') return 'cancelled'
      // No share sheet for this file type: fall back to a download
    }
  }
  const url = URL.createObjectURL(file)
  const a = Object.assign(document.createElement('a'), { href: url, download: file.name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return 'shared'
}

/** "Dinner" → "dinner.png" */
export const imageFileName = (name: string) =>
  (name.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'outfit') + '.png'
