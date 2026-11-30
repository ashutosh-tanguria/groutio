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
    await button('Finish session').click()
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
    console.log(JSON.stringify({ engine: name, version: browser.version(), viewport, status: 'passed' }))
  } catch (error) {
    console.log(JSON.stringify({ engine: name, version: browser?.version(), viewport, status: 'failed', stage, error: error.message.slice(0, 1500) }))
    process.exitCode = 1
  } finally {
    await browser?.close()
  }
}
