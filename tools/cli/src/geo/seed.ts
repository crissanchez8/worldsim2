// Un mundo de `ws geo`: lo genera, lo mide y, si se piden, dibuja sus mapas.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { generateWorld, type TectonicFields, type WorldParams } from '@ws/worldgen';
import { drawMap, MAP_KINDS } from './maps';
import { type GeoMetrics, measureWorld, onRaster } from './metrics';
import { encodePng } from './png';

export interface GeoResult {
  readonly params: WorldParams;
  readonly worldHash: string;
  readonly worldgenMs: number;
  /** ms por etapa del worldgen. */
  readonly stages: Readonly<Record<string, number>>;
  readonly metrics: GeoMetrics;
}

export const mapFile = (p: WorldParams, kind: string) => `${p.mapType}-${p.seed}-${kind}.png`;

export function runGeoSeed(params: WorldParams, mapsDir?: string): GeoResult {
  const stages: Record<string, number> = {};
  let fields: TectonicFields | undefined;
  let open: string | undefined;
  const t0 = performance.now();
  let last = t0;
  const lap = (next?: string) => {
    const now = performance.now();
    if (open !== undefined) stages[open] = now - last;
    open = next;
    last = now;
  };
  const world = generateWorld(params, lap, (s) => {
    if (s.stage === 'plates') fields = s.tectonics;
  });
  lap();
  const worldgenMs = performance.now() - t0;
  if (!fields) throw new Error('ws geo: el worldgen no informó la tectónica');
  const { width, height } = world.raster;
  const tectonics = onRaster(fields, width, height);
  if (mapsDir !== undefined) {
    mkdirSync(mapsDir, { recursive: true });
    for (const kind of MAP_KINDS) {
      const png = encodePng(width, height, drawMap(world, tectonics, kind));
      writeFileSync(join(mapsDir, mapFile(params, kind)), png);
    }
  }
  return {
    params,
    worldHash: world.hash,
    worldgenMs,
    stages,
    metrics: measureWorld(world, tectonics),
  };
}
