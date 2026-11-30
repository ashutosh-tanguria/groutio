import { readFile, mkdir } from 'node:fs/promises'
import { chromium } from '@playwright/test'

const icon = await readFile(new URL('../public/favicon.svg', import.meta.url), 'utf8')
const folder = new URL('../public/icons/', import.meta.url)
await mkdir(folder, { recursive: true })
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 })
  for (const [file, size, padded] of [
    ['icon-192.png', 192, false], ['icon-512.png', 512, false],
    ['maskable-512.png', 512, true], ['apple-touch-icon.png', 180, true],
  ]) {
    await page.setViewportSize({ width: size, height: size })
    await page.setContent(`<style>html,body{margin:0; height:100%}body{display:grid;place-items:center;background:${padded ? '#23473d' : 'transparent'}}svg{width:${padded ? '74%' : '100%'};display:block}</style>${icon}`)
    await page.screenshot({ path: new URL(file, folder).pathname, omitBackground: !padded })
  }
} finally {
  await browser.close()
}
