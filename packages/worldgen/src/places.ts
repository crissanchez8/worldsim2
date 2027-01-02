// Lugares con nombre (P3.10, D80): océanos, mares, cordilleras y ríos grandes, y los nombres de las
// provincias. Son provisorios: cada región del mapa usa un idioma inventado, sin relación con los
// pueblos de la simulación (P4 los reemplaza).
import { createPhonology, makeName, type Phonology } from '@ws/lang';
import { rng } from '@ws/core';
import { HYDROLOGY, PLACES } from './config';
import { distanceTo, gaussianBlur } from './field';
import { Water } from './hydrology';
import { D8_DX, D8_DY, D8_LENGTH, type Grid, neighbor, NO_DIR, wrapDx } from './raster';
import { assignRegions, placeSeeds } from './regions';
import type { PlaceStatic, ProvinceStatic } from './world-static';

/** Tipos de lugar; el orden es el valor guardado (no reasignar). */
export const PLACE_KINDS = ['ocean', 'sea', 'range', 'river'] as const;
export type PlaceKind = (typeof PLACE_KINDS)[number];

/** Sub-streams de `worldgenProvinces` (1 = provincias, 2 y 5 = zonas marítimas; no reasignar). */
const SUB_OCEANS = 3;
const SUB_RANGES = 4;
/** Sub-streams de `naming` propios del mapa (la simulación usa los bajos; no reasignar). */
const SUB_REGIONS = 101;
const SUB_LANGUAGES = 102;
const SUB_PROVINCE_NAMES = 103;
const SUB_PLACE_NAMES = 104;

interface Found {
  readonly kind: PlaceKind;
  readonly x: number;
  readonly y: number;
  readonly size: number;
}

/** Media de un campo por bloques de `f` × `f` celdas. */
function reduce(g: Grid, f: number, value: (i: number) => number): Float64Array {
  const w = g.width / f;
  const out = new Float64Array(w * (g.height / f));
  for (let i = 0; i < g.width * g.height; i++) {
    const x = i % g.width;
    const at = Math.floor((i - x) / g.width / f) * w + Math.floor(x / f);
    out[at] = (out[at] ?? 0) + value(i) / (f * f);
  }
  return out;
}

/** Reparte las celdas marcadas en regiones de ≈ `areaKm2`. */
function split(
  g: Grid,
  cellKm: number,
  mask: Uint8Array,
  areaKm2: number,
  seed: number,
  sub: number,
) {
  const candidates: number[] = [];
  mask.forEach((v, i) => {
    if (v) candidates.push(i);
  });
  const region = new Uint16Array(mask.length);
  if (candidates.length === 0) return { region, count: 0 };
  const target = Math.max(1, Math.round((candidates.length * cellKm * cellKm) / areaKm2));
  const seeds = placeSeeds(g, { target, candidates: Int32Array.from(candidates), seed, sub });
  const count = assignRegions(g, seeds, region, mask);
  return { region, count };
}

/** Superficie de cada región y su celda más interior: ahí va el rótulo. */
function measure(g: Grid, cellKm: number, region: Uint16Array, count: number) {
  const area = new Float64Array(count + 1);
  const at = new Int32Array(count + 1);
  const inside = new Float64Array(count + 1).fill(-1);
  const border = distanceTo(g, (i) => {
    const x = i % g.width;
    const y = (i - x) / g.width;
    for (let k = 0; k < 8; k++) {
      const ny = y + (D8_DY[k] ?? 0);
      if (ny < 0 || ny >= g.height) return true;
      if (region[neighbor(g, i, k)] !== region[i]) return true;
    }
    return false;
  });
  region.forEach((r, i) => {
    if (r === 0) return;
    area[r] = (area[r] ?? 0) + cellKm * cellKm;
    // Sin bordes (un océano único), cualquier celda sirve: queda la primera.
    const depth = Math.min(border[i] ?? 0, g.width);
    if (depth > (inside[r] ?? 0)) {
      inside[r] = depth;
      at[r] = i;
    }
  });
  return { area, at };
}

