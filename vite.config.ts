import { socialMetadata } from './build/social.ts'
import { offlinePack } from './build/pwa.ts'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  plugins: [socialMetadata(), offlinePack()],
  build: {
    rolldownOptions: {
      output: { codeSplitting: { groups: [{ name: 'three', test: /node_modules[\\/]three[\\/]/ }] } },
    },
    chunkSizeWarningLimit: 700,
  },
})
