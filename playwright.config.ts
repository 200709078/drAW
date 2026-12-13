import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

// drAW2D/drAW3D 4173, awPDF 4175, awDOC 4176, awCELL 4177 kullanır; bu port kardeşlerin testleriyle aynı anda çalışabilsin diye.
const port = 4178;
const externalBaseURL = process.env.BASE_URL;
const preview = process.env.TEST_PREVIEW === '1';
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
  ?? (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined);

export default defineConfig({
  testDir: './tests',
  // Node testleri (`*.test.cjs`) `node --test` ile çalışır; Playwright yalnız tarayıcı testlerini alır.
  testMatch: '**/*.spec.ts',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: 'list',
  timeout: 120_000,
  use: {
    baseURL: externalBaseURL ?? `http://127.0.0.1:${port}`,
    browserName: 'chromium',
    viewport: { width: 1600, height: 900 },
    launchOptions: { executablePath },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: externalBaseURL ? undefined : {
    command: `npm run ${preview ? 'preview' : 'dev'} -- --host 127.0.0.1 --port ${port} --strictPort`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
