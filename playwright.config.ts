import { defineConfig, devices } from '@playwright/test'

const iPadAir = { ...devices['iPad Pro 11'], viewport: { width: 820, height: 1180 } }
const iPadAirLandscape = { ...iPadAir, viewport: { width: 1180, height: 820 } }

export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  projects: [
    { name: 'ipad', use: iPadAir },
    { name: 'ipad-landscape', use: iPadAirLandscape },
    { name: 'iphone', use: devices['iPhone 15'] },
    {
      name: 'ipad-chromium',
      use: {
        ...iPadAir,
        defaultBrowserType: 'chromium',
        browserName: 'chromium',
        launchOptions: { executablePath: process.env.CHROMIUM_PATH },
      },
    },
  ],
})
