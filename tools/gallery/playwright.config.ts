import { defineConfig, devices } from '@playwright/test';

// Accesibilidad y teclado de la galería contra el build (P2.9). Un solo motor: axe revisa el DOM.
export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4178/tools/gallery/', ...devices['Desktop Chrome'] },
  webServer: {
    command: 'pnpm exec vite preview --port 4178 --strictPort',
    url: 'http://localhost:4178/tools/gallery/',
    reuseExistingServer: !process.env['CI'],
  },
});
