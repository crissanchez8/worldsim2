// Captura páginas de la galería con el Chrome instalado, contra `vite preview` (puerto 4178).
//   node tools/gallery/scripts/capture.mjs --out <carpeta> [--only vivo,ficha] [--width 1440]
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';

const { values: a } = parseArgs({
  options: {
    out: { type: 'string', default: 'out/gallery' },
    only: { type: 'string', default: 'vivo,ficha' },
    width: { type: 'string', default: '1440' },
    height: { type: 'string', default: '900' },
  },
});
mkdirSync(a.out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
await Promise.all(
  a.only.split(',').map(async (id) => {
    const page = await browser.newPage({
      viewport: { width: Number(a.width), height: Number(a.height) },
    });
    await page.goto(`http://localhost:4178/tools/gallery/#/${id}`);
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: resolve(a.out, `${id}.png`), fullPage: id !== 'vivo' });
  }),
);
await browser.close();
