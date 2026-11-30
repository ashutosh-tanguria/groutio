import { offlinePack } from './build/pwa'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  plugins: [offlinePack()],
  build: {
    rolldownOptions: {
      output: { codeSplitting: { groups: [{ name: 'three', test: /node_modules[\\/]three[\\/]/ }] } },
    },
    chunkSizeWarningLimit: 700,
  },
})
