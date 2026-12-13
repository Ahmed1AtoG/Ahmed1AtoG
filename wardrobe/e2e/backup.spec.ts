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

test('reminds to back up an old closet, and can be put off', async ({ page }) => {
  const errors = watchErrors(page)
  // The sample pieces are two months old and have never been backed up
  await seed(page)
  const reminder = page.getByRole('region', { name: 'Backup reminder' })
  await expect(reminder).toBeVisible()
  await expect(reminder).toContainText('only on this phone')

  // Later: gone, and still gone after a reload
  await reminder.getByRole('button', { name: 'Later' }).click()
  await expect(reminder).toBeHidden()
  const snooze = await page.evaluate(() => localStorage.getItem('wardrobe-backup-snooze'))
  expect(Math.round((new Date(snooze + 'T12:00').getTime() - Date.now()) / 864e5)).toBeGreaterThanOrEqual(6)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Closet' })).toBeVisible()
  await expect(reminder).toBeHidden()

  // Once the snooze runs out it's back, and backing up from it clears it
  await page.evaluate(() => {
    const d = new Date()
    d.setDate(d.getDate() - 1)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    localStorage.setItem('wardrobe-backup-snooze', key)
  })
  await page.reload()
  await expect(reminder).toBeVisible()
  const download = page.waitForEvent('download')
  await reminder.getByRole('button', { name: 'Back Up' }).click()
  await download
  await expect(reminder).toBeHidden()
  await tab(page, 'Settings')
  await expect(page.getByRole('button', { name: /Back Up Now/ })).not.toContainText('Never')
  expect(errors).toEqual([])
})
