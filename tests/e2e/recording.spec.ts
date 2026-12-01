import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

async function inspectVideo(page: Page, path: string, mime: string) {
  return page.evaluate(async ({ bytes, mime }) => {
    const video = document.createElement('video')
    video.muted = true
    video.src = `data:${mime};base64,${bytes}`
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
    } finally { video.pause(); video.removeAttribute('src'); video.load() }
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
  await expect(page.locator('.highlight-toast')).toContainText('Dil toota')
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
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save segment' }).click()
  const clip = await download
  const path = info.outputPath(clip.suggestedFilename())
  await clip.saveAs(path)
  expect((await inspectVideo(page, path, path.endsWith('mp4') ? 'video/mp4' : 'video/webm')).colors).toBeGreaterThan(100)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await expect(page.getByRole('button', { name: 'Resume' })).toBeVisible()
  await page.getByRole('button', { name: 'Resume' }).click()
  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toHaveCount(0)
})
