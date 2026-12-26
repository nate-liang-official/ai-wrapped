import { defineConfig, devices } from '@playwright/test';
// Set PW_CHROME to use an installed Chrome. Otherwise run: npx playwright install chromium
export default defineConfig({
  testDir: 'e2e', timeout: 120_000, workers: 1, reporter: 'list', outputDir: 'test-results',
  use: { baseURL: 'http://localhost:4319', launchOptions: { executablePath: process.env.PW_CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } },
  webServer: { command: 'npm run build && npm run build:single && npx vite preview --port 4319 --strictPort --bypass-lock', port: 4319, reuseExistingServer: false, timeout: 120_000 },
  projects: [{ name: 'desktop', use: { viewport: { width: 1440, height: 900 } } }, { name: 'mobile', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 }, grep: /@mobile/ }],
});
