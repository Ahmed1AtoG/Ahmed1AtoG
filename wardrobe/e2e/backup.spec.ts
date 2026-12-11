import { expect, test } from '@playwright/test'
import { counts, seed, tab, watchErrors } from './fixtures'

test('backs up, survives a wiped device and restores', async ({ page }) => {
  const errors = watchErrors(page)
  await seed(page)
  await page.evaluate(async () => {
    // A calendar day too, so the backup carries all three kinds of records
    const r = indexedDB.open('wardrobe')
    await new Promise((res) => (r.onsuccess = res))
    const tx = r.result.transaction('wears', 'readwrite')
    tx.objectStore('wears').put({
      id: 'w1',
      date: '2026-01-02',
      itemIds: ['item-0'],
      outfitId: null,
      createdAt: 1,
      updatedAt: 1,
      deletedAt: null,
      syncedAt: null,
    })
    await new Promise((res) => (tx.oncomplete = res))
    r.result.close()
  })
  await tab(page, 'Settings')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: /Back Up Now/ }).click()
  const file = await (await download).path()
  await expect(page.getByRole('status').filter({ hasText: 'Backup' })).toBeVisible()

  // Wipe everything
  await page.evaluate(async () => {
    const r = indexedDB.open('wardrobe')
    await new Promise((res) => (r.onsuccess = res))
    const tx = r.result.transaction(['items', 'outfits', 'wears'], 'readwrite')
    for (const s of ['items', 'outfits', 'wears']) tx.objectStore(s).clear()
    await new Promise((res) => (tx.oncomplete = res))
    r.result.close()
  })
  expect(await counts(page)).toEqual({ items: 0, outfits: 0, wears: 0 })

  await page.getByTestId('restore-input').setInputFiles(file)
  await expect(
    page.getByRole('status').filter({ hasText: 'Restored 8 pieces, 2 outfits and 1 calendar day' }),
  ).toBeVisible()
  expect(await counts(page)).toEqual({ items: 8, outfits: 2, wears: 1 })

  // Restoring again changes nothing
  await page.getByTestId('restore-input').setInputFiles(file)
  await expect(page.getByRole('status').filter({ hasText: 'Already up to date' })).toBeVisible()

  // A file that isn't a backup is refused politely
  await page
    .getByTestId('restore-input')
    .setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{}') })
  await expect(page.getByRole('alert').filter({ hasText: "isn't a Wardrobe backup" })).toBeVisible()
  expect(errors).toEqual([])
})
