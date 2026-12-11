import { expect, test } from '@playwright/test'
import { tab } from './fixtures'

const PART = 4 * 1024 * 1024

test('the cutout model download survives a dropped connection', async ({ page, context }) => {
  test.setTimeout(150_000)
  await page.goto('/')
  await tab(page, 'Settings')
  await expect(page.getByText('Not Downloaded', { exact: true })).toBeVisible()

  // The connection drops after four pieces and doesn't come back while the app retries
  const ranges: string[] = []
  let cut = true
  await context.route(/isnet-general.*\.onnx\?dl/, async (route) => {
    const range = route.request().headers()['range'] ?? ''
    ranges.push(range)
    if (cut && ranges.length > 4) return route.abort('internetdisconnected')
    return route.continue()
  })
  await page.getByRole('button', { name: /Download Model/ }).click()
  await expect(page.getByText(/^Paused at \d+%$/)).toBeVisible({ timeout: 90_000 })
  await expect(page.getByRole('alert')).toContainText('Download paused')

  // Back online: it carries on from the fifth piece instead of starting over
  cut = false
  ranges.length = 0
  await page.getByRole('button', { name: 'Resume Download' }).click()
  await expect(page.getByText('On This Device', { exact: true })).toBeVisible({ timeout: 60_000 })
  expect(ranges[0]).toBe(`bytes=${4 * PART}-${5 * PART - 1}`)

  // Saved whole where the service worker serves it offline, and the pieces cleaned up
  const saved = await page.evaluate(async () => {
    const names = await caches.keys()
    const models = await caches.open('ml-models')
    const keys = (await models.keys()).map((k) => k.url).filter((u) => u.includes('isnet-general'))
    const bytes = keys.length ? (await (await models.match(keys[0]))!.arrayBuffer()).byteLength : 0
    return { names, keys, bytes }
  })
  expect(saved.names).not.toContain('model-parts')
  expect(saved.keys).toHaveLength(1)
  expect(saved.bytes).toBeGreaterThan(40_000_000)

  await page.reload()
  await tab(page, 'Settings')
  await expect(page.getByText('On This Device', { exact: true })).toBeVisible()
})
