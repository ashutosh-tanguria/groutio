import { expect, test } from '@playwright/test'

test('Sandbox equips and resets powers from the game HUD', async ({ page }, info) => {
  const epoch = new Date('2026-01-01T00:00:00Z')
  await page.clock.install({ time: epoch })
  await page.clock.pauseAt(epoch.valueOf() + 10_000)
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Sandbox', exact: true })).toBeEnabled()
  await page.clock.fastForward(180)
  await page.screenshot({ path: info.outputPath('home.png') })
  for (const [id, name] of [['wave', 'Grout Tsunami'], ['giant', 'Groutzilla'], ['loader', 'JCB Rampage']]) {
    await page.getByRole('button', { name: 'Sandbox', exact: true }).click()
    await page.getByLabel('Sandbox power').selectOption(id)
    await page.getByRole('button', { name: 'Activate', exact: true }).click()
    await page.clock.fastForward(350)
    await expect(page.locator('.chaos-heading')).toContainText(name)
    for (let i = 0; i < 4; i++) await page.clock.fastForward(220)
    await page.screenshot({ path: info.outputPath(`${id}.png`) })
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Main menu', exact: true }).click()
  }
})
