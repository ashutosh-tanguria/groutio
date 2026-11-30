import { expect, test } from '@playwright/test'

test('graphics presets change render resolution and persist', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Play Classic' })).toBeEnabled()
  await page.getByRole('button', { name: 'Settings' }).click()
  const graphics = page.getByLabel('Graphics')
  const canvas = page.locator('canvas')
  await graphics.selectOption('low')
  await expect(canvas).toHaveAttribute('data-quality', 'low')
  const lowWidth = await canvas.evaluate((element: HTMLCanvasElement) => element.width)
  await graphics.selectOption('high')
  await expect(canvas).toHaveAttribute('data-quality', 'high')
  await expect.poll(() => canvas.evaluate((element: HTMLCanvasElement) => element.width)).toBeGreaterThan(lowWidth)
  await page.reload()
  await expect(canvas).toHaveAttribute('data-quality', 'high')
  await page.getByRole('button', { name: 'Settings' }).click()
  await expect(graphics).toHaveValue('high')
})
