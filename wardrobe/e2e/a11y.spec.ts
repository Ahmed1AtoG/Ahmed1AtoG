import AxeBuilder from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'
import { seed, tab } from './fixtures'

/** WCAG 2.1 A/AA checks on what's on screen; returns readable failures. */
async function audit(page: Page) {
  // Let entrance animations settle so colours are final
  await page.waitForTimeout(600)
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  return violations.map(
    (v) =>
      `${v.id}: ${v.help}\n  ${v.nodes
        .map((n) => n.target.join(' '))
        .slice(0, 5)
        .join('\n  ')}`,
  )
}

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`accessibility (${scheme})`, () => {
    test.use({ colorScheme: scheme })

    test.beforeEach(async ({ page }) => {
      await seed(page)
    })

    test('tabs', async ({ page }) => {
      const failures: string[] = []
      for (const name of ['Closet', 'Outfits', 'Create', 'Calendar', 'Settings']) {
        await tab(page, name)
        failures.push(...(await audit(page)).map((f) => `[${name}] ${f}`))
      }
      await tab(page, 'Create')
      await page.getByRole('tab', { name: 'Canvas' }).click()
      failures.push(...(await audit(page)).map((f) => `[Canvas] ${f}`))
      expect(failures).toEqual([])
    })

    test('sheets', async ({ page }) => {
      const failures: string[] = []
      const check = async (label: string) => failures.push(...(await audit(page)).map((f) => `[${label}] ${f}`))

      await page.getByRole('button', { name: 'White Tee' }).click()
      await check('Item')
      await page.keyboard.press('Escape')

      await page.getByRole('button', { name: 'Add item' }).click()
      await check('Add')
      await page.keyboard.press('Escape')

      await tab(page, 'Outfits')
      await page.getByRole('button', { name: 'Weekend' }).click()
      await check('Outfit')
      await page.keyboard.press('Escape')

      await tab(page, 'Calendar')
      await page.getByRole('button', { name: /^Today/ }).click()
      await check('Day')
      expect(failures).toEqual([])
    })
  })
}
