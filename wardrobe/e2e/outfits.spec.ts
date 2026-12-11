import { expect, test } from '@playwright/test'
import { counts, seed, tab, watchErrors } from './fixtures'

test('builds an outfit in Mix & Match, wears it and sees it in the calendar', async ({ page }) => {
  const errors = watchErrors(page)
  await seed(page, { outfits: false })
  await tab(page, 'Create')
  await page.getByRole('tab', { name: 'Mix & Match' }).click()
  await page.getByRole('button', { name: 'Shuffle' }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await page.getByRole('button', { name: 'Save Outfit' }).click()
  await expect(page.getByRole('status')).toContainText('Saved')
  expect((await counts(page)).outfits).toBe(1)

  await page.getByRole('status').getByRole('button', { name: 'View' }).click()
  await page.getByRole('button', { name: 'Wore It Today' }).click()
  await expect(page.getByRole('button', { name: 'Worn Today' })).toBeDisabled()
  expect((await counts(page)).wears).toBe(1)

  await page.keyboard.press('Escape')
  await tab(page, 'Calendar')
  await expect(page.getByRole('button', { name: /Today\s*Logged/ })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Most Worn' })).toBeVisible()
  expect(errors).toEqual([])
})

test('logs a past day by picking pieces, then changes and removes it', async ({ page }) => {
  const errors = watchErrors(page)
  await seed(page)
  await tab(page, 'Calendar')
  // Yesterday may be last month; go there if so
  const yesterday = new Date(Date.now() - 864e5)
  if (yesterday.getMonth() !== new Date().getMonth()) await page.getByRole('button', { name: 'Previous month' }).click()
  const label = yesterday.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })
  await page.getByRole('button', { name: label, exact: true }).click()

  await page.getByRole('tab', { name: 'Pick Pieces' }).click()
  const sheet = page.getByRole('dialog', { name: label })
  await sheet.getByRole('button', { name: 'White Tee' }).click()
  await sheet.getByRole('button', { name: 'Blue Jeans' }).click()
  await sheet.getByRole('button', { name: 'Log 2' }).click()
  await expect(page.getByRole('button', { name: `${label}, 2 pieces worn` })).toBeVisible()

  await page.getByRole('button', { name: `${label}, 2 pieces worn` }).click()
  await page.getByRole('button', { name: 'Change' }).click()
  await sheet.getByRole('button', { name: 'White Sneakers' }).click()
  await sheet.getByRole('button', { name: 'Log 3' }).click()
  await expect(page.getByRole('button', { name: `${label}, 3 pieces worn` })).toBeVisible()

  await page.getByRole('button', { name: `${label}, 3 pieces worn` }).click()
  await page.getByRole('button', { name: 'Remove' }).click()
  await expect(page.getByRole('button', { name: label, exact: true })).toBeVisible()
  expect((await counts(page)).wears).toBe(0)
  expect(errors).toEqual([])
})

test('lays out an outfit on the canvas and saves it', async ({ page }) => {
  const errors = watchErrors(page)
  await seed(page, { outfits: false })
  await tab(page, 'Create')
  await page.getByRole('tab', { name: 'Canvas' }).click()
  for (const name of ['White Tee', 'Blue Jeans', 'White Sneakers'])
    await page.getByRole('button', { name }).first().click()
  await expect(page.locator('[data-layer]')).toHaveCount(3)
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await page.getByRole('button', { name: 'Save Outfit' }).click()
  await expect(page.getByRole('status')).toContainText('Saved')
  const outfits = await counts(page)
  expect(outfits.outfits).toBe(1)
  expect(errors).toEqual([])
})

test('dresses the model, swapping a piece for another of its kind', async ({ page }) => {
  const errors = watchErrors(page)
  await seed(page, { outfits: false })
  await tab(page, 'Create')
  await page.getByRole('tab', { name: 'Canvas' }).click()
  const model = page.getByRole('button', { name: 'Model' })
  await expect(model).toHaveAttribute('aria-pressed', 'true')
  for (const name of ['Blue Jeans', 'White Sneakers', 'White Tee'])
    await page.getByRole('button', { name: `Add ${name}` }).click()
  await expect(page.locator('[data-layer]')).toHaveCount(3)
  // A second top takes the first one's place on the model
  await page.getByRole('button', { name: 'Add Navy Tee' }).click()
  await expect(page.locator('[data-layer]')).toHaveCount(3)
  await expect(page.getByRole('button', { name: 'Add White Tee' })).toBeVisible()
  // The top hangs above the trousers, the shoes stand below them
  const ys = await page
    .locator('[data-layer]')
    .evaluateAll((els) =>
      Object.fromEntries(els.map((e) => [e.getAttribute('data-layer'), e.getBoundingClientRect().top])),
    )
  expect(ys['item-1']).toBeLessThan(ys['item-2'])
  expect(ys['item-2']).toBeLessThan(ys['item-4'])

  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await page.getByRole('button', { name: 'Save Outfit' }).click()
  await expect(page.getByRole('status')).toContainText('Saved')
  const figure = await page.evaluate(async () => {
    const r = indexedDB.open('wardrobe')
    await new Promise((res) => (r.onsuccess = res))
    const all: { figure?: boolean }[] = await new Promise((res) => {
      const q = r.result.transaction('outfits').objectStore('outfits').getAll()
      q.onsuccess = () => res(q.result)
    })
    r.result.close()
    return all.map((o) => o.figure)
  })
  expect(figure).toEqual([true])

  // Off: pieces are laid out freely again
  await model.click()
  await expect(model).toHaveAttribute('aria-pressed', 'false')
  expect(errors).toEqual([])
})

test('dresses for the weather', async ({ page, context }) => {
  const errors = watchErrors(page)
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({ latitude: 30.0444, longitude: 31.2357 })
  let url = ''
  await page.route('https://api.open-meteo.com/**', (route) => {
    url = route.request().url()
    return route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        current: { temperature_2m: 6, weather_code: 61 },
        daily: {
          apparent_temperature_max: [7],
          apparent_temperature_min: [1],
          precipitation_probability_max: [80],
        },
      }),
    })
  })
  await seed(page, { outfits: false })
  await tab(page, 'Create')
  await page.getByRole('tab', { name: 'Mix & Match' }).click()
  await page.getByRole('button', { name: 'Dress for the Weather' }).click()
  await page.getByRole('button', { name: 'Dress Me' }).click()
  // Only rounded coordinates leave the device
  expect(url).toContain('latitude=30.04')
  expect(url).toContain('longitude=31.24')
  // Cold and wet: a jacket row appears, and the summer-only tee is never picked
  await expect(page.getByRole('region', { name: 'Outerwear' })).toBeVisible()
  const top = page.getByRole('region', { name: 'Tops' }).getByRole('option', { selected: true })
  for (let i = 0; i < 4; i++) {
    await expect(top).toHaveAccessibleName(/Navy Tee/)
    await page.getByRole('button', { name: 'Shuffle' }).click()
  }
  expect(errors).toEqual([])
})
