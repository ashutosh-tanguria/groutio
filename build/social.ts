import type { Plugin } from 'vite'

export function socialMetadata(): Plugin {
  return {
    name: 'grout-social-metadata',
    apply: 'build',
    transformIndexHtml(html) {
      const configured = process.env.GROUT_PUBLIC_URL
      if (!configured) return
      const url = new URL(configured)
      if (url.protocol !== 'https:' && url.protocol !== 'http:' || url.search || url.hash || url.username || url.password) {
        throw new Error('GROUT_PUBLIC_URL must be a public HTTP(S) URL without credentials, query or fragment.')
      }
      if (!url.pathname.endsWith('/')) url.pathname += '/'
      return {
        html: html.replace('./social-preview.jpg', new URL('social-preview.jpg', url).href),
        tags: [
          { tag: 'link', attrs: { rel: 'canonical', href: url.href }, injectTo: 'head' },
          { tag: 'meta', attrs: { property: 'og:url', content: url.href }, injectTo: 'head' },
        ],
      }
    },
  }
}