/**
 * Océanos y mares: un mar es agua rodeada de tierra; el resto se reparte en océanos. Devuelve el
 * lugar (índice en `found`, desde 1) de cada zona marítima.
 */
function findSeas(
  seed: number,
  g: Grid,
  cellKm: number,
  water: Uint8Array,
  seaZone: Uint16Array,
  zones: number,
  found: Found[],
): Uint16Array {
  const f = g.width / PLACES.oceanGridWidth;
  const small = { width: g.width / f, height: g.height / f };
  const km = cellKm * f;
  const land = reduce(g, f, (i) => (water[i] === Water.ocean ? 0 : 1));
  const around = land.slice();
  gaussianBlur(small, around, PLACES.enclosureKm / km);
  const open = (i: number) => (land[i] ?? 0) < 0.5;
  const closed = (i: number) => (around[i] ?? 0) >= PLACES.enclosedShare;
  const seas = split(
    small,
    km,
    Uint8Array.from(land, (_, i) => (open(i) && closed(i) ? 1 : 0)),
    PLACES.seaKm2,
    seed,
    SUB_OCEANS,
  );
  const seaSize = measure(small, km, seas.region, seas.count);
  const placeOf = new Uint16Array(land.length);
  const add = (kind: PlaceKind, at: number, size: number) => {
    const x = at % small.width;
    found.push({ kind, x: (x + 0.5) * f, y: ((at - x) / small.width + 0.5) * f, size });
    return found.length;
  };
  const seaPlace = Uint16Array.from(seaSize.area, (km2, r) =>
    r > 0 && km2 >= PLACES.minSeaKm2 ? add('sea', seaSize.at[r] ?? 0, km2) : 0,
  );
  seas.region.forEach((r, i) => {
    placeOf[i] = seaPlace[r] ?? 0;
  });
  // Los golfos chicos quedan en el océano que los rodea.
  const oceans = split(
    small,
    km,
    Uint8Array.from(land, (_, i) => (open(i) && placeOf[i] === 0 ? 1 : 0)),
    PLACES.oceanKm2,
    seed,
    SUB_OCEANS,
  );
  const oceanSize = measure(small, km, oceans.region, oceans.count);
  const oceanPlace = Uint16Array.from(oceanSize.area, (km2, r) =>
    r === 0 ? 0 : add(km2 >= PLACES.minOceanKm2 ? 'ocean' : 'sea', oceanSize.at[r] ?? 0, km2),
  );
  oceans.region.forEach((r, i) => {
    if (r !== 0) placeOf[i] = oceanPlace[r] ?? 0;
  });

  // Cada zona es del lugar que más la ocupa; un mar interior más chico que la grilla, de uno propio.
  const votes = Array.from({ length: zones + 1 }, () => new Map<number, number>());
  const first = new Int32Array(zones + 1).fill(-1);
  const cells = new Uint32Array(zones + 1);
  seaZone.forEach((z, i) => {
    if (z === 0) return;
    if ((first[z] ?? -1) < 0) first[z] = i;
    cells[z] = (cells[z] ?? 0) + 1;
    const x = i % g.width;
    const p = placeOf[Math.floor((i - x) / g.width / f) * small.width + Math.floor(x / f)] ?? 0;
    const of = votes[z];
    if (p !== 0) of?.set(p, (of.get(p) ?? 0) + 1);
  });
  return Uint16Array.from(votes, (of, z) => {
    if (z === 0) return 0;
    let best = 0;
    let most = 0;
    for (const [p, c] of of) {
      if (c > most || (c === most && p < best)) {
        best = p;
        most = c;
      }
    }
    if (best !== 0) return best;
    const x = (first[z] ?? 0) % g.width;
    found.push({
      kind: 'sea',
      x,
      y: ((first[z] ?? 0) - x) / g.width,
      size: (cells[z] ?? 0) * cellKm * cellKm,
    });
    return found.length;
  });
}

