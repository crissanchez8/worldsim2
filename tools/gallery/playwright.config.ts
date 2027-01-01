import { defineConfig, devices } from '@playwright/test';

// Accesibilidad y teclado de la galería contra el build (P2.9). Un solo motor: axe revisa el DOM.
// Puerto propio: el 4178 es de las E2E de la web, y con el mismo una suite probaría el sitio de la otra.
export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4179/tools/gallery/', ...devices['Desktop Chrome'] },
  webServer: {
    command: 'pnpm exec vite preview --port 4179 --strictPort',
    url: 'http://localhost:4179/tools/gallery/',
    reuseExistingServer: !process.env['CI'],
  },
});
