import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './test/browser',
  use: {
    baseURL: process.env.DEPLOYMENT_URL || 'http://127.0.0.1:4187',
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    // CI uses the distribution's Chromium instead of downloading Playwright's build.
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
      : {},
  },
  webServer: process.env.DEPLOYMENT_URL ? undefined : {
    command: 'node test/serve.js',
    url: 'http://127.0.0.1:4187',
    reuseExistingServer: false,
  },
});
