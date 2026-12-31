// Yacimientos (P3.7; tabla en `@ws/content`): se sortea un punto por bloque del mapa y queda si ahí la
// geología forma ese mineral. La cantidad por km2 no depende de la resolución.
import { aridityOf, type DepositOrigin, Resources, Soils } from '@ws/content';
import { math, rng } from '@ws/core';
import { slopeAt } from './biomes';
import type { Climate } from './climate';
import { DEPOSITS, HYDROLOGY, PLANET } from './config';
import { sample } from './field';
import { Water } from './hydrology';
import { createPerm, fbmField } from './noise';
import { D8_DX, D8_DY, type Grid } from './raster';
import type { Geology } from './terrain';

/** Yacimientos (`Deposit`, model §4.5), SoA; id 1..count, en orden de provincia y recurso. */
export interface Deposits {
  readonly count: number;
  /** CSR: los de la provincia `p` son los ids de start[p] a start[p + 1] − 1. */
  readonly start: Uint32Array;
  readonly province: Uint16Array;
  /** Celda del ráster donde está. */
  readonly cell: Uint32Array;
  /** Índice de `Resources`. */
  readonly resource: Uint8Array;
  /** tons. */
  readonly quantity: Float64Array;
  /** score [0, 1]: 1 aflora, 0 está hondo. */
  readonly accessibility: Float32Array;
}

export interface DepositInput {
  readonly elevation: Float32Array;
  readonly water: Uint8Array;
  readonly climate: Climate;
  readonly flow: Float32Array;
  readonly soil: Uint8Array;
  readonly volcanism: Uint8Array;
  readonly geology: Geology;
  readonly province: Uint16Array;
}

/** Sub-streams de `worldgenDeposits`: 1–99 el ruido de cada recurso; desde 100, sus orígenes. */
const SUB_CLUSTER = 1;
const SUB_ORIGIN = 100;
const MAX_ORIGINS = 16;

/** Qué tan apta es la celda de tierra `i` para cada ambiente (fraction). */
export function suitability(
  g: Grid,
  cellKm: number,
  input: DepositInput,
  origin: DepositOrigin,
  i: number,
): number {
  const { geology, climate } = input;
  const young = (geology.orogen[i] ?? 0) / 255;
  const old = (geology.oldOrogen[i] ?? 0) / 255;
  const basin = (geology.basin[i] ?? 0) / 255;
  const fire = (input.volcanism[i] ?? 0) / 255;
  /** Costas y ríos son líneas: ocupan una celda entera de cualquier tamaño. */
  const line = Math.min(1, DEPOSITS.lineKm / cellKm);
  const aridity = () =>
    aridityOf({
      temperature: climate.temperature[i] ?? 0,
      precipitation: climate.precipitation[i] ?? 0,
      seasonality: climate.precipSeasonality[i] ?? 0,
    });
  switch (origin) {
    case 'arc':
      return Math.sqrt(young * fire);
    case 'collision':
      return young * (1 - fire);
    case 'oldRange':
      return old;
    case 'shield':
      return 1 - Math.max(young, old, basin, fire);
    case 'basin':
      return basin * (1 - fire);
    case 'placer':
      return (input.flow[i] ?? 0) < HYDROLOGY.riverMinFlow
        ? 0
        : line * math.smoothstep(0, DEPOSITS.placerRange, Math.max(young, old));
    case 'evaporite':
      return (
        (1 - math.smoothstep(DEPOSITS.evaporiteDry, DEPOSITS.evaporiteWet, aridity())) *
        math.lerp(DEPOSITS.evaporiteFlat, 1, basin)
      );
    case 'saltCoast':
      return !touchesOcean(g, input.water, i)
        ? 0
        : line *
            (1 - math.smoothstep(DEPOSITS.saltCoastDry, DEPOSITS.saltCoastWet, aridity())) *
            math.smoothstep(
              DEPOSITS.saltCoastFromC,
              DEPOSITS.saltCoastToC,
              climate.temperature[i] ?? 0,
            );
    case 'weathering':
      return Soils.rows[input.soil[i] ?? 0]?.ironstone ?? 0;
  }
}

function touchesOcean(g: Grid, water: Uint8Array, i: number): boolean {
  const x = i % g.width;
  const y = (i - x) / g.width;
  for (let k = 0; k < 8; k++) {
    const ny = y + (D8_DY[k] ?? 0);
    if (ny < 0 || ny >= g.height) continue;
    const nx = (x + (D8_DX[k] ?? 0) + g.width) % g.width;
    if (water[ny * g.width + nx] === Water.ocean) return true;
  }
  return false;
}

interface Found {
  province: number;
  resource: number;
  cell: number;
  quantity: number;
  accessibility: number;
}

