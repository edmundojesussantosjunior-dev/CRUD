import { defineConfig } from '@playwright/test';
import os from 'node:os';
import path from 'node:path';

// Sandbox isolado: o servidor resolve database.sqlite e dist/ pelo process.cwd()
// (server/db.ts:55 e server/index.ts:544), então rodar com cwd=sandbox aponta
// para a cópia descartável criada por tests/smoke/prepare.mjs — nunca para o DB real.
const sandbox = path.join(os.tmpdir(), 'cadastro-smoke-sandbox');
const root = process.cwd();
const serverEntry = path.join(root, 'server-dist', 'index.js');

export default defineConfig({
  testDir: 'tests/smoke',
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:3935',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chrome',
      use: {
        // Chrome do sistema (C:\Program Files\Google\Chrome\Application\chrome.exe);
        // nenhum browser é baixado pelo Playwright neste projeto.
        channel: 'chrome',
      },
    },
  ],
  webServer: {
    command: `node "${serverEntry}"`,
    cwd: sandbox,
    url: 'http://127.0.0.1:3935',
    reuseExistingServer: false,
    timeout: 30_000,
    stdout: 'pipe',
    stderr: 'pipe',
    env: { PORT: '3935' },
  },
});