/** Cordilleras: tierra alta levantada por un choque de placas, viejo o nuevo. */
function findRanges(
  seed: number,
  g: Grid,
  cellKm: number,
  water: Uint8Array,
  elevation: Float32Array,
  uplifted: (i: number) => number,
  found: Found[],
): void {
  const f = g.width / PLACES.rangeGridWidth;
  const small = { width: g.width / f, height: g.height / f };
  const km = cellKm * f;
  const land = (i: number) => water[i] === Water.land;
  const height = reduce(g, f, (i) => (land(i) ? (elevation[i] ?? 0) : 0));
  const lifted = reduce(g, f, (i) => (land(i) ? uplifted(i) : 0));
  const mask = Uint8Array.from(height, (h, i) =>
    h >= PLACES.rangeFromM && (lifted[i] ?? 0) >= PLACES.rangeUplift ? 1 : 0,
  );
  const { region, count } = split(small, km, mask, PLACES.rangeKm2, seed, SUB_RANGES);
  const { area, at } = measure(small, km, region, count);
  for (let r = 1; r <= count; r++) {
    if ((area[r] ?? 0) < PLACES.minRangeKm2) continue;
    const x = (at[r] ?? 0) % small.width;
    const y = ((at[r] ?? 0) - x) / small.width;
    found.push({ kind: 'range', x: (x + 0.5) * f, y: (y + 0.5) * f, size: area[r] ?? 0 });
  }
}

/** Ríos: el curso principal de cada cuenca, de la boca hacia arriba por el brazo de más caudal. */
function findRivers(
  g: Grid,
  cellKm: number,
  water: Uint8Array,
  flow: Float32Array,
  flowDir: Uint8Array,
  province: Uint16Array,
  provinces: number,
  found: Found[],
): Uint16Array {
  const river = new Uint16Array(provinces + 1);
  const riverFlow = new Float32Array(provinces + 1);
  const mouths: number[] = [];
  for (let i = 0; i < flow.length; i++) {
    if (water[i] !== Water.land || (flow[i] ?? 0) < HYDROLOGY.borderRiverFlow) continue;
    const down = flowDir[i] === NO_DIR ? -1 : neighbor(g, i, flowDir[i] ?? 0);
    if (down < 0 || water[down] === Water.ocean || water[down] === Water.salt) mouths.push(i);
  }
  mouths.sort((a, b) => (flow[b] ?? 0) - (flow[a] ?? 0) || a - b);
  for (const mouth of mouths) {
    const course: number[] = [];
    let length = 0;
    for (let i = mouth; i >= 0 && (flow[i] ?? 0) >= HYDROLOGY.riverMinFlow;) {
      course.push(i);
      const x = i % g.width;
      const y = (i - x) / g.width;
      let up = -1;
      let step = 0;
      for (let k = 0; k < 8; k++) {
        const ny = y + (D8_DY[k] ?? 0);
        if (ny < 0 || ny >= g.height) continue;
        const j = ny * g.width + ((x + (D8_DX[k] ?? 0) + g.width) % g.width);
        if (flowDir[j] !== (k + 4) % 8) continue;
        if (up < 0 || (flow[j] ?? 0) > (flow[up] ?? 0)) {
          up = j;
          step = D8_LENGTH[k] ?? 1;
        }
      }
      length += step * cellKm;
      i = up;
    }
    if (length < PLACES.minRiverKm) continue;
    const middle = course[course.length >> 1] ?? mouth;
    const x = middle % g.width;
    found.push({ kind: 'river', x, y: (middle - x) / g.width, size: length });
    for (const i of course) {
      const p = province[i] ?? 0;
      if (p === 0 || (flow[i] ?? 0) <= (riverFlow[p] ?? 0)) continue;
      riverFlow[p] = flow[i] ?? 0;
      river[p] = found.length;
    }
  }
  return river;
}

/** Nombres sin repetir, en el idioma de cada región. */
class Namer {
  private readonly used = new Set<string>();
  private readonly stream: rng.Stream;

  constructor(seed: number) {
    this.stream = rng.createRng(seed).stream(rng.Streams.naming);
  }