export function computeDeposits(
  seed: number,
  g: Grid,
  cellKm: number,
  provinces: number,
  input: DepositInput,
): Deposits {
  const root = rng.createRng(seed).stream(rng.Streams.worldgenDeposits);
  const heightKm = g.height * cellKm;
  const across = Math.round(PLANET.circumferenceKm / DEPOSITS.blockKm);
  const down = Math.max(1, Math.round(heightKm / DEPOSITS.blockKm));
  const blockCells = [g.width / across, g.height / down] as const;
  const millionKm2 = ((PLANET.circumferenceKm / across) * (heightKm / down)) / 1e6;
  // El ruido regional es liso: alcanza con una grilla gruesa.
  const coarse = { width: DEPOSITS.clusterWidth, height: DEPOSITS.clusterWidth / 2 };
  const shrink = coarse.width / g.width;
  const found: Found[] = [];
  Resources.rows.forEach((row, resource) => {
    if (row.origins.length === 0) return;
    const belts = fbmField(
      createPerm(root.sub(SUB_CLUSTER + resource).at(0, 0)),
      coarse,
      (DEPOSITS.clusterKm * coarse.width) / PLANET.circumferenceKm,
      DEPOSITS.clusterOctaves,
      0.5,
      1,
    );
    row.origins.forEach((o, k) => {
      const sub = SUB_ORIGIN + resource * MAX_ORIGINS + k;
      const stream = root.sub(sub);
      const chance = o.density * millionKm2;
      const most = chance * math.lerp(1, DEPOSITS.clusterPeak, row.clustering);
      for (let b = 0; b < across * down; b++) {
        // Casi todos los bloques se descartan acá: esta tirada va sin crear objetos.
        const roll = rng.rngUniform(seed, rng.Streams.worldgenDeposits, sub, b, 0, 0);
        if (roll >= most) continue;
        const d = stream.at(b, 1);
        const x = Math.floor(((b % across) + d.uniform()) * blockCells[0]);
        const y = Math.floor((Math.floor(b / across) + d.uniform()) * blockCells[1]);
        const i = Math.min(g.height - 1, y) * g.width + Math.min(g.width - 1, x);
        const province = input.province[i] ?? 0;
        if (province === 0 || input.water[i] !== Water.land) continue;
        const noise = sample(coarse, belts, (x + 0.5) * shrink - 0.5, (y + 0.5) * shrink - 0.5);
        const rich =
          DEPOSITS.clusterPeak * math.smoothstep(DEPOSITS.clusterFrom, DEPOSITS.clusterTo, noise);
        const region = math.lerp(1, rich, row.clustering);
        if (roll >= chance * region * suitability(g, cellKm, input, o.origin, i)) continue;
        // En una ladera la erosión deja la veta a la vista.
        const exposed = math.smoothstep(
          0,
          DEPOSITS.exposedSlope,
          slopeAt(g, input.elevation, i) / cellKm,
        );
        found.push({
          province,
          resource,
          cell: i,
          quantity: o.tons * math.exp(d.normal(0, o.spread)),
          accessibility: math.lerp(o.access[0], o.access[1], (d.uniform() + exposed) / 2),
        });
      }
    });
  });
  found.sort((a, b) => a.province - b.province || a.resource - b.resource || a.cell - b.cell);
  return pack(found, provinces);
}

function pack(found: readonly Found[], provinces: number): Deposits {
  const count = found.length;
  const out = {
    count,
    start: new Uint32Array(provinces + 2),
    province: new Uint16Array(count + 1),
    cell: new Uint32Array(count + 1),
    resource: new Uint8Array(count + 1),
    quantity: new Float64Array(count + 1),
    accessibility: new Float32Array(count + 1),
  };
  found.forEach((f, k) => {
    out.province[k + 1] = f.province;
    out.cell[k + 1] = f.cell;
    out.resource[k + 1] = f.resource;
    out.quantity[k + 1] = f.quantity;
    out.accessibility[k + 1] = f.accessibility;
    out.start[f.province + 1] = (out.start[f.province + 1] ?? 0) + 1;
  });
  // De cantidades por provincia a primer id (la 0 no tiene ninguno).
  out.start[0] = 1;
  for (let p = 0; p <= provinces; p++) {
    out.start[p + 1] = (out.start[p + 1] ?? 0) + (out.start[p] ?? 0);
  }
  return out;
}

/** Ids de los yacimientos de una provincia. */
export function depositsOf(d: Deposits, province: number): readonly number[] {
  const from = d.start[province] ?? 1;
  const to = d.start[province + 1] ?? from;
  return Array.from({ length: to - from }, (_, k) => from + k);
}
