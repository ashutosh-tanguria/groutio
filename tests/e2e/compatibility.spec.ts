import { expect, test } from '@playwright/test'

test('shows recovery when WebGL 2 is unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, mode: string, ...options: unknown[]) {
      if (mode === 'webgl2') return null
      return Reflect.apply(original, this, [mode, ...options])
    } as typeof original
  })
  await page.goto('./')
  await expect(page.getByRole('alert')).toContainText('WebGL 2')
  await expect(page.getByRole('button', { name: 'Reload page' })).toBeVisible()
  await expect(page.locator('.arena canvas')).toHaveCount(0)
})

test('a restored GPU context resumes the same paused run', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Play Brainrot' }).click()
  const clock = page.getByRole('timer')
  const canLose = await page.locator('.arena canvas').evaluate((canvas: HTMLCanvasElement) => {
    const extension = canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')
    if (!extension) return false
    canvas.addEventListener('test-restore-context', () => extension.restoreContext(), { once: true })
    extension.loseContext()
    return true
  })
  test.skip(!canLose, 'Graphics backend has no context-loss testing extension')
  await expect(page.getByRole('dialog', { name: 'Graphics connection lost' })).toBeVisible()
  const paused = await clock.textContent()
  await page.waitForTimeout(700)
  expect(await clock.textContent()).toBe(paused)
  await page.locator('.arena canvas').dispatchEvent('test-restore-context')
  await expect(page.getByRole('dialog', { name: 'Graphics connection lost' })).toBeHidden()
  await page.getByRole('button', { name: 'Resume', exact: true }).click()
  await expect(clock).not.toHaveText(paused!)
})

test('share rejection leaves a usable image and a copyable link', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperties(navigator, {
      share: { value: async ({ files }: ShareData) => {
        if (!files?.[0] || files[0].type !== 'image/png') throw new Error('Expected a PNG')
        throw new DOMException('Blocked', 'NotAllowedError')
      } },
      canShare: { value: ({ files }: ShareData) => !!files?.length },
      clipboard: { value: { writeText: async () => { throw new Error('Blocked') } } },
    })
  })
  await page.goto('./?play=asmr')
  await page.getByRole('button', { name: 'Play shared game' }).click()
  await page.getByRole('button', { name: 'Finish session' }).click()
  await page.getByRole('button', { name: 'Share image' }).click()
  await expect(page.getByText('Sharing is unavailable here')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Open image' })).toHaveAttribute('href', /^blob:/)
  await page.getByRole('button', { name: 'Copy game link' }).click()
  await expect(page.getByLabel('Game link', { exact: true })).toHaveValue(new URL('./', page.url()).href)
})

test('backgrounding freezes a run and suspends audio until a resume gesture', async ({ page }) => {
  await page.addInitScript(() => {
    const track = () => {
      const count = Number(document.documentElement.dataset.suspends ?? 0)
      document.documentElement.dataset.suspends = String(count + 1)
    }
    const suspend = AudioContext.prototype.suspend
    AudioContext.prototype.suspend = function () { track(); return suspend.call(this) }
  })
  await page.goto('./?play=brainrot')
  await page.getByRole('button', { name: 'Play shared game' }).click()
  const pause = page.getByRole('button', { name: 'Pause', exact: true })
  await expect(pause).toBeVisible()
  await pause.click()
  const resume = page.getByRole('button', { name: 'Resume', exact: true })
  await resume.click()
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  const clock = page.getByRole('timer')
  const paused = await clock.textContent()
  await expect(resume).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-suspends', '1')
  await page.waitForTimeout(600)
  expect(await clock.textContent()).toBe(paused)
  await page.evaluate(() => {
    Reflect.deleteProperty(document, 'hidden')
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await resume.click()
  await expect(clock).not.toHaveText(paused!)
})

test('play becomes available after a throttled cold load', async ({ page }) => {
  const connection = await page.context().newCDPSession(page)
  await connection.send('Network.emulateNetworkConditions', {
    offline: false, latency: 140, downloadThroughput: 125_000, uploadThroughput: 45_000,
  })
  await page.goto('./', { waitUntil: 'domcontentloaded' })
  const loading = page.getByRole('progressbar', { name: 'Arena models loaded' })
  await expect(loading).toBeVisible()
  await expect(page.getByRole('button', { name: 'Play Brainrot' })).toBeEnabled({ timeout: 30_000 })
  await expect(loading).toBeHidden()
})

test.describe('safe areas', () => {
  test.use({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true })

  test('places both thumbs and pause inside landscape insets', async ({ page }) => {
    const emulation = await page.context().newCDPSession(page)
    await emulation.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 20, left: 40, right: 50, bottom: 24 } })
    await page.goto('./?play=brainrot')
    await page.getByRole('button', { name: 'Play shared game' }).click()
    const move = (await page.getByRole('group', { name: 'Move and aim' }).boundingBox())!
    const spray = (await page.getByRole('button', { name: 'Hold to spray' }).boundingBox())!
    const pause = (await page.getByRole('button', { name: 'Pause', exact: true }).boundingBox())!
    expect(move.x).toBeGreaterThanOrEqual(40)
    expect(move.y + move.height).toBeLessThanOrEqual(390 - 24)
    expect(spray.x + spray.width).toBeLessThanOrEqual(844 - 50)
    expect(pause.y).toBeGreaterThanOrEqual(20)
    expect(pause.x + pause.width).toBeLessThanOrEqual(844 - 50)
  })
})

test('preserves incompatible or corrupt saves across ordinary local writes', async ({ page }) => {
  const originals = { 'grout.profile': '{"version":99,"future":true}', 'grout.presentation': '{invalid' }
  await page.goto('./')
  await page.evaluate(saves => {
    for (const [key, raw] of Object.entries(saves)) localStorage.setItem(key, raw)
  }, originals)
  await page.reload()
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await page.getByLabel('Name on result cards').fill('Audit')
  await page.getByLabel('Name on result cards').press('Tab')
  await page.getByLabel('Graphics').selectOption('low')
  await expect(page.getByRole('status').filter({ hasText: 'Some changes stayed in this session' })).toBeVisible()
  expect(await page.evaluate(keys => Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)])), Object.keys(originals))).toEqual(originals)
  await page.getByRole('button', { name: 'Clear progress', exact: true }).click()
  await page.getByRole('button', { name: 'Erase local progress', exact: true }).click()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('grout.profile')!).version)).toBe(2)
})
