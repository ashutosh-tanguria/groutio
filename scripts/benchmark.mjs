import { chromium } from '@playwright/test'

const baseURL = process.env.GROUT_PREVIEW ?? 'http://127.0.0.1:4179'
const browser = await chromium.launch({ args: ['--enable-gpu', '--use-angle=vulkan', '--disable-vulkan-surface'] })
try {
  const scenarios = process.argv.slice(2)
  for (const scenario of scenarios.length ? scenarios : ['classic', 'wave', 'giant', 'loader']) {
    const mobile = scenario.endsWith(':touch')
    const page = await browser.newPage({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 720 },
      isMobile: mobile, hasTouch: mobile,
    })
    await page.goto(baseURL)
    const [kind] = scenario.split(':')
    if (kind === 'classic') {
      await page.getByLabel('Bots', { exact: true }).selectOption('15')
      await page.getByLabel('Difficulty', { exact: true }).selectOption('expert')
      await page.getByRole('button', { name: 'Play Classic' }).click()
      await page.getByRole('timer').getByText('2:59', { exact: true }).waitFor()
    } else {
      await page.getByRole('button', { name: 'Sandbox', exact: true }).click()
      await page.waitForTimeout(800)
      const event = page.getByLabel('World event', { exact: true })
      if (await event.locator(`option[value="${kind}"]`).count()) {
        await page.getByText('World events & rides', { exact: true }).click()
        await event.selectOption(kind)
        await page.getByRole('button', { name: 'Trigger event' }).click()
        await page.getByLabel('Active world event').locator('span').filter({ hasNotText: 'Incoming' }).waitFor()
        await page.getByText('World events & rides', { exact: true }).click()
      } else if (kind !== 'sandbox') {
        await page.getByLabel('Sandbox power').selectOption(kind)
        await page.getByRole('button', { name: 'Activate', exact: true }).click()
      }
    }
    const result = await page.evaluate(({ moving, interval }) => {
      const context = document.createElement('canvas').getContext('webgl2')
      const info = context?.getExtension('WEBGL_debug_renderer_info')
      const gpu = info && context?.getParameter(info.UNMASKED_RENDERER_WEBGL)
      const movement = (type) => window.dispatchEvent(new KeyboardEvent(type, { code: 'KeyD' }))
      if (moving) movement('keydown')
      return new Promise(resolve => {
        const frames = []
        let start, last
        function measure(now) {
          start ??= now
          if (last !== undefined) frames.push(now - last)
          last = now
          if (now - start < interval) { requestAnimationFrame(measure); return }
          if (moving) movement('keyup')
          frames.sort((a, b) => a - b)
          resolve({ gpu, fps: +(frames.length * 1000 / (now - start)).toFixed(1),
            p95Ms: +frames[Math.floor((frames.length - 1) * .95)].toFixed(1), frames: frames.length })
        }
        requestAnimationFrame(measure)
      })
    }, { interval: kind === 'wave' ? 2100 : 5000, moving: ['classic', 'giant', 'loader'].includes(kind) && !mobile })
    console.log(JSON.stringify({ scenario, browser: browser.version(), ...result }))
    await page.close()
  }
} finally {
  await browser.close()
}
