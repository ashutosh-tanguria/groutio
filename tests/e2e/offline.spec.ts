import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { resolve } from 'node:path'
import { expect, test, type Page } from '@playwright/test'

async function settings(page: Page) {
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
}

test('a fresh production install can start and play all local modes offline', async ({ page, context, request }, info) => {
  const sw = await request.get('./sw.js')
  test.skip(!sw.headers()['content-type']?.includes('javascript'), 'Requires the production preview')
  await page.goto('./')
  const manifestHref = await page.locator('link[rel="manifest"]').getAttribute('href')
  const manifest = await (await request.get(new URL(manifestHref!, page.url()).href)).json()
  expect(manifest).toMatchObject({ id: './', start_url: './', scope: './', display: 'standalone' })
  for (const icon of manifest.icons) {
    const response = await request.get(new URL(icon.src, page.url()).href)
    const png = await response.body()
    expect(response.ok()).toBe(true)
    expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`).toBe(icon.sizes)
  }
  expect(manifest.icons.some((icon: { purpose: string }) => icon.purpose === 'maskable')).toBe(true)
  await settings(page)
  await expect(page.getByText('Ready for offline play')).toBeVisible({ timeout: 20_000 })
  expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Play Brainrot' })).toBeEnabled()
  await page.screenshot({ path: info.outputPath('offline-startup.png') })
  const back = () => page.getByRole('button', { name: 'Back', exact: true }).click()
  const quit = async () => {
    await page.getByRole('button', { name: 'Pause', exact: true }).click()
    await page.getByRole('button', { name: 'Main menu', exact: true }).click()
  }
  for (const target of ['Play Brainrot', 'Play Classic', 'Practice', 'Sandbox']) {
    await page.getByRole('button', { name: target, exact: true }).click()
    await quit()
  }
  await page.getByRole('button', { name: 'Grout ASMR', exact: true }).click()
  await page.getByRole('button', { name: 'Finish session' }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Square PNG' }).click()
  expect((await download).suggestedFilename()).toBe('grout-result-square.png')
  await page.getByRole('button', { name: 'Main menu', exact: true }).click()
  for (const target of ['Wardrobe', 'Records']) {
    await page.getByRole('button', { name: target, exact: true }).click()
    await back()
  }
  for (const [target, start] of [['Challenges', 'Start challenge'], ['Daily Challenge', 'Start daily']]) {
    await page.getByRole('button', { name: target, exact: true }).click()
    await page.getByRole('button', { name: start }).click()
    await quit()
  }
})

test('save import requires confirmation and rejects unsupported files', async ({ page }) => {
  await page.goto('./')
  await settings(page)
  await page.getByLabel('Name on result cards').fill('Backup Mistri')
  await page.getByLabel('Master volume').fill('.4')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export save' }).click()
  const path = (await (await download).path())!
  await page.getByLabel('Name on result cards').fill('Current Mistri')
  await page.getByLabel('Master volume').fill('.6')
  const input = page.locator('input[type=file]')
  await input.setInputFiles({ name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('[]') })
  await expect(page.getByText('This file is not a supported GROUT.IO backup.')).toBeVisible()
  await input.setInputFiles(path)
  await expect(page.getByLabel('Name on result cards')).toHaveValue('Current Mistri')
  await page.getByRole('button', { name: 'Replace local save' }).click()
  await expect(page.getByText('Save restored.')).toBeVisible()
  await page.reload()
  await settings(page)
  await expect(page.getByLabel('Name on result cards')).toHaveValue('Backup Mistri')
  await expect(page.getByLabel('Master volume')).toHaveValue('0.4')
})

test('failed updates preserve the current cache and wait for explicit activation', async ({ page, context, request }) => {
  const previewSW = await request.get('./sw.js')
  test.skip(!previewSW.headers()['content-type']?.includes('javascript'), 'Requires the production preview')
  test.setTimeout(60_000)
  const hash = (data: string) => createHash('sha256').update(data).digest('hex')
  const root = resolve('dist')
  const [shell, sw] = await Promise.all([readFile(resolve(root, 'index.html'), 'utf8'), readFile(resolve(root, 'sw.js'), 'utf8')])
  const nextShell = shell.replace('</head>', '<meta name="test-release" content="2"></head>')
  const nextSW = sw.replace(/const RELEASE = "[^"]+"/, 'const RELEASE = "test-version-2"')
    .replace(`"digest":"${hash(shell)}","bytes":${Buffer.byteLength(shell)}`, `"digest":"${hash(nextShell)}","bytes":${Buffer.byteLength(nextShell)}`)
  let release = 1
  let broken = false
  const types: Record<string, string> = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', svg: 'image/svg+xml', webmanifest: 'application/manifest+json', glb: 'model/gltf-binary', woff2: 'font/woff2' }
  const host = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost')
    if (url.pathname === '/index.html') { res.writeHead(308, { Location: '/' + url.search }).end(); return }
    const path = url.pathname.slice(1) || 'index.html'
    if (broken && path === 'assets/mistri.glb') { res.end(Buffer.alloc(512 * 1024)); return }
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Content-Type', types[path.split('.').at(-1)!] ?? 'application/octet-stream')
    if (path === 'sw.js') { res.end(release === 1 ? sw : nextSW); return }
    if (path === 'index.html') { res.end(release === 1 ? shell : nextShell); return }
    void readFile(resolve(root, path)).then(data => res.end(data), () => res.writeHead(404).end())
  })
  try {
    await new Promise<void>(ready => host.listen(0, '127.0.0.1', ready))
    const address = host.address()
    if (!address || typeof address === 'string') throw new Error('Test host failed')
    const url = `http://127.0.0.1:${address.port}/`
    await page.goto(url)
    await settings(page)
    await expect(page.getByText('Ready for offline play')).toBeVisible()
    await page.evaluate(() => localStorage.setItem('grout.profile', JSON.stringify({ version: 1, name: 'Offline Mistri', points: 180 })))
    const update = () => page.evaluate(async () => { await (await navigator.serviceWorker.ready).update() })
    release = 2
    broken = true
    await update()
    await expect.poll(() => page.evaluate(async () => !(await navigator.serviceWorker.ready).installing)).toBe(true)
    expect(await page.evaluate(() => caches.keys())).toHaveLength(1)
    await context.setOffline(true)
    await page.reload()
    await expect(page.getByRole('button', { name: 'Play Brainrot' })).toBeEnabled()
    await context.setOffline(false)
    broken = false
    await update()
    await settings(page)
    await expect(page.getByRole('button', { name: 'Apply game update' })).toBeVisible()
    await expect(page.locator('meta[name=test-release]')).toHaveCount(0)
    await page.getByRole('button', { name: 'Apply game update' }).click()
    await expect(page.locator('meta[name=test-release]')).toHaveCount(1)
    await settings(page)
    await expect(page.getByLabel('Name on result cards')).toHaveValue('Offline Mistri')
    expect((await page.evaluate(() => caches.keys())).filter(key => key.endsWith('test-version-2'))).toHaveLength(1)
  } finally {
    host.closeAllConnections()
    host.close()
  }
})