  name(sub: number, id: number, language: Phonology): string {
    let text = '';
    for (let attempt = 0; attempt < PLACES.nameAttempts; attempt++) {
      text = makeName(language, 'place', this.stream.sub(sub).at(id, attempt));
      if (text.length <= PLACES.maxNameLetters && !this.used.has(text)) break;
    }
    this.used.add(text);
    return text;
  }
}

/** Idioma de cada punto del mapa: el del foco más cercano. */
function languages(
  seed: number,
  g: Grid,
  provinces: Pick<ProvinceStatic, 'count' | 'seatX' | 'seatY'>,
): (x: number, y: number) => Phonology {
  const { count, seatX, seatY } = provinces;
  const stream = rng.createRng(seed).stream(rng.Streams.naming);
  const total = Math.max(1, Math.round(count / PLACES.provincesPerLanguage));
  const spoken = Array.from({ length: total }, (_, k) => {
    const p = 1 + stream.sub(SUB_REGIONS).at(k, 0).int(count);
    const language = createPhonology(stream.sub(SUB_LANGUAGES).at(k, 0).uint32());
    return { x: seatX[p] ?? 0, y: seatY[p] ?? 0, language };
  });
  return (x, y) => {
    let best = spoken[0];
    let least = Infinity;
    for (const s of spoken) {
      const dx = wrapDx(g.width, s.x, x);
      const square = dx * dx + (y - s.y) * (y - s.y);
      if (square < least) {
        least = square;
        best = s;
      }
    }
    if (!best) throw new Error('worldgen: sin idiomas para nombrar');
    return best.language;
  };
}

export interface PlaceInput {
  readonly water: Uint8Array;
  readonly elevation: Float32Array;
  readonly flow: Float32Array;
  readonly flowDir: Uint8Array;
  /** Cuánto levantó el terreno un choque de placas, viejo o nuevo (score [0, 255]). */
  readonly orogen: Uint8Array;
  readonly oldOrogen: Uint8Array;
  readonly province: Uint16Array;
  readonly provinces: Pick<ProvinceStatic, 'count' | 'seatX' | 'seatY'>;
  readonly seaZone: Uint16Array;
  readonly zoneCount: number;
}

export function namePlaces(
  seed: number,
  g: Grid,
  cellKm: number,
  input: PlaceInput,
): {
  readonly places: PlaceStatic;
  /** Nombre por provincia (índice = id). */
  readonly provinceNames: readonly string[];
  /** Lugar del río principal de cada provincia (0 = ninguno). */
  readonly river: Uint16Array;
  /** Lugar (océano o mar) de cada zona marítima. */
  readonly sea: Uint16Array;
} {
  const { water, elevation, flow, flowDir, orogen, oldOrogen, province, provinces } = input;
  const found: Found[] = [];
  const sea = findSeas(seed, g, cellKm, water, input.seaZone, input.zoneCount, found);
  findRanges(
    seed,
    g,
    cellKm,
    water,
    elevation,
    (i) => Math.max(orogen[i] ?? 0, oldOrogen[i] ?? 0) / 255,
    found,
  );
  const river = findRivers(g, cellKm, water, flow, flowDir, province, provinces.count, found);

  const languageAt = languages(seed, g, provinces);
  const namer = new Namer(seed);
  const provinceNames = [''];
  for (let p = 1; p <= provinces.count; p++) {
    const language = languageAt(provinces.seatX[p] ?? 0, provinces.seatY[p] ?? 0);
    provinceNames.push(namer.name(SUB_PROVINCE_NAMES, p, language));
  }
  const names = found.map((f, k) => namer.name(SUB_PLACE_NAMES, k + 1, languageAt(f.x, f.y)));
  return {
    places: {
      count: found.length,
      name: ['', ...names],
      kind: Uint8Array.from([0, ...found.map((f) => PLACE_KINDS.indexOf(f.kind))]),
      x: Float32Array.from([0, ...found.map((f) => f.x)]),
      y: Float32Array.from([0, ...found.map((f) => f.y)]),
      size: Float32Array.from([0, ...found.map((f) => f.size)]),
    },
    provinceNames,
    river,
    sea,
  };
}
