import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium, expect } from '@playwright/test'

const base = process.env.GROUT_PREVIEW ?? 'http://127.0.0.1:4179/'
const out = process.env.GROUT_CAPTURE_DIR ?? 'test-results/launch'
await mkdir(out, { recursive: true })
const browser = await chromium.launch({ args: ['--enable-gpu', '--use-angle=vulkan', '--disable-vulkan-surface'] })
const desktop = await browser.newPage({ viewport: { width: 1200, height: 630 } })
const button = (page, name) => page.getByRole('button', { name, exact: true })
try {
  await desktop.goto(base)
  await expect(button(desktop, 'Play Brainrot')).toBeEnabled()
  await desktop.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  const menu = await desktop.screenshot({ path: join(out, 'title-desktop.png') })
  const promo = await desktop.evaluate(async bytes => {
    const snapshot = new Image()
    snapshot.src = `data:image/png;base64,${bytes}`
    await snapshot.decode()
    const canvas = document.createElement('canvas')
    canvas.width = 1200
    canvas.height = 630
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#21463b'
    ctx.fillRect(0, 0, 1200, 630)
    // The right half comes from the live game’s title scene.
    ctx.drawImage(snapshot, 510, 0, 690, 630, 510, 0, 690, 630)
    ctx.fillStyle = '#ffcc68'
    ctx.fillRect(506, 0, 4, 630)
    ctx.fillRect(64, 160, 74, 8)
    ctx.font = '900 83px system-ui'
    ctx.fillStyle = '#fff4d7'
    ctx.fillText('GROUT', 60, 275)
    ctx.fillStyle = '#ffcc68'
    ctx.fillText('.IO', 60 + ctx.measureText('GROUT').width, 275)
    ctx.font = '750 32px system-ui'
    ctx.fillStyle = '#fff4d7'
    ctx.fillText('Grout Bhar Denge!', 65, 330)
    ctx.font = '650 23px system-ui'
    ctx.fillStyle = '#bce0c8'
    ctx.fillText('Brainrot · Classic · Grout ASMR', 65, 424)
    return canvas.toDataURL('image/jpeg', .9).split(',')[1]
  }, menu.toString('base64'))
  await writeFile(join(out, 'social-preview.jpg'), Buffer.from(promo, 'base64'))
  await desktop.close()

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  await mobile.goto(base)
  await expect(button(mobile, 'Play Brainrot')).toBeEnabled()
  await mobile.screenshot({ path: join(out, 'title-touch.png') })
  await mobile.close()

  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const time = new Date('2026-12-01T00:00:00Z')
  await page.clock.install({ time })
  await page.clock.pauseAt(time.valueOf() + 10_000)
  const url = new URL(base)
  url.search = '?v=1&mode=classic&seed=93103&time=30&bots=1&difficulty=rookie'
  await page.goto(url.href)
  await button(page, 'Play shared game').click()

  let ticks = 0
  const advance = async count => {
    for (let remaining = count; remaining > 0;) {
      const step = Math.min(remaining, 24)
      const ms = Math.ceil((ticks + step) * 1000 / 60) - Math.ceil(ticks * 1000 / 60)
      await page.clock.fastForward(ms)
      ticks += step
      remaining -= step
    }
  }
  await advance(180)
  await expect(page.getByText('ROUND STARTS IN')).toBeHidden()
  const route = [['a', 87], ['w', 78], ['d', 87], ['s', 78], ['s', 32], ['d', 35], ['w', 32], ['a', 35]]
  for (const [key, steps] of route) {
    await page.keyboard.down(key)
    await advance(steps)
    await page.keyboard.up(key)
  }
  await page.screenshot({ path: join(out, 'classic-loop.png') })
  await advance(1200)
  await page.clock.resume()
  await button(page, 'Recording controls').click()
  await button(page, 'Start recording').click()
  await expect(button(page, 'Review recording')).toBeVisible({ timeout: 20_000 })
  const results = page.getByRole('dialog')
  await expect(results.getByText('Winner', { exact: true })).toBeVisible()
  await results.getByText('Final standings', { exact: true }).click()
  const turf = (await results.locator('.entrant').allTextContents()).map(row => Number(row.match(/([\d.]+)%/)?.[1]))
  expect(turf).toHaveLength(2)
  expect(turf[0] - turf[1]).toBeLessThanOrEqual(.6)
  await page.screenshot({ path: join(out, 'classic-close.png') })
  const image = page.waitForEvent('download')
  await button(page, 'Square PNG').click()
  await (await image).saveAs(join(out, 'classic-square.png'))
  await button(page, 'Review recording').click()
  const video = page.waitForEvent('download')
  await button(page, 'Download clip').click()
  const clip = await video
  await clip.saveAs(join(out, 'classic-close.' + clip.suggestedFilename().split('.').at(-1)))
  const gameplay = process.env.GROUT_GAMEPLAY_DIR
  if (gameplay) {
    const artwork = [
      ['portrait-promo.jpg', join(gameplay, 'brainrot-action.png'), 1080, 1920, 'Grout Bhar Denge!'],
      ['landscape-promo.jpg', join(gameplay, 'brainrot-action.png'), 1280, 720, 'Grout Bhar Denge!'],
      ['brainrot-thumbnail.jpg', join(gameplay, 'brainrot-action.png'), 640, 360, 'Brainrot'],
      ['asmr-thumbnail.jpg', join(gameplay, 'asmr.png'), 640, 360, 'Grout ASMR'],
      ['classic-thumbnail.jpg', join(out, 'classic-loop.png'), 640, 360, 'Classic'],
      ['groutio-logo.png', null, 900, 240, ''],
    ]
    for (const [name, source, width, height, label] of artwork) {
      const bytes = source && (await readFile(source)).toString('base64')
      const art = await page.evaluate(async ({ bytes, width, height, label }) => {
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (bytes) {
          const game = new Image()
          game.src = `data:image/png;base64,${bytes}`
          await game.decode()
          const scale = Math.max(width / game.width, height / game.height)
          ctx.drawImage(game, (width - game.width * scale) / 2, (height - game.height * scale) / 2,
            game.width * scale, game.height * scale)
          const shade = ctx.createLinearGradient(0, height * .60, 0, height)
          shade.addColorStop(0, '#13271f00')
          shade.addColorStop(1, '#13271ff5')
          ctx.fillStyle = shade
          ctx.fillRect(0, 0, width, height)
        }
        const y = bytes ? height * .855 : height * .74
        ctx.font = `900 ${width * (bytes ? .083 : .16)}px system-ui`
        const x = bytes ? width * .06 : (width - ctx.measureText('GROUT.IO').width) / 2
        ctx.fillStyle = '#fff3d5'
        if (!bytes) {
          ctx.fillStyle = '#23473f'
          ctx.roundRect(4, 4, width - 8, height - 8, height * .13)
          ctx.fill()
          ctx.fillStyle = '#fff3d5'
        }
        ctx.fillText('GROUT', x, y)
        ctx.fillStyle = '#ffcc68'
        ctx.fillText('.IO', x + ctx.measureText('GROUT').width, y)
        if (label) {
          ctx.font = `750 ${width * .041}px system-ui`
          ctx.fillStyle = '#e0f2da'
          ctx.fillText(label, x + 2, y + width * .055)
        }
        return canvas.toDataURL(bytes ? 'image/jpeg' : 'image/png', .88).split(',')[1]
      }, { bytes, width, height, label })
      await writeFile(join(out, name), Buffer.from(art, 'base64'))
    }
  }
  console.log(JSON.stringify({ classicTerritory: turf, files: out, scripted: true }))
} finally { await browser.close() }