test('installed-mode detection hides manual installation and opens a mode shortcut', async ({ page, request }, info) => {
  const sw = await request.get('./sw.js')
  test.skip(!sw.headers()['content-type']?.includes('javascript'), 'Requires the production preview')
  await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }))
  await page.goto('./?play=asmr')
  await expect(page.getByLabel('Restoration tools')).toBeVisible()
  await expect(page).not.toHaveURL(/play=asmr/)
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
  await page.getByRole('button', { name: 'Main menu', exact: true }).click()
  await settings(page)
  await expect(page.getByText('Running in installed mode.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Install game', exact: true })).toHaveCount(0)
  await page.screenshot({ path: info.outputPath('installed-settings.png') })
})

test('offline settings detect and repair an evicted optional chunk', async ({ page, request }) => {
  const sw = await request.get('./sw.js')
  test.skip(!sw.headers()['content-type']?.includes('javascript'), 'Requires the production preview')
  await page.goto('./')
  await settings(page)
  await expect(page.getByText('Ready for offline play')).toBeVisible()
  await page.getByRole('button', { name: 'Back' }).click()
  await page.evaluate(async () => {
    const cache = await caches.open((await caches.keys()).find(name => name.startsWith('grout-offline:'))!)
    const exporter = (await cache.keys()).find(item => item.url.includes('/resultCard-'))!
    await cache.delete(exporter)
  })
  await settings(page)
  await expect(page.getByText('Offline files are incomplete')).toBeVisible()
  await page.getByRole('button', { name: 'Retry offline files' }).click()
  await expect(page.getByText('Ready for offline play')).toBeVisible()
})
