// Zonas marítimas v2 (P3.10): aguas costeras (chicas, a la vista de tierra) y océano abierto
// (grandes). Un golfo o un mar angosto es todo costero. Los retazos se suman a una zona vecina.
import { SEAS } from './config';
import type { Crossing } from './crossings';
import { Water } from './hydrology';
import { type Grid, wrapDx } from './raster';
import { assignRegions, mergeSmallRegions, placeSeeds } from './regions';
import type { SeaZoneStatic } from './world-static';

/** Sub-streams de `worldgenProvinces` (no reasignar; 1 = provincias, 3 y 4 = lugares). */
const SUB_COAST_SEEDS = 2;
const SUB_OPEN_SEEDS = 5;

/** 1 donde el agua del océano está cerca de tierra. */
function coastalWater(g: Grid, cellKm: number, water: Uint8Array, shore: Int32Array): Uint8Array {
  const out = new Uint8Array(water.length);
  const reach = (SEAS.coastalKm / cellKm) ** 2;
  for (let i = 0; i < out.length; i++) {
    const from = shore[i] ?? -1;
    if (water[i] !== Water.ocean || from < 0) continue;
    const x = i % g.width;
    const fx = from % g.width;
    const dx = wrapDx(g.width, fx, x);
    const dy = (i - x - (from - fx)) / g.width;
    if (dx * dx + dy * dy <= reach) out[i] = 1;
  }
  return out;
}

export function assignSeaZones(
  seed: number,
  g: Grid,
  target: number,
  cellKm: number,
  water: Uint8Array,
  shore: Int32Array,
): { readonly seaZone: Uint16Array; readonly count: number; readonly coastal: Uint8Array } {
  const n = g.width * g.height;
  const near = coastalWater(g, cellKm, water, shore);
  const ocean = (i: number) => water[i] === Water.ocean;
  let coastCells = 0;
  let openCells = 0;
  for (let i = 0; i < n; i++) {
    if (!ocean(i)) continue;
    if (near[i]) coastCells++;
    else openCells++;
  }
  // Costa y mar abierto se reparten por separado: el límite entre los dos es el alcance de la vista.
  const weight = coastCells + openCells / SEAS.openSize;
  const seaZone = new Uint16Array(n);
  let zones = 0;
  for (const { kind, cells, sub } of [
    { kind: 1, cells: coastCells, sub: SUB_COAST_SEEDS },
    { kind: 0, cells: openCells / SEAS.openSize, sub: SUB_OPEN_SEEDS },
  ]) {
    if (cells === 0) continue;
    const passable = Uint8Array.from(near, (v, i) => (v === kind && ocean(i) ? 1 : 0));
    const candidates: number[] = [];
    for (let y = 0; y < g.height; y += SEAS.seedStep) {
      for (let x = 0; x < g.width; x += SEAS.seedStep) {
        if (passable[y * g.width + x]) candidates.push(y * g.width + x);
      }
    }
    const seeds = placeSeeds(g, {
      target: Math.max(1, Math.round((target * cells) / weight)),
      candidates: Int32Array.from(candidates),
      seed,
      sub,
    });
    const part = new Uint16Array(n);
    const count = assignRegions(g, seeds, part, passable);
    for (let i = 0; i < n; i++) if (part[i]) seaZone[i] = zones + (part[i] ?? 0);
    zones += count;
  }
  const minCells = Math.ceil(SEAS.minZoneKm2 / (cellKm * cellKm));
  return { seaZone, count: mergeSmallRegions(g, seaZone, zones, minCells), coastal: near };
}

/** Datos por zona. `straits`: los cruces que el grafo de provincias usa como estrechos. */
export function seaZoneStatics(
  cellKm: number,
  seaZone: Uint16Array,
  count: number,
  near: Uint8Array,
  straits: readonly Crossing[],
): Omit<SeaZoneStatic, 'sea'> {
  const area = new Float64Array(count + 1);
  const coastalKm2 = new Float64Array(count + 1);
  const cellArea = cellKm * cellKm;
  for (let i = 0; i < seaZone.length; i++) {
    const z = seaZone[i] ?? 0;
    if (z === 0) continue;
    area[z] = (area[z] ?? 0) + cellArea;
    if (near[i]) coastalKm2[z] = (coastalKm2[z] ?? 0) + cellArea;
  }
  const strait = new Uint8Array(count + 1);
  for (const { cell } of straits) {
    const z = seaZone[cell] ?? 0;
    if (z !== 0) strait[z] = 1;
  }
  const coastal = Uint8Array.from(area, (km2, z) => (2 * (coastalKm2[z] ?? 0) > km2 ? 1 : 0));
  return { count, area, coastal, strait };
}
