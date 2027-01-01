// Datos de render que salen del `WorldStatic` (CPU, puro): texturas y cintas de río. Se mide su
// costo en la carga (`MapReport.load.mapDataMs`).
import type { WorldStatic } from '@ws/worldgen';
import { provinceColors, type ColorMode } from './colors';
import { CHUNK_SIZE, RIVERS } from './config';
import {
  buildRiverGeometry,
  flowT,
  type RiverColumnGeometry,
  smoothRiver,
  traceRivers,
} from './rivers';
import { colorTableTexels, provinceIdTexels, reliefTexels } from './textures';

export interface MapData {
  readonly texels: {
    readonly relief: Uint16Array;
    readonly ids: Uint8Array;
    readonly colors: Uint8Array;
  };
  readonly rivers: readonly RiverColumnGeometry[];
  readonly riverLines: number;
  /** Elevación máxima del ráster (m). */
  readonly maxElevation: number;
}

export function buildMapData(world: WorldStatic, colorMode: ColorMode): MapData {
  const r = world.raster;
  const { count } = world.provinces;
  let maxElevation = 0;
  for (const e of r.elevation) if (e > maxElevation) maxElevation = e;
  const lines = traceRivers(r, RIVERS.minFlow).map((l) => smoothRiver(l, RIVERS.smoothing));
  return {
    texels: {
      relief: reliefTexels(r.elevation, r.water, r.ice),
      ids: provinceIdTexels(r.province, r.width, r.height),
      colors: colorTableTexels(provinceColors(colorMode, count), count),
    },
    rivers: buildRiverGeometry(lines, r.width, CHUNK_SIZE, (f) =>
      flowT(f, RIVERS.minFlow, RIVERS.maxFlow),
    ),
    riverLines: lines.length,
    maxElevation,
  };
}
