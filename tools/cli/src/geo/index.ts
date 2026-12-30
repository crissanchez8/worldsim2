// `ws geo` (P3.0/P3.14): genera N mundos en paralelo, los mide contra los criterios de salud
// geográfica y escribe el reporte (y los mapas). Sale con 1 si menos del 90 % cumple todo.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { MapTypes } from '@ws/content';
import { ENGINE_VERSION } from '@ws/core';
import { validateParams, type WorldParams } from '@ws/worldgen';
import { failedChecks, type GeoReport, suitePasses, toHtml, toMarkdown } from './report';
import type { GeoResult } from './seed';

export interface GeoOptions {
  readonly worlds: readonly WorldParams[];
  readonly size: string;
  readonly workers: number;
  readonly out: string;
  readonly maps: boolean;
  readonly compareTo?: string;
  readonly saveTo?: string;
}

/** Mundos en paralelo: cada uno usa ~300 MB, y más de cuatro no terminan antes. */
const MAX_WORKERS = 4;

/** Sin `--map`, las semillas se reparten entre todos los tipos de mapa, con su tierra sugerida. */
export function parseGeoArgs(args: readonly string[]): GeoOptions {
  const value = (flag: string) => {
    const i = args.indexOf(flag);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const list = value('--seed-list');
  const count = Number(value('--seeds') ?? 30);
  const seeds = list ? list.split(',').map(Number) : Array.from({ length: count }, (_, k) => k + 1);
  const size = value('--size') ?? 'medium';
  const map = value('--map');
  const land = value('--land');
  const worlds = seeds.map((seed, k) => {
    const type = map ? MapTypes.byKey(map) : MapTypes.rows[k % MapTypes.rows.length];
    if (!type) throw new Error('ws geo: no hay tipos de mapa');
    const landFraction = land === undefined ? type.defaultLandFraction : Number(land);
    return { seed, size, mapType: type.key, landFraction };
  });
  for (const w of worlds) validateParams(w);
  const workers = Number(
    value('--workers') ?? Math.max(1, Math.min(MAX_WORKERS, worlds.length, cpus().length - 1)),
  );
  if (!(Number.isInteger(workers) && workers >= 1)) throw new Error('--workers ≥ 1');
  const compareTo = value('--compare');
  const saveTo = value('--save');
  return {
    worlds,
    size,
    workers,
    out: value('--out') ?? 'out/geo',
    maps: args.includes('--maps'),
    ...(compareTo === undefined ? {} : { compareTo }),
    ...(saveTo === undefined ? {} : { saveTo }),
  };
}

function runInWorker(params: WorldParams, mapsDir?: string): Promise<GeoResult> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./worker.mjs', import.meta.url), {
      workerData: { params, mapsDir },
    });
    worker.once('message', (result: GeoResult) => {
      resolve(result);
      void worker.terminate();
    });
    worker.once('error', reject);
  });
}

export async function runGeo(
  options: GeoOptions,
  log: (line: string) => void,
): Promise<{ readonly text: string; readonly ok: boolean }> {
  const queue = options.worlds.map((params, k) => ({ params, k }));
  const results: GeoResult[] = [];
  const lane = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const { params, k } = next;
      const r = await runInWorker(params, options.maps ? options.out : undefined);
      results[k] = r;
      const bad = failedChecks(r.metrics);
      log(
        `${params.mapType} ${params.seed}: ${(r.worldgenMs / 1000).toFixed(1)} s · ${bad.length ? `❌ ${bad.join(', ')}` : '✅'}`,
      );
    }
  };
  await Promise.all(Array.from({ length: options.workers }, lane));
  const report: GeoReport = {
    engine: ENGINE_VERSION,
    size: options.size,
    generatedAt: new Date().toISOString(),
    results,
  };
  const baseline = options.compareTo
    ? (JSON.parse(readFileSync(options.compareTo, 'utf8')) as GeoReport)
    : undefined;
  const text = toMarkdown(report, baseline);
  mkdirSync(options.out, { recursive: true });
  writeFileSync(join(options.out, 'report.md'), text);
  writeFileSync(join(options.out, 'report.json'), `${JSON.stringify(report, null, 1)}\n`);
  if (options.maps) writeFileSync(join(options.out, 'maps.html'), toHtml(report));
  if (options.saveTo) writeFileSync(options.saveTo, `${JSON.stringify(report, null, 1)}\n`);
  return { text, ok: suitePasses(report) };
}
