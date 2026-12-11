import { expect, test } from '@playwright/test'
import { counts, seed, tab, watchErrors } from './fixtures'

test('keeps separate closets, each with its own backups', async ({ page }) => {
  const errors = watchErrors(page)
  await seed(page)
  await tab(page, 'Settings')
  await expect(page.getByRole('button', { name: /My Closet/ })).toHaveCount(0) // the open closet isn't a button

  // A backup of the first closet, to open later as a closet of its own
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: /Back Up Now/ }).click()
  const file = await (await download).path()
  expect((await download).suggestedFilename()).toMatch(/^wardrobe-backup-\d{4}-\d\d-\d\d\.json$/)

  // New, empty closet: the app reopens in it
  await page.getByRole('button', { name: 'New Closet', exact: true }).click()
  await page.getByRole('textbox', { name: 'Closet name' }).fill('Sara')
  await page.getByRole('dialog', { name: 'New Closet' }).getByRole('button', { name: 'Create' }).click()
  await page.waitForLoadState()
  await expect(page.getByRole('heading', { name: 'Sara' })).toBeVisible()
  await expect(
    page
      .getByText('Your closet is empty')
      .or(page.getByRole('button', { name: /Add First Item/ }))
      .first(),
  ).toBeVisible()

  // Its backups are named after it
  await tab(page, 'Settings')
  const d2 = page.waitForEvent('download')
  await page.getByRole('button', { name: /Back Up Now/ }).click()
  expect((await d2).suggestedFilename()).toMatch(/^wardrobe-sara-/)

  // The first closet is untouched
  await page.getByRole('button', { name: /My Closet/ }).click()
  await page.waitForLoadState()
  await expect(page.getByRole('heading', { name: 'My Closet' })).toBeVisible()
  expect(await counts(page)).toMatchObject({ items: 8, outfits: 2 })

  // Open the earlier backup as a third closet
  await tab(page, 'Settings')
  await page.getByTestId('open-backup-input').setInputFiles(file)
  await page.waitForLoadState()
  await expect(page.getByRole('heading', { name: 'Restored Closet' })).toBeVisible()
  await expect(page.getByRole('button', { name: /White Tee/ })).toBeVisible()

  // Rename it, then delete Sara's from it
  await tab(page, 'Settings')
  await page.getByRole('button', { name: 'Edit Closets' }).click()
  await page.getByRole('textbox', { name: 'Name of Restored Closet' }).fill('Copy')
  await page.getByRole('button', { name: 'Delete Sara' }).click()
  await page.getByRole('button', { name: 'Tap again to delete Sara' }).click()
  await page.getByRole('button', { name: 'Done' }).click()
  const closets = page.getByRole('region').or(page.locator('section')).filter({ hasText: 'Closets' }).first()
  await expect(closets).toContainText('Copy')
  await expect(closets).not.toContainText('Sara')
  const dbs = await page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name))
  expect(dbs.some((n) => n?.includes('wardrobe-') && n !== 'wardrobe')).toBe(true)
  expect(dbs).toHaveLength(2)
  expect(errors).toEqual([])
})
