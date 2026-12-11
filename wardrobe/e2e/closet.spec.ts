import { expect, test } from '@playwright/test'
import { counts, garmentPhoto, seed, watchErrors } from './fixtures'

test('adds a piece from a photo, cuts it out and touches it up', async ({ page }) => {
  const errors = watchErrors(page)
  await seed(page, { outfits: false })
  const photo = await garmentPhoto(page)

  await page.getByRole('button', { name: 'Add item' }).click()
  await page.getByTestId('library-input').setInputFiles({ name: 'shirt.jpg', mimeType: 'image/jpeg', buffer: photo })
  await expect(page.getByRole('dialog', { name: 'New Item' })).toBeVisible({ timeout: 90_000 })
  // The model found the shirt: no warning, background removal on
  await expect(page.getByText(/isn't available|Couldn't find/)).toHaveCount(0)
  await expect(page.getByRole('switch', { name: 'Remove background' })).toBeChecked()

  // Touch up: erase a stroke, then save it back to the new item
  await page.getByRole('button', { name: 'Touch Up Cutout' }).click()
  const stage = page.getByTestId('touchup-stage')
  await expect(page.getByRole('button', { name: 'Done' })).toBeEnabled()
  const box = (await stage.boundingBox())!
  await page.mouse.move(box.x + box.width / 2 - 40, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2, { steps: 8 })
  await page.mouse.up()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeEnabled()
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page.getByRole('dialog', { name: 'Touch Up Cutout' })).toHaveCount(0)

  await page.getByRole('button', { name: 'Top', exact: true }).click()
  await page.getByRole('textbox', { name: 'Name' }).fill('Red Shirt')
  await page.getByRole('textbox', { name: 'Price' }).fill('350')
  await page.getByRole('button', { name: 'Add', exact: true }).click()

  await expect(page.getByRole('button', { name: /Red Shirt/ })).toBeVisible()
  expect((await counts(page)).items).toBe(9)
  const saved = await page.evaluate(
    () =>
      new Promise<{ box: unknown; price: number }>((res) => {
        const r = indexedDB.open('wardrobe')
        r.onsuccess = () => {
          r.result.transaction('items').objectStore('items').getAll().onsuccess = (e) => {
            const it = (e.target as IDBRequest).result.find((i: { name: string }) => i.name === 'Red Shirt')
            res({ box: it.cutoutBox, price: it.price })
          }
        }
      }),
  )
  expect(saved.price).toBe(350)
  expect(saved.box).toMatchObject({ x: expect.any(Number), w: expect.any(Number) })
  expect(errors).toEqual([])
})

test('edits and deletes a piece', async ({ page }) => {
  const errors = watchErrors(page)
  await seed(page)
  await page.getByRole('button', { name: /Navy Tee/ }).click()
  await page.getByRole('button', { name: 'Edit' }).click()
  await page.getByRole('textbox', { name: 'Name' }).fill('Navy Polo')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { name: 'Navy Polo' })).toBeVisible()
  await page.getByRole('button', { name: 'Delete' }).click()
  await page.getByRole('button', { name: 'Tap Again' }).click()
  await expect(page.getByRole('button', { name: /Navy Polo/ })).toHaveCount(0)
  expect((await counts(page)).items).toBe(7)
  expect(errors).toEqual([])
})
