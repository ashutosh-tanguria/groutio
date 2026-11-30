import { chromium } from '@playwright/test'

const baseURL = process.env.GROUT_PREVIEW ?? 'http://127.0.0.1:4179'
const browser = await chromium.launch({ args: ['--enable-gpu', '--use-angle=vulkan', '--disable-vulkan-surface'] })
try {
  const scenarios = process.argv.slice(2)
  for (const scenario of scenarios.length ? scenarios : ['classic', 'wave', 'giant', 'loader']) {
    const [requested, viewport] = scenario.split(':')
    const [kind, power] = requested.split('+')
    const mobile = viewport === 'touch'
    const page = await browser.newPage({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 720 },
      isMobile: mobile, hasTouch: mobile || kind === 'loader',
    })
    await page.goto(baseURL)
    if (kind === 'classic' || kind === 'classic-chaos') {
      await page.getByText('Classic settings', { exact: true }).click()
      await page.getByLabel('Bots', { exact: true }).selectOption('15')
      await page.getByLabel('Difficulty', { exact: true }).selectOption('expert')
      await page.getByRole('button', { name: 'Play Classic' }).click()
      if (kind === 'classic-chaos') {
        await page.waitForFunction(() => Number(document.querySelector('.arena')?.getAttribute('data-active-powers')) >= 2,
          undefined, { timeout: 90_000 })
      } else {
        await page.getByRole('timer').getByText('2:59', { exact: true }).waitFor()
      }
    } else if (kind === 'challenge') {
      await page.getByRole('button', { name: 'Challenges', exact: true }).click()
      await page.getByRole('button', { name: 'Floor Is Grout', exact: true }).click()
      await page.getByRole('button', { name: 'Start challenge' }).click()
      for (let i = 0; i < 4; i++) {
        await page.getByRole('button', { name: 'Pause', exact: true }).click()
        await page.getByRole('button', { name: 'Restart', exact: true }).click()
      }
      await page.getByLabel('Challenge progress').waitFor()
    } else {
      await page.getByRole('button', { name: 'Sandbox', exact: true }).click()
      await page.waitForTimeout(viewport === 'extended' ? 25_000 : 800)
      if (kind === 'loader') {
        await page.getByRole('button', { name: 'Wall', exact: true }).click()
        await page.keyboard.press('f')
        await page.getByTestId('workshop-built').getByText('1', { exact: true }).waitFor()
        await page.getByRole('button', { name: 'Wreck', exact: true }).click()
      }
      const event = page.getByLabel('World event', { exact: true })
      const isEvent = await event.locator(`option[value="${kind}"]`).count()
      if (isEvent) {
        await page.getByText('World events & rides', { exact: true }).click()
        await event.selectOption(kind)
        await page.getByRole('button', { name: 'Trigger event' }).click()
        await page.getByLabel('Active world event').locator('span').filter({ hasNotText: 'Incoming' }).waitFor()
        await page.getByText('World events & rides', { exact: true }).click()
      }
      const activePower = power ?? (!isEvent && kind !== 'sandbox' ? kind : undefined)
      if (activePower) {
        await page.getByLabel('Sandbox power').selectOption(activePower)
        await page.getByRole('button', { name: 'Activate', exact: true }).click()
      }
    }
    let touch
    if (kind === 'loader') {
      const joystick = await page.getByLabel('Move and aim').boundingBox()
      touch = await page.context().newCDPSession(page)
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{
        x: joystick.x + joystick.width / 2 + 12,
        y: joystick.y + joystick.height / 2 - 38,
      }] })
    }
    const result = await page.evaluate(({ moving, interval, heading }) => {
      const context = document.createElement('canvas').getContext('webgl2')
      const info = context?.getExtension('WEBGL_debug_renderer_info')
      const gpu = info && context?.getParameter(info.UNMASKED_RENDERER_WEBGL)
      const arena = document.querySelector('.arena')
      const broken = document.querySelector('[data-testid=workshop-broken]')
      const key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code }))
      if (moving) key('keydown', heading)
      return new Promise(resolve => {
        const frames = []
        let start, last, peakPowers = 0
        function measure(now) {
          start ??= now
          if (last !== undefined) frames.push(now - last)
          last = now
          peakPowers = Math.max(peakPowers, Number(arena.getAttribute('data-active-powers')) || 0)
          if (now - start < interval) { requestAnimationFrame(measure); return }
          if (moving) key('keyup', heading)
          frames.sort((a, b) => a - b)
          resolve({ gpu, peakPowers, broken: Number(broken?.textContent ?? 0), fps: +(frames.length * 1000 / (now - start)).toFixed(1),
            p95Ms: +frames[Math.floor((frames.length - 1) * .95)].toFixed(1), frames: frames.length })
        }
        requestAnimationFrame(measure)
      })
    }, { interval: kind === 'wave' || power === 'wave' ? 2100 : 5000,
      moving: ['classic', 'classic-chaos', 'giant', 'challenge'].includes(kind) && !mobile, heading: kind === 'loader' ? 'KeyW' : 'KeyD' })
    if (touch) await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    console.log(JSON.stringify({ scenario, browser: browser.version(), ...result }))
    await page.close()
  }
} finally {
  await browser.close()
}
