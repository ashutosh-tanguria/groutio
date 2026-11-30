import { defineConfig } from '@playwright/test'
import base from './playwright.config'

export default defineConfig({
  ...base,
  webServer: undefined,
  timeout: 60_000,
  use: { ...base.use, baseURL: 'http://127.0.0.1:4179', launchOptions: { args: ['--enable-gpu', '--use-angle=vulkan', '--disable-vulkan-surface'] } },
})
