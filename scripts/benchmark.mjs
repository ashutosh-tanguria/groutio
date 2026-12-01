import { mkdir, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from '@playwright/test'

const baseURL = process.env.GROUT_PREVIEW ?? 'http://127.0.0.1:4179'
const sampleURL = new URL(baseURL)
const captureDir = process.env.GROUT_CAPTURE_DIR
const extendedMs = Math.max(1000, Math.min(90_000, Number(process.env.GROUT_EXTENDED_MS) || 25_000))
if (captureDir) await mkdir(captureDir, { recursive: true })
sampleURL.searchParams.set('metrics', '1')
const browser = await chromium.launch({ args: ['--enable-gpu', '--use-angle=vulkan', '--disable-vulkan-surface'] })
try {
  const scenarios = process.argv.slice(2)
  for (const scenario of scenarios.length ? scenarios : ['classic', 'wave', 'giant', 'loader']) {
    const [requested, viewport, graphics = 'auto'] = scenario.split(':')
    const [kind, power] = requested.split('+')
    const mobile = viewport === 'touch'
    const page = await browser.newPage({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 720 },
      isMobile: mobile, hasTouch: mobile || kind === 'loader',
    })
    const heap = await page.context().newCDPSession(page)
    const memory = async () => {
      await heap.send('HeapProfiler.collectGarbage')
      return (await heap.send('Runtime.getHeapUsage')).usedSize
    }
    const pause = () => page.getByRole('button', { name: 'Pause', exact: true }).click()
    const button = name => page.getByRole('button', { name, exact: true })
    const enter = name => button(name).click()
    const startRecording = async () => {
      if (!captureDir && kind !== 'capture-cycles') return
      await enter('Recording controls')
      if (process.env.GROUT_CAPTURE_AUDIO === '1') await page.getByLabel('Include game audio').check()
      await enter('Start recording')
      await page.locator('.capture-indicator').waitFor()
      await page.waitForTimeout(500)
    }
    if (graphics !== 'auto') await page.addInitScript(value => {
      localStorage.setItem('grout.presentation', JSON.stringify({ graphics: value }))
    }, graphics)
    const entryURL = new URL(sampleURL)
    if (kind === 'brainrot' && captureDir) {
      entryURL.searchParams.set('v', '1')
      entryURL.searchParams.set('mode', 'brainrot')
      entryURL.searchParams.set('seed', '93103')
    }
    await page.goto(entryURL.href)
    await page.waitForFunction(() => !document.querySelector('.menu .play')?.disabled && !!document.querySelector('.menu .play'))
    const readyMs = await page.evaluate(() => Math.round(performance.now()))
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    const loading = await page.evaluate(readyMs => ({
      readyMs,
      firstPaintMs: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0) || null,
      encodedBytes: performance.getEntriesByType('resource').reduce((bytes, entry) => bytes + entry.encodedBodySize, 0),
      transferredBytes: performance.getEntriesByType('resource').reduce((bytes, entry) => bytes + entry.transferSize,
        performance.getEntriesByType('navigation')[0].transferSize),
    }), readyMs)
    let heapBefore
    let heapAfter
    let firstInteractionMs
    let gallery
    if (kind === 'switching') {
      for (let i = 0; i < 9; i++) {
        await enter(['Play Brainrot', 'Grout ASMR', 'Sandbox'][i % 3])
        await page.waitForTimeout(500)
        await pause()
        await enter('Main menu')
        if (i === 2) heapBefore = await memory()
      }
      heapAfter = await memory()
    } else if (kind === 'capture-cycles') {
      await enter('Sandbox')
      heapBefore = await memory()
      for (let i = 0; i < 3; i++) {
        await startRecording()
        await page.locator('.capture-indicator').getByText(/Recording · 2s/).waitFor()
        await enter('Stop')
        await button('Download clip').waitFor()
      }
      await pause()
      await enter('Review recording')
      await enter('Save clip locally')
      await page.getByText('Saved locally.').waitFor()
      const decoded = await page.locator('.media-gallery > video').evaluate(async video => {
        video.muted = true
        await video.play()
        const draw = { width: video.videoWidth, height: video.videoHeight, seconds: video.duration }
        video.pause()
        return draw
      })
      gallery = { takeCount: 3, ...decoded }
      await enter('Close')
      await enter('Resume')
      heapAfter = await memory()
    } else if (kind === 'brainrot') {
      const interactionStart = await page.evaluate(() => performance.now())
      await enter(captureDir ? 'Play shared game' : 'Play Brainrot')
      await startRecording()
      await page.getByRole('region', { name: 'Chaos powers' }).getByRole('button').waitFor()
      await page.keyboard.down('KeyF')
      await page.getByText('50 pts', { exact: true }).waitFor()
      firstInteractionMs = await page.evaluate(start => Math.round(performance.now() - start), interactionStart)
      await page.keyboard.up('KeyF')
      await page.getByLabel('Active world event').waitFor()
      await page.keyboard.press('Digit1')
      if (viewport === 'extended') await page.waitForTimeout(extendedMs)
    } else if (kind === 'asmr') {
      await enter('Grout ASMR')
      await page.getByLabel('ASMR project progress').waitFor()
      if (captureDir) await page.screenshot({ path: join(captureDir, `${scenario.replaceAll(':', '-')}-before.png`) })
      await startRecording()
      await page.keyboard.down('KeyF')
    } else if (kind === 'classic' || kind === 'classic-chaos') {
      await page.getByText('Classic settings', { exact: true }).click()
      await page.getByLabel('Bots', { exact: true }).selectOption('15')
      await page.getByLabel('Difficulty', { exact: true }).selectOption('expert')
      await page.getByRole('button', { name: 'Play Classic' }).click()
      await startRecording()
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
    } else if (kind !== 'menu') {
      await page.getByRole('button', { name: 'Sandbox', exact: true }).click()
      await page.waitForTimeout(captureDir ? 600 : viewport === 'extended' ? extendedMs : 800)
      await startRecording()
      if (kind === 'loader' || kind === 'sandbox-break') {
        await page.getByRole('button', { name: 'Wall', exact: true }).click()
        await page.keyboard.press('f')
        await page.getByTestId('workshop-built').getByText('1', { exact: true }).waitFor()
        await page.getByRole('button', { name: kind === 'loader' ? 'Grout' : 'Wreck', exact: true }).click()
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
      const activePower = power ?? (!isEvent && !kind.startsWith('sandbox') ? kind : undefined)
      if (activePower) {
        await page.getByLabel('Sandbox power').selectOption(activePower)
        await page.getByRole('button', { name: 'Activate', exact: true }).click()
      }
      if (captureDir && viewport === 'extended') await page.waitForTimeout(extendedMs)
    }
    if (captureDir && (kind === 'wave' || power === 'wave' || kind === 'giant' || kind === 'brainrot' || kind === 'loader')) {
      await page.waitForTimeout(450)
      await page.screenshot({ path: join(captureDir, `${scenario.replaceAll(':', '-')}-action.png`) })
    }
    if (kind === 'sandbox-break') {
      await page.keyboard.press('KeyF')
      await page.waitForTimeout(190)
    }
    let touch
    if (kind === 'loader') {
      const joystick = await page.getByLabel('Move and aim').boundingBox()
      touch = await page.context().newCDPSession(page)
      const center = { x: joystick.x + joystick.width / 2, y: joystick.y + joystick.height / 2 }
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [center] })
      await touch.send('Input.dispatchTouchEvent', {
        type: 'touchMove', touchPoints: [{ x: center.x + 12, y: center.y - 39 }],
      })
      await page.keyboard.down('KeyF')
    }
    const result = await page.evaluate(({ moving, interval, heading }) => {
      const context = document.createElement('canvas').getContext('webgl2')
      const info = context?.getExtension('WEBGL_debug_renderer_info')
      const gpu = info && context?.getParameter(info.UNMASKED_RENDERER_WEBGL)
      const arena = document.querySelector('.arena')
      const broken = document.querySelector('[data-testid=workshop-broken]')
      const key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code }))
      if (moving) key('keydown', heading)
      if (heading === 'KeyF') { key('keydown', 'KeyF'); key('keyup', 'KeyF') }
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
          const canvas = arena.querySelector('canvas')
          const tier = canvas?.dataset.qualityTier
          const renderer = canvas?.dataset.metrics && JSON.parse(canvas.dataset.metrics)
          resolve({ gpu, tier, renderer, peakPowers, broken: Number(broken?.textContent ?? 0), fps: +(frames.length * 1000 / (now - start)).toFixed(1),
            p50Ms: +frames[Math.floor((frames.length - 1) * .50)].toFixed(1), p95Ms: +frames[Math.floor((frames.length - 1) * .95)].toFixed(1),
            maxMs: +frames.at(-1).toFixed(1), over50Ms: frames.filter(ms => ms > 50).length, frames: frames.length })
        }
        requestAnimationFrame(measure)
      })
    }, { interval: kind === 'wave' || power === 'wave' ? 2100 : 5000,
      moving: ['classic', 'classic-chaos', 'giant', 'challenge'].includes(kind) && !mobile, heading: kind === 'sandbox-break' ? 'KeyF' : 'KeyD' })
    if (touch) await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    if (kind === 'asmr' || kind === 'loader') await page.keyboard.up('KeyF')
    let recording
    if (captureDir && kind !== 'menu' && kind !== 'switching' && kind !== 'challenge' && kind !== 'capture-cycles') {
      const name = scenario.replaceAll(':', '-')
      await page.screenshot({ path: join(captureDir, `${name}.png`) })
      if (await button('Stop').isVisible()) await enter('Stop')
      const pending = page.waitForEvent('download')
      await enter('Download clip')
      const clip = await pending
      const path = join(captureDir, name + (clip.suggestedFilename().endsWith('.mp4') ? '.mp4' : '.webm'))
      await clip.saveAs(path)
      recording = { bytes: (await stat(path)).size }
    }
    console.log(JSON.stringify({ scenario, recording, browser: browser.version(), viewport: page.viewportSize(), graphics,
      ...loading, firstInteractionMs, heapBefore, heapAfter, gallery, ...result }))
    await page.close()
  }
} finally {
  await browser.close()
}
