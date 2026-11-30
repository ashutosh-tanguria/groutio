import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { Plugin } from 'vite'

const digest = (value: Buffer | string) => createHash('sha256').update(value).digest('hex')

export function offlinePack(): Plugin {
  return {
    name: 'grout-offline-pack',
    apply: 'build',
    async writeBundle(options) {
      if (!options.dir) return
      const output = resolve(options.dir)
      const assets = (await readdir(resolve(output, 'assets')))
        .filter(name => /\.(js|css|glb|woff2)$/.test(name)).map(name => 'assets/' + name)
      const icons = (await readdir(resolve(output, 'icons'))).map(name => 'icons/' + name)
      const paths = ['index.html', 'favicon.svg', 'manifest.webmanifest', ...assets, ...icons].sort()
      const files = await Promise.all(paths.map(async path => {
        const bytes = await readFile(resolve(output, path))
        return { path, digest: digest(bytes), bytes: bytes.length }
      }))
      const worker = await readFile(new URL('./service-worker.js', import.meta.url), 'utf8')
      const release = digest(JSON.stringify(files) + worker).slice(0, 20)
      await writeFile(resolve(output, 'sw.js'), `const RELEASE = ${JSON.stringify(release)}\nconst FILES = ${JSON.stringify(files)}\n${worker}`)
    },
  }
}
