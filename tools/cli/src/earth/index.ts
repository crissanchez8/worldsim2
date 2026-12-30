// `ws earth` (P3.3, D78): corre el clima del motor sobre el relieve real de la Tierra y lo compara
// con la lluvia medida. Los parámetros de `CLIMATE` se ajustaron contra esta misma lluvia: no es una
// validación independiente, sino el piso que ningún cambio posterior debería romper.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { type Climate, computeClimate, PLANET } from '@ws/worldgen';

interface Region {
  readonly key: string;
  /** degrees (sur a norte; oeste a este). */
  readonly lat: readonly [number, number];
  readonly lon: readonly [number, number];
  /** mm_per_year. */
  readonly mm: number;
  /** ratio [−1, 1]. */
  readonly seasonality: number;
}
interface Reference {
  readonly source: string;
  readonly regions: readonly Region[];
  readonly bands: readonly { readonly lat: readonly [number, number]; readonly mm: number }[];
}

/** Grilla del relieve de origen (un punto por grado) y la del modelo. */
const SOURCE = { width: 360, height: 180 } as const;
const GRID = { width: 1024, height: 512 } as const;
/** Suma al comparar cocientes (mm_per_year): entre 40 y 80 mm no hay diferencia que importe. */
const FLOOR_MM = 80;

export interface EarthRow {
  readonly key: string;
  readonly model: number;
  readonly measured: number;
  readonly modelSeason: number;
  readonly measuredSeason: number;
}

export interface EarthReport {
  readonly rows: readonly EarthRow[];
  readonly bands: readonly {
    readonly lat: readonly [number, number];
    readonly model: number;
    readonly measured: number;
  }[];
  /** Error típico por región como factor (ratio: 1,5 = se equivoca por la mitad o el doble de eso). */
  readonly typicalFactor: number;
  /** Correlación entre regiones, en raíz de la lluvia (ratio). */
  readonly correlation: number;
}

const file = (name: string) => readFileSync(new URL(`./${name}`, import.meta.url));

/** Relieve de la Tierra (m) en la grilla del modelo, bilineal. */
export function earthRelief(): Float32Array {
  const raw = gunzipSync(file('relief-1deg.i16.gz'));
  const at = (x: number, y: number) => {
    const row = Math.max(0, Math.min(SOURCE.height - 1, y));
    const column = (x + SOURCE.width) % SOURCE.width;
    return raw.readInt16LE((row * SOURCE.width + column) * 2);
  };
  const out = new Float32Array(GRID.width * GRID.height);
  const s = SOURCE.width / GRID.width;
  for (let y = 0; y < GRID.height; y++) {
    const sy = (y + 0.5) * s - 0.5;
    const y0 = Math.floor(sy);
    for (let x = 0; x < GRID.width; x++) {
      const sx = (x + 0.5) * s - 0.5;
      const x0 = Math.floor(sx);
      const [fx, fy] = [sx - x0, sy - y0];
      const top = at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx;
      const low = at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx;
      out[y * GRID.width + x] = top * (1 - fy) + low * fy;
    }
  }
  return out;
}

export function compareEarth(): { report: EarthReport; climate: Climate; elevation: Float32Array } {
  const reference = JSON.parse(file('reference.json').toString('utf8')) as Reference;
  const elevation = earthRelief();
  const ocean = Uint8Array.from(elevation, (h) => (h <= 0 ? 1 : 0));
  const climate = computeClimate(GRID, elevation, ocean, PLANET.circumferenceKm / GRID.width);

  const mean = (
    field: Float32Array,
    lat: readonly [number, number],
    lon: readonly [number, number],
  ) => {
    let sum = 0;
    let cells = 0;
    for (let y = 0; y < GRID.height; y++) {
      const la = 90 - ((y + 0.5) * 180) / GRID.height;
      if (la < lat[0] || la > lat[1]) continue;
      for (let x = 0; x < GRID.width; x++) {
        const east = ((x + 0.5) * 360) / GRID.width;
        const lo = east > 180 ? east - 360 : east;
        const i = y * GRID.width + x;
        if (lo < lon[0] || lo > lon[1] || ocean[i]) continue;
        sum += field[i] ?? 0;
        cells++;
      }
    }
    return sum / Math.max(1, cells);
  };
  const rows = reference.regions.map((r) => ({
    key: r.key,
    model: mean(climate.precipitation, r.lat, r.lon),
    measured: r.mm,
    modelSeason: mean(climate.precipSeasonality, r.lat, r.lon),
    measuredSeason: r.seasonality,
  }));
  const bands = reference.bands.map((b) => ({
    lat: b.lat,
    model: mean(climate.precipitation, b.lat, [-180, 180]),
    measured: b.mm,
  }));
  const logs = rows.map((r) => Math.log((r.model + FLOOR_MM) / (r.measured + FLOOR_MM)));
  const typicalFactor = Math.exp(Math.sqrt(logs.reduce((s, x) => s + x * x, 0) / logs.length));
  const correlation = pearson(
    rows.map((r) => Math.sqrt(r.model)),
    rows.map((r) => Math.sqrt(r.measured)),
  );
  return { report: { rows, bands, typicalFactor, correlation }, climate, elevation };
}

function pearson(a: readonly number[], b: readonly number[]): number {
  const mean = (v: readonly number[]) => v.reduce((s, x) => s + x, 0) / v.length;
  const [ma, mb] = [mean(a), mean(b)];
  let [ab, aa, bb] = [0, 0, 0];
  a.forEach((x, i) => {
    const y = (b[i] ?? 0) - mb;
    ab += (x - ma) * y;
    aa += (x - ma) ** 2;
    bb += y * y;
  });
  return ab / Math.sqrt(aa * bb);
}

export function earthText(r: EarthReport): string {
  const line = (cells: readonly (string | number)[]) =>
    cells.map((c, i) => (i === 0 ? String(c).padEnd(20) : String(c).padStart(9))).join('');
  return [
    line(['región', 'modelo', 'medida', 'estac.', 'medida']),
    ...r.rows.map((x) =>
      line([
        x.key,
        Math.round(x.model),
        x.measured,
        x.modelSeason.toFixed(2),
        x.measuredSeason.toFixed(2),
      ]),
    ),
    '',
    line(['latitud', 'modelo', 'medida']),
    ...r.bands.map((b) => line([`${b.lat[0]}° a ${b.lat[1]}°`, Math.round(b.model), b.measured])),
    '',
    `correlación entre regiones ${r.correlation.toFixed(2)} · error típico ×${r.typicalFactor.toFixed(2)}`,
    'Lluvia en mm por año. Medida: GPCP, datos de NOAA PSL (https://psl.noaa.gov).',
  ].join('\n');
}
