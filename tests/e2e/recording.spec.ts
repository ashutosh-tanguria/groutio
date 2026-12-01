import { textFor } from '../../src/i18n'
import { expect, test, type Page } from '@playwright/test'
import { readFile, stat } from 'node:fs/promises'

const { t } = textFor('en')

async function inspectVideo(page: Page, path: string, mime: string) {
  return page.evaluate(async ({ bytes, mime }) => {
    const video = document.createElement('video')
    video.muted = true
    const data = Uint8Array.from(atob(bytes), byte => byte.charCodeAt(0))
    const url = URL.createObjectURL(new Blob([data], { type: mime }))
    video.src = url
    try {
      await video.play()
      await new Promise<void>(resolve => video.requestVideoFrameCallback(() => resolve()))
      const canvas = document.createElement('canvas')
      canvas.width = 80
      canvas.height = 45
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(video, 0, 0, 80, 45)
      const pixels = ctx.getImageData(0, 0, 80, 45).data
      const colors = new Set<number>()
      for (let i = 0; i < pixels.length; i += 4) colors.add(pixels[i] * 65536 + pixels[i + 1] * 256 + pixels[i + 2])
      return { duration: video.duration, width: video.videoWidth, height: video.videoHeight, colors: colors.size, advanced: video.currentTime > 0 }
    } finally { video.pause(); video.removeAttribute('src'); video.load(); URL.revokeObjectURL(url) }
  }, { bytes: (await readFile(path)).toString('base64'), mime })
}

