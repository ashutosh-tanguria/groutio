import { expect, test, type Page } from '@playwright/test'

async function quickMatch(page: Page, rivals: string) {
  await page.goto('/')
  await page.getByText('Classic settings', { exact: true }).click()
  await page.getByLabel('Round', { exact: true }).selectOption('30', { timeout: 10_000 })
  await page.getByLabel('Bots', { exact: true }).selectOption(rivals, { timeout: 10_000 })
  return page.getByRole('button', { name: 'Play Classic' })
}

test('Classic plays a round, captures a loop, freezes on blur and replays from results', async ({ page }, info) => {
  test.setTimeout(120_000)
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  // Advance the fixed simulation independently of software WebGL frame delivery.
  const epoch = new Date('2026-01-01T00:00:00Z')
  await page.clock.install({ time: epoch })
  await page.clock.pauseAt(epoch.valueOf() + 10_000)
  const advance = async (milliseconds: number, frame = 400) => {
    for (let elapsed = 0; elapsed < milliseconds; elapsed += frame) {
      await page.clock.fastForward(Math.min(frame, milliseconds - elapsed))
    }
  }
  const play = await quickMatch(page, '1')
  await expect(play).toBeEnabled()
  await advance(40)
  await page.screenshot({ path: info.outputPath('classic-menu.png') })
  await play.focus()
  await page.keyboard.press('Enter')
  const timer = page.getByRole('timer')
  const turf = page.getByTestId('your-territory')
  await expect(timer).toHaveText('0:30')
  await expect(turf).toHaveText('1.0%')
  await expect(page.getByText('ROUND STARTS IN')).toBeVisible()
  await advance(3200)
  await expect(page.getByText('ROUND STARTS IN')).toBeHidden()

  for (const key of ['d', 's', 'a', 'w']) {
    await page.keyboard.down(key)
    await advance(650, 325)
    await page.keyboard.up(key)
  }
  await advance(120)
  await expect(turf).not.toHaveText('1.0%')
  await expect(page.locator('.toast')).toContainText('turf')
  await page.screenshot({ path: info.outputPath('classic-desktop.png') })

  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  const pause = page.getByRole('dialog', { name: 'On a chai break.' })
  await expect(pause).toBeVisible()
  const frozen = await timer.textContent()
  await advance(1200)
  await expect(timer).toHaveText(frozen!)
  await page.keyboard.press('Escape')
  await advance(1200)
  await expect(timer).not.toHaveText(frozen!)

  await advance(30_000)
  const replay = page.getByRole('button', { name: 'Play again' })
  await expect(replay).toBeVisible({ timeout: 80_000 })
  await expect(replay).toBeFocused()
  const results = page.getByRole('dialog')
  for (const label of ['Final turf', 'Tiles captured', 'Repairs', 'Score']) {
    await expect(results.getByText(label, { exact: true })).toBeVisible()
  }
  await page.screenshot({ path: info.outputPath('classic-results.png') })
  await results.getByText('Final standings').focus()
  await page.keyboard.press('Enter')
  await expect(results.getByText('Bunty')).toBeVisible()
  await replay.focus()
  await page.keyboard.press('Enter')
  await expect(timer).toHaveText('0:30')
  await expect(turf).toHaveText('1.0%')
  await expect(page.getByTestId('repairs')).toHaveText('0')
  await expect(results).toBeHidden()
  expect(errors).toEqual([])
})

test.describe('touch Classic', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })

  test('uses two thumbs in Classic and restarts cleanly after rotation', async ({ page }, info) => {
    test.setTimeout(110_000)
    const play = await quickMatch(page, '5')
    await play.tap()
    await expect(page.getByText('ROUND STARTS IN')).toBeHidden({ timeout: 10_000 })
    const stick = (await page.getByRole('group', { name: 'Move and aim' }).boundingBox())!
    const spray = page.getByRole('button', { name: 'Hold to spray' })
    const button = (await spray.boundingBox())!
    const left = { x: stick.x + stick.width - 8, y: stick.y + stick.height / 2, id: 1 }
    const right = { x: button.x + button.width / 2, y: button.y + button.height / 2, id: 2 }
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [left] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [left, right] })
    await expect(page.getByTestId('repairs')).not.toHaveText('0')
    await expect(page.getByTestId('supply')).not.toHaveText('100/100')
    await page.screenshot({ path: info.outputPath('classic-mobile-portrait.png') })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
    await expect(page.locator('.joystick-thumb')).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)')
    await page.setViewportSize({ width: 844, height: 390 })
    await expect(spray).toBeInViewport()
    await expect(page.getByRole('timer')).toBeInViewport()
    await page.screenshot({ path: info.outputPath('classic-mobile-landscape.png') })
    await page.getByRole('button', { name: 'Pause', exact: true }).tap()
    await page.getByRole('button', { name: 'Restart', exact: true }).tap()
    await expect(page.getByRole('timer')).toHaveText('0:30')
    await expect(page.getByTestId('repairs')).toHaveText('0')
    await expect(page.getByTestId('your-territory')).toHaveText('1.0%')
    await expect(page.getByText('ROUND STARTS IN')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Play again' })).toBeVisible({ timeout: 85_000 })
  })
})
