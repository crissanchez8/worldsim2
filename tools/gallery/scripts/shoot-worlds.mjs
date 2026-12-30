// Renders reales del mapa para la galería (P2.9): varios mundos en varias fechas, con el estilo y la
// paleta finales, contra el build de la web y el Google Chrome instalado (GPU real, L-010).
//   pnpm --filter @ws/web build && pnpm --filter @ws/web preview --port 4176
//   node tools/gallery/scripts/shoot-worlds.mjs --seed 1 --shot atlas:9500 --shot vivo:13000:900,420,520
// Cada toma es `nombre:k[:x,z,distancia]`. Guarda un JPG y, si la toma tiene cámara, los
// asentamientos proyectados a píxeles (para dibujar los símbolos del Design System encima).
/* global window, document */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';

const { values: a } = parseArgs({
  options: {
    base: { type: 'string', default: 'http://localhost:4176' },
    seed: { type: 'string', default: '1' },
    map: { type: 'string', default: 'continents' },
    shot: { type: 'string', multiple: true, default: [] },
    width: { type: 'string', default: '1440' },
    height: { type: 'string', default: '900' },
    dpr: { type: 'string', default: '1' },
    out: { type: 'string', default: 'tools/gallery/public/maps' },
  },
});
const RUN_TIMEOUT_MS = 300_000;
const SETTLE_MS = 2500;
const NO_LEVEL = 255;
/** Versión del motor del link compartido (packages/core/src/version.ts). */
const ENGINE_VERSION = '0.1.3';

mkdirSync(a.out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({
  viewport: { width: Number(a.width), height: Number(a.height) },
  deviceScaleFactor: Number(a.dpr),
});
for (const shot of a.shot) {
  const [name, k, camera] = shot.split(':');
  const url = new URL('/mundo', a.base);
  const params = { seed: a.seed, size: 'medium', map: a.map, land: '0.3', v: ENGINE_VERSION };
  for (const [key, value] of Object.entries({ ...params, markers: '0' }))
    url.searchParams.set(key, value);
  const [x, z, distance] = camera?.split(',') ?? [];
  if (camera)
    for (const [key, value] of Object.entries({ x, z, distance })) url.searchParams.set(key, value);
  // La misma página sirve para todas las tomas con la misma cámara: se simula una sola vez.
  if (page.url() !== url.toString()) {
    await page.goto(url.toString());
    await page.waitForFunction(() => window.__live?.status()?.fastForward === 'done', null, {
      timeout: RUN_TIMEOUT_MS,
      polling: 500,
    });
    await page.addStyleTag({
      content: 'body { visibility: hidden } [role="main"], [role="main"] * { visibility: visible }',
    });
  }
  await page.evaluate((kk) => window.__live.scrub(kk), Number(k));
  await page.waitForTimeout(SETTLE_MS);
  const data = await page.evaluate(
    ({ kk, none }) => {
      const frame = window.__live.frameData(kk);
      const names = new Map(window.__live.names().settlements.map(([, n, p]) => [p, n]));
      const settlements = [];
      for (let p = 1; p < frame.level.length; p++) {
        if (frame.level[p] === none) continue;
        const at = window.__mapDebug.project(...window.__mapDebug.centroid(p));
        if (!at) continue;
        const [px, py] = Array.isArray(at) ? at : [at.x, at.y];
        if (px < 0 || py < 0 || px > window.innerWidth || py > window.innerHeight) continue;
        const capital = frame.capitals.some(([, province]) => province === p);
        settlements.push([Math.round(px), Math.round(py), frame.level[p], capital, names.get(p)]);
      }
      const owners = new Set(Array.from(frame.owner).filter(Boolean));
      return { polities: owners.size, year: document.title, settlements };
    },
    { kk: Number(k), none: NO_LEVEL },
  );
  await page.screenshot({ path: resolve(a.out, `${name}.jpg`), type: 'jpeg', quality: 84 });
  if (camera)
    writeFileSync(resolve(a.out, `${name}.json`), JSON.stringify({ k: Number(k), ...data }));
  console.log(`${name} · k=${k} · ${data.polities} estados · ${data.settlements.length} símbolos`);
}
await browser.close();
