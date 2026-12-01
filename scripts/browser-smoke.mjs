import { chromium, firefox, webkit, expect } from '@playwright/test'

const url = process.env.GROUT_PREVIEW ?? 'http://127.0.0.1:4179/'
const viewport = process.env.GROUT_SMOKE_TOUCH ? { width: 390, height: 844 } : { width: 1280, height: 720 }
const gpu = ['--enable-gpu', '--use-angle=vulkan', '--disable-vulkan-surface']
const engines = {
  chromium: [chromium, { args: gpu }],
  edge: [chromium, { channel: 'msedge', args: gpu }],
  chrome: [chromium, { channel: 'chrome' }],
  firefox: [firefox, {}],
  webkit: [webkit, process.env.GROUT_WEBKIT_WRAPPER ? { executablePath: process.env.GROUT_WEBKIT_WRAPPER } : {}],
}

for (const name of process.argv.slice(2).length ? process.argv.slice(2) : ['chromium', 'firefox', 'webkit']) {
  let browser
  let stage = 'launch'
  try {
    const [engine, launch] = engines[name]
    browser = await engine.launch(launch)
    const page = await browser.newPage({ viewport, hasTouch: !!process.env.GROUT_SMOKE_TOUCH })
    page.setDefaultTimeout(12_000)
    page.setDefaultNavigationTimeout(15_000)
    const documentErrors = []
    page.on('pageerror', error => documentErrors.push(error.message))
    const button = label => page.getByRole('button', { name: label, exact: true })
    stage = 'load game'
    await page.goto(url)
    await expect(button('Grout ASMR')).toBeEnabled({ timeout: 15_000 })
    stage = 'ASMR and PNG export'
    await button('Grout ASMR').click()
    await expect(page.getByLabel('Restoration tools')).toBeVisible()
    await button('Pause').click()
    await button('Resume').click()
    let capture = 'not sampled'
    if (process.env.GROUT_SMOKE_CAPTURE === '1') {
      stage = 'canvas capture'
      await button('Recording controls').click()
      const start = button('Start recording')
      const unsupported = page.getByText('This browser doesn’t support game video recording.', { exact: false })
      await expect(start.or(unsupported)).toBeVisible()
      if (await start.isVisible()) {
        await page.getByLabel('Include game audio').check()
        await button('Start recording').click()
        await expect(page.locator('.capture-indicator')).toContainText(/Recording · [2-9]s/)
        await button('Finish session').click()
        await button('Review recording').click()
        const clip = page.locator('.media-gallery > video')
        await expect.poll(() => clip.evaluate(video => video.videoWidth)).toBeGreaterThan(0)
        const shape = await clip.evaluate(async video => {
          video.muted = true
          await video.play()
          return [video.videoWidth, video.videoHeight]
        })
        const pendingClip = page.waitForEvent('download')
        await button('Download clip').click()
        const file = await pendingClip
        capture = { container: file.suggestedFilename().split('.').at(-1), size: shape }
        await page.getByRole('dialog', { name: 'Highlight gallery' }).getByRole('button', { name: 'Close', exact: true }).click()
      } else {
        capture = 'metadata-only fallback'
        await button('Close recording controls').click()
        await button('Finish session').click()
      }
    } else await button('Finish session').click()
    const pending = page.waitForEvent('download')
    await button('Square PNG').click()
    expect((await pending).suggestedFilename()).toBe('grout-result-square.png')
    await button('Main menu').click()
    stage = 'offline cache'
    await button('Settings').click()
    await expect(page.getByText('Ready for offline play')).toBeVisible({ timeout: 20_000 })
    stage = 'offline launch'
    await page.context().setOffline(true)
    await page.reload()
    await expect(button('Play Brainrot')).toBeEnabled()
    await button('Play Brainrot').click()
    await expect(page.getByRole('timer')).toBeVisible()
    expect(documentErrors).toEqual([])
    console.log(JSON.stringify({ engine: name, version: browser.version(), viewport, capture, status: 'passed' }))
  } catch (error) {
    console.log(JSON.stringify({ engine: name, version: browser?.version(), viewport, status: 'failed', stage, error: error.message.slice(0, 1500) }))
    process.exitCode = 1
  } finally {
    await browser?.close()
  }
}
