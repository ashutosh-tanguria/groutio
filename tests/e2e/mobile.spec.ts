import { expect, test } from '@playwright/test'

test.describe('mobile preferences', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

  test('mirrors floating controls and keeps Brainrot playable across rotation', async ({ page }, info) => {
    await page.goto('/')
    const play = page.getByRole('button', { name: 'Play Brainrot' })
    await expect(play).toBeEnabled()
    await page.screenshot({ path: info.outputPath('mobile-home.png') })
    await page.getByRole('button', { name: 'Settings', exact: true }).tap()
    await page.getByText('Touch controls', { exact: true }).tap()
    await page.getByLabel('Joystick position').selectOption('floating')
    await page.getByLabel('Left-handed layout').check()
    await page.screenshot({ path: info.outputPath('mobile-settings.png') })
    await page.reload()
    await play.tap()
    const joystick = page.getByRole('group', { name: 'Move and aim' })
    const spray = page.getByRole('button', { name: 'Hold to spray' })
    expect((await joystick.boundingBox())!.x).toBeGreaterThan((await spray.boundingBox())!.x)
    await expect(page.locator('.floating-stick.left-handed')).toBeVisible()
    await page.screenshot({ path: info.outputPath('brainrot-portrait.png') })
    const pad = (await joystick.boundingBox())!
    const x = pad.x + pad.width / 2
    const y = pad.y + pad.height / 2
    const input = await page.context().newCDPSession(page)
    await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    await input.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - 35, y }] })
    await expect(joystick.locator('.joystick-thumb')).not.toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)')
    await page.setViewportSize({ width: 844, height: 390 })
    await expect(joystick.locator('.joystick-thumb')).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)')
    await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect(spray).toBeInViewport()
    await page.screenshot({ path: info.outputPath('brainrot-landscape.png') })
    await page.getByRole('button', { name: 'Pause', exact: true }).tap()
    await page.getByRole('button', { name: 'Reset settings to defaults' }).tap()
    await page.getByRole('button', { name: 'Resume' }).tap()
    await expect(page.locator('.left-handed')).toHaveCount(0)
  })
})
