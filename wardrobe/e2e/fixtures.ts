import { expect, type Page } from '@playwright/test'

/** Sample closet: shapes drawn on a canvas, so the tests need no image files. */
const PIECES = [
  { name: 'White Tee', category: 'top', color: '#f4f4f1', shape: 'tee', seasons: ['summer', 'spring'] },
  { name: 'Navy Tee', category: 'top', color: '#1f2a5a', shape: 'tee', seasons: [] },
  { name: 'Blue Jeans', category: 'bottom', color: '#3d6ea8', shape: 'pants', seasons: [] },
  { name: 'Black Trousers', category: 'bottom', color: '#222', shape: 'pants', seasons: ['autumn', 'winter'] },
  { name: 'White Sneakers', category: 'shoes', color: '#f1f1ee', shape: 'shoe', seasons: [] },
  { name: 'Brown Boots', category: 'shoes', color: '#6b4428', shape: 'shoe', seasons: ['autumn', 'winter'] },
  { name: 'Denim Jacket', category: 'outerwear', color: '#5b7fae', shape: 'tee', seasons: ['autumn', 'winter'] },
  { name: 'Tan Tote', category: 'bag', color: '#b9824d', shape: 'bag', seasons: [] },
] as const

export type SeedOptions = { outfits?: boolean }

/** Opens the app on a fresh closet filled with the sample pieces (and a couple of outfits). */
export async function seed(page: Page, { outfits = true }: SeedOptions = {}) {
  await page.goto('/')
  // Let the app create its database first
  await expect(page.locator('nav')).toBeVisible()
  await page.evaluate(
    async ({ pieces, outfits }) => {
      const draw = (shape: string, color: string) => {
        const c = document.createElement('canvas')
        c.width = c.height = 240
        const g = c.getContext('2d')!
        g.fillStyle = color
        g.strokeStyle = 'rgba(0,0,0,.25)'
        g.lineWidth = 3
        g.beginPath()
        if (shape === 'tee') {
          g.moveTo(80, 30)
          g.lineTo(160, 30)
          g.lineTo(220, 80)
          g.lineTo(190, 110)
          g.lineTo(170, 95)
          g.lineTo(170, 220)
          g.lineTo(70, 220)
          g.lineTo(70, 95)
          g.lineTo(50, 110)
          g.lineTo(20, 80)
        } else if (shape === 'pants') {
          g.moveTo(70, 10)
          g.lineTo(170, 10)
          g.lineTo(185, 230)
          g.lineTo(130, 230)
          g.lineTo(120, 90)
          g.lineTo(110, 230)
          g.lineTo(55, 230)
        } else if (shape === 'shoe') {
          g.moveTo(20, 150)
          g.lineTo(110, 150)
          g.lineTo(150, 120)
          g.lineTo(220, 160)
          g.lineTo(220, 190)
          g.lineTo(20, 190)
        } else {
          g.moveTo(40, 90)
          g.lineTo(200, 90)
          g.lineTo(190, 220)
          g.lineTo(50, 220)
        }
        g.closePath()
        g.fill()
        g.stroke()
        return new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/png'))
      }
      const db: IDBDatabase = await new Promise((res, rej) => {
        const r = indexedDB.open('wardrobe')
        r.onsuccess = () => res(r.result)
        r.onerror = () => rej(r.error)
      })
      const now = Date.now()
      const old = now - 60 * 864e5
      const items = []
      for (const [i, p] of pieces.entries()) {
        items.push({
          id: `item-${i}`,
          createdAt: old + i,
          updatedAt: old + i,
          deletedAt: null,
          syncedAt: null,
          photo: null,
          cutout: await draw(p.shape, p.color),
          name: p.name,
          category: p.category,
          subcategory: null,
          colors: [p.color],
          seasons: [...p.seasons],
          brand: null,
          tags: [],
          favorite: false,
        })
      }
      const tx = db.transaction(['items', 'outfits', 'wears'], 'readwrite')
      for (const s of ['items', 'outfits', 'wears']) tx.objectStore(s).clear()
      for (const it of items) tx.objectStore('items').put(it)
      if (outfits) {
        const o = (id: string, name: string, itemIds: string[]) => ({
          id,
          name,
          itemIds,
          mode: 'rows',
          layers: [],
          preview: null,
          tags: [],
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
          syncedAt: null,
        })
        tx.objectStore('outfits').put(o('outfit-0', 'Weekend', ['item-0', 'item-2', 'item-4']))
        tx.objectStore('outfits').put(o('outfit-1', 'Office', ['item-1', 'item-3', 'item-5', 'item-6']))
      }
      await new Promise((r) => (tx.oncomplete = r))
      db.close()
    },
    { pieces: PIECES.map((p) => ({ ...p, seasons: [...p.seasons] })), outfits },
  )
  await page.reload()
  await expect(page.locator('nav')).toBeVisible()
}

export const tab = (page: Page, name: string) => page.locator('nav').getByRole('button', { name, exact: true }).click()

/** A JPEG of a shirt laid on a textured, bedsheet-like background: what someone would photograph. */
export async function garmentPhoto(page: Page): Promise<Buffer> {
  const b64 = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = 900
    c.height = 1200
    const g = c.getContext('2d')!
    // Light linen texture
    g.fillStyle = '#e9e4da'
    g.fillRect(0, 0, c.width, c.height)
    for (let i = 0; i < 6000; i++) {
      g.fillStyle = `rgba(120,110,95,${Math.random() * 0.08})`
      g.fillRect(Math.random() * c.width, Math.random() * c.height, 2 + Math.random() * 40, 1)
    }
    // A red shirt, centred, with a soft shadow
    g.shadowColor = 'rgba(0,0,0,.25)'
    g.shadowBlur = 30
    g.shadowOffsetY = 10
    g.fillStyle = '#c8322f'
    g.beginPath()
    const pts = [
      [330, 220],
      [570, 220],
      [760, 380],
      [670, 470],
      [610, 420],
      [610, 980],
      [290, 980],
      [290, 420],
      [230, 470],
      [140, 380],
    ]
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
    g.closePath()
    g.fill()
    return c.toDataURL('image/jpeg', 0.9).split(',')[1]
  })
  return Buffer.from(b64, 'base64')
}

/** Collects uncaught errors and console errors, to assert a flow ran cleanly. */
export function watchErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text())
  })
  return errors
}

/** Counts of live records in the app's database */
export function counts(page: Page) {
  return page.evaluate(
    () =>
      new Promise<Record<string, number>>((res) => {
        const r = indexedDB.open('wardrobe')
        r.onsuccess = () => {
          const db = r.result
          const tx = db.transaction(['items', 'outfits', 'wears'])
          const out: Record<string, number> = {}
          for (const s of ['items', 'outfits', 'wears']) {
            tx.objectStore(s).getAll().onsuccess = (e) => {
              out[s] = (e.target as IDBRequest<{ deletedAt: number | null }[]>).result.filter(
                (x) => !x.deletedAt,
              ).length
            }
          }
          tx.oncomplete = () => {
            db.close()
            res(out)
          }
        }
      }),
  )
}
