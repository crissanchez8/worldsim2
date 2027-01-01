// Regenera las imágenes de los planetas listos de "Crear" (`public/planets/`, D101): semilla 1, mundo
// mediano, con el motor y el pintor de la app. Correrlo si cambia el worldgen o un planeta.
// Uso: node apps/web/scripts/planet-images.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public/planets');
/** Ancho en la página (px), a doble densidad, y calidad del WebP. */
const WIDTH = 928;
const QUALITY = 0.72;
/** Mundos que se generan a la vez. */
const PARALLEL = 3;

const server = await createServer({ root: ROOT, logLevel: 'error', server: { port: 0 } });
await server.listen();
const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 2 });
await page.goto(server.resolvedUrls?.local[0] ?? '');
mkdirSync(OUT, { recursive: true });

// El módulo lo carga la página, no este script: por eso la ruta viaja como dato.
const MODULE = '/src/genesis/planet-image.ts';
const keys = await page.evaluate(async (module) => {
  const { Planets } = await import(module);
  return Planets.rows.map((row) => row.key);
}, MODULE);
const draw = async (key) => {
  const base64 = await page.evaluate(
    async ([module, planet, width, quality]) => {
      const { planetImage } = await import(module);
      return planetImage(planet, width, quality);
    },
    [MODULE, key, WIDTH, QUALITY],
  );
  const bytes = Buffer.from(base64, 'base64');
  writeFileSync(join(OUT, `${key}.webp`), bytes);
  console.log(`${key}: ${(bytes.length / 1000).toFixed(0)} kB`);
};
const queue = [...keys];
await Promise.all(
  Array.from({ length: PARALLEL }, async () => {
    for (let key = queue.shift(); key; key = queue.shift()) await draw(key);
  }),
);
await browser.close();
await server.close();