test('records a real Brainrot moment with game audio and exports playable canvas footage', async ({ page }, info) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Play Brainrot' }).click()
  await page.getByRole('button', { name: 'Recording controls' }).click()
  await page.getByLabel('Include game audio').check()
  await page.getByRole('button', { name: 'Start recording' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Recording ·' })).toBeVisible()
  await page.keyboard.down('KeyF')
  await expect(page.getByTestId('chaos-score')).toHaveText('50 pts')
  await page.keyboard.up('KeyF')
  await expect(page.locator('.highlight-toast')).toContainText(t('Dil toota? Grout bhar denge.'))
  await page.screenshot({ path: info.outputPath('capture-in-game.png') })
  await expect(page.locator('.capture-indicator')).toContainText(/Recording · [2-9]s/)
  await page.getByRole('button', { name: 'Stop', exact: true }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download clip' }).click()
  const clip = await download
  const file = clip.suggestedFilename()
  expect(file).toMatch(/^groutio-brainrot\.(mp4|webm)$/)
  const path = info.outputPath(file)
  await clip.saveAs(path)
  const result = await inspectVideo(page, path, file.endsWith('mp4') ? 'video/mp4' : 'video/webm')
  expect(result.height).toBeLessThanOrEqual(480)
  expect(result.width).toBeGreaterThan(400)
  expect(result.colors).toBeGreaterThan(100)
  expect(result.advanced).toBe(true)
  expect(result.duration).toBeGreaterThan(1.5)
  expect(result.duration).toBeLessThan(10)
})

test('rolling segments play independently and focus loss finalizes capture', async ({ page }, info) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Sandbox', exact: true }).click()
  await page.getByRole('button', { name: 'Recording controls' }).click()
  await page.getByRole('combobox', { name: 'Capture', exact: true }).selectOption('10')
  await page.getByRole('button', { name: 'Start recording' }).click()
  const events = page.getByText('World events & rides', { exact: true })
  await events.click()
  await expect(page.getByRole('button', { name: 'Trigger event' })).toBeVisible()
  await events.click()
  await page.getByRole('button', { name: 'Save segment' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Segment saved to gallery.' })).toBeVisible()
  await page.getByRole('button', { name: 'Recording controls', exact: true }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download clip', exact: true }).click()
  const clip = await download
  const path = info.outputPath(clip.suggestedFilename())
  await clip.saveAs(path)
  expect((await inspectVideo(page, path, path.endsWith('mp4') ? 'video/mp4' : 'video/webm')).colors).toBeGreaterThan(100)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await expect(page.getByRole('button', { name: 'Resume' })).toBeVisible()
  await page.getByRole('button', { name: 'Resume' }).click()
  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toHaveCount(0)
})

test('reviews a real result recording, exports a playable vertical reel and manages the gallery offline', async ({ page, context }, info) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.addInitScript(() => Object.defineProperties(navigator, {
    canShare: { value: ({ files }: ShareData) => !!files?.[0]?.type.startsWith('video/') },
    share: { value: async ({ files }: ShareData) => {
      document.documentElement.dataset.sharedVideo = files?.[0]?.type
      throw new DOMException('Test rejection', 'NotAllowedError')
    } },
  }))
  await page.goto('/')
  await button('Settings').click()
  await expect(page.getByText('Ready for offline play')).toBeVisible({ timeout: 25_000 })
  await button('Back').click()
  await button('Grout ASMR').click()
  await button('Recording controls').click()
  await page.getByLabel('Include game audio').check()
  await button('Start recording').click()
  await page.keyboard.down('KeyF')
  await expect(page.getByLabel('Restoration tools')).toContainText('1 / 6 projects')
  await page.keyboard.up('KeyF')
  await expect(page.locator('.capture-indicator')).toContainText(/Recording · [2-9]s/)
  await button('Finish session').click()
  await button('Review recording').click()
  await expect(page.getByRole('heading', { name: 'Highlight gallery' })).toBeVisible()
  await expect(page.getByRole('dialog', { name: 'Highlight gallery' })).toContainText('object transformation')
  await page.evaluate(() => {
    const save = IDBObjectStore.prototype.add
    IDBObjectStore.prototype.add = function () {
      IDBObjectStore.prototype.add = save
      throw new DOMException('Test quota', 'QuotaExceededError')
    }
  })
  await button('Save clip locally').click()
  await expect(page.getByRole('dialog', { name: 'Highlight gallery' })).toContainText('Browser storage is full.')
  await button('Save clip locally').click()
  await expect(page.getByRole('dialog', { name: 'Highlight gallery' })).toContainText('Saved locally.')
  await page.getByLabel('Clip name').fill('Courtyard tiles demo')
  await button('Rename').click()
  await expect(button('Courtyard tiles demo')).toBeVisible()
  await context.setOffline(true)
  await page.reload()
  await button('Clips').click()
  await button('Courtyard tiles demo').click()
  await expect.poll(() => page.locator('.media-gallery > video').evaluate((video: HTMLVideoElement) => video.videoWidth)).toBeGreaterThan(400)
  await button('Open Reel Creator').click()
  await page.getByRole('textbox', { name: 'Caption', exact: true }).fill('Grout bhara. Sukoon mila.')
  await button('Play preview').click()
  await expect(button('Pause preview')).toBeVisible()
  await page.screenshot({ path: info.outputPath('reel-editor.png') })
  await button('Export reel').click()
  await button('Cancel export').click()
  await expect(page.getByRole('status').filter({ hasText: 'Export cancelled' })).toBeVisible()
  const started = performance.now()
  await button('Export reel').click()
  await expect(page.getByRole('status').filter({ hasText: 'Reel ready' })).toBeVisible()
  const verticalMs = Math.round(performance.now() - started)
  await button('Share video').click()
  await expect(page.locator('html')).toHaveAttribute('data-shared-video', /^video\/(mp4|webm)$/)
  await expect(page.getByRole('status').filter({ hasText: 'File sharing failed' })).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: /^Download (MP4|WebM)$/ }).click()
  const exported = await download
  const path = info.outputPath(exported.suggestedFilename())
  await exported.saveAs(path)
  const result = await inspectVideo(page, path, path.endsWith('mp4') ? 'video/mp4' : 'video/webm')
  expect(result).toMatchObject({ width: 540, height: 960, advanced: true })
  expect(result.duration).toBeGreaterThan(1.5)
  expect(result.colors).toBeGreaterThan(100)
  await page.getByRole('combobox', { name: 'Format', exact: true }).selectOption('square')
  const repeated = performance.now()
  await button('Export reel').click()
  await expect(page.getByRole('status').filter({ hasText: 'Reel ready' })).toBeVisible()
  const squareMs = Math.round(performance.now() - repeated)
  const squareDownload = page.waitForEvent('download')
  await page.getByRole('button', { name: /^Download (MP4|WebM)$/ }).click()
  const square = await squareDownload
  const squarePath = info.outputPath(square.suggestedFilename())
  await square.saveAs(squarePath)
  expect(await inspectVideo(page, squarePath, squarePath.endsWith('mp4') ? 'video/mp4' : 'video/webm'))
    .toMatchObject({ width: 720, height: 720, advanced: true })
  await info.attach('media-profile', { contentType: 'application/json', body: JSON.stringify({
    vertical: { wallMs: verticalMs, bytes: (await stat(path)).size, ...result },
    square: { wallMs: squareMs, bytes: (await stat(squarePath)).size },
  }) })
  await button('Back to gallery').click()
  await button('Delete clip').click()
  await button('Confirm delete').click()
  await expect(button('Courtyard tiles demo')).toHaveCount(0)
})

test.describe('touch recording', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

  test('keeps a fixed portrait capture through rotation and releases the recorder when backgrounded', async ({ page }, info) => {
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    await page.goto('/')
    await button('Play Brainrot').tap()
    await button('Recording controls').tap()
    await button('Start recording').tap()
    await expect(page.locator('.capture-indicator')).toContainText(/Recording · [1-9]s/)
    await page.setViewportSize({ width: 844, height: 390 })
    await expect(page.locator('.capture-indicator')).toContainText(/Recording · [2-9]s/)
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await button('Review recording').tap()
    const gallery = page.getByRole('dialog', { name: 'Highlight gallery' })
    await expect(gallery).toBeVisible()
    const download = page.waitForEvent('download')
    await gallery.getByRole('button', { name: 'Download clip' }).tap()
    const clip = await download
    const path = info.outputPath(clip.suggestedFilename())
    await clip.saveAs(path)
    const result = await inspectVideo(page, path, path.endsWith('mp4') ? 'video/mp4' : 'video/webm')
    expect(result.height).toBeGreaterThan(result.width)
    expect(result.colors).toBeGreaterThan(100)
  })
})
