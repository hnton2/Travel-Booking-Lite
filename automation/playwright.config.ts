import { defineConfig, devices } from '@playwright/test';
import { defineBddConfig } from 'playwright-bdd';

// Test tự dựng một hệ thống riêng, KHÔNG dùng backend/.env nên không chạm tới Supabase của nhóm:
//   trình duyệt -> web :3201 -> API :3200 -> database test :3202
const API = 'http://localhost:3200';
const WEB = 'http://localhost:3201';
const DB = 'http://127.0.0.1:3202';

// Đổi file .feature thành test mà Playwright chạy được (lệnh bddgen).
const bddDir = defineBddConfig({
  features: 'tests/bdd/features/**/*.feature',
  steps: 'tests/bdd/steps/**/*.ts',
});

// Chỉ chạy test API thì không cần build web, đỡ phải chờ.
const apiOnly = process.argv.includes('--project=api');

const server = { reuseExistingServer: false, timeout: 120_000 };

export default defineConfig({
  forbidOnly: true,
  // Không tự chạy lại test lỗi: test lúc xanh lúc đỏ cần được nhìn thấy.
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  projects: [
    { name: 'api', testDir: './tests/api', use: { baseURL: API } },
    {
      name: 'bdd',
      testDir: bddDir,
      use: {
        ...devices['Desktop Chrome'],
        // Dùng Google Chrome cài sẵn trên máy, không cần tải trình duyệt của Playwright.
        channel: 'chrome',
        baseURL: WEB,
        locale: 'vi-VN',
        timezoneId: 'Asia/Ho_Chi_Minh',
        screenshot: 'on',
        trace: 'retain-on-failure',
      },
    },
  ],
  webServer: [
    { ...server, name: 'db', command: 'node support/test-db.mjs', url: `${DB}/health` },
    {
      ...server,
      name: 'api',
      command: 'npx nest start',
      cwd: '../backend',
      url: `${API}/api/health`,
      env: { SUPABASE_URL: DB, SUPABASE_SECRET_KEY: 'chi-dung-cho-test', CORS_ORIGINS: WEB, PORT: '3200' },
    },
    ...(apiOnly
      ? []
      : [
          {
            ...server,
            name: 'web',
            command: 'npx next build && npx next start -p 3201',
            cwd: '../frontend',
            url: WEB,
            env: { API_URL: `${API}/api` },
          },
        ]),
  ],
});
