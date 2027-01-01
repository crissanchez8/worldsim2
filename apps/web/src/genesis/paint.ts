// Pintor de la génesis (P3.12, D81): un mapa plano con los colores del Design System. Puro: recibe
// campos y devuelve píxeles. Corre en su propio Worker, así que ni la página ni el motor esperan.
import { MAP, RAMP } from '@ws/ui/tokens';
import { biomeColors, hexToRgb, type Rgb } from '../map/colors';
import { FERTILITY_FULL, RAIN_FULL_MM } from '../map/scales';
import type { Field, GenesisAct, GenesisFrame } from './frames';

const WHITE: Rgb = [255, 255, 255];
const LAND = MAP.land.map(([m, color]) => [m, hexToRgb(color)] as const);
const SHADOW = hexToRgb(MAP.reliefShadow);
const WATER = {
  shallow: hexToRgb(MAP.water.shallow),
  deep: hexToRgb(MAP.water.deep),
  lake: hexToRgb(MAP.water.lake),
};
const COAST = hexToRgb(MAP.coast.color);
const GRATICULE = hexToRgb(MAP.graticule.color);
const BORDER = hexToRgb(MAP.provinceBorder.color);
const RAIN = RAMP.quantity.map(hexToRgb);
const FERTILITY = RAMP.value.map(hexToRgb);
const DIVERGING = RAMP.diverging.map(hexToRgb);
const BIOME = biomeColors();

/** Profundidad del azul más oscuro (m). */
const DEEP_M = 4200;
/** Fuerza de la sombra: pendiente por píxel → inclinación. */
const SHADE = 2.6 / 900;
/** Media anchura de un borde de placa y de su desvanecido (km), y convergencia del color pleno (cm/año). */
const PLATE_LINE_KM = [18, 42] as const;
const PLATE_FULL_CM = 5;
/** Grosor de la frontera de provincia: hasta dónde es plena y dónde termina (px). */
const PROVINCE_LINE = [0.2, 0.9] as const;
/** Ancho lógico del planeta (celdas del mundo mediano): a esto se refieren la sombra y la grilla. */
const WORLD_WIDTH = 2048;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
const ramp = (colors: readonly Rgb[], t: number): Rgb => {
  const x = clamp01(t) * (colors.length - 1);
  const i = Math.min(colors.length - 2, Math.floor(x));
  return mix(colors[i] ?? WHITE, colors[i + 1] ?? WHITE, x - i);
};
/** Tinte de altura (m). */
function tint(h: number): Rgb {
  for (let k = 1; k < LAND.length; k++) {
    const [low, from] = LAND[k - 1] ?? [0, WHITE];
    const [high, to] = LAND[k] ?? [1, WHITE];
    if (h <= high) return mix(from, to, clamp01((h - low) / (high - low)));
  }
  return LAND.at(-1)?.[1] ?? WHITE;
}

/** Pesos de la B-spline cúbica para los 4 vecinos de una posición con parte fraccionaria `f`. */
function weights(f: number): readonly [number, number, number, number] {
  const g = 1 - f;
  return [
    (g * g * g) / 6,
    (3 * f * f * f - 6 * f * f + 4) / 6,
    (3 * g * g * g - 6 * g * g + 4) / 6,
    (f * f * f) / 6,
  ];
}

interface Axis {
  /** Por píxel: 4 celdas y sus 4 pesos. */
  readonly cell: Int32Array;
  readonly weight: Float32Array;
}

function axis(pixels: number, cells: number, wrap: boolean): Axis {
  const cell = new Int32Array(pixels * 4);
  const weight = new Float32Array(pixels * 4);
  for (let p = 0; p < pixels; p++) {
    const u = ((p + 0.5) * cells) / pixels - 0.5;
    const i = Math.floor(u);
    const w = weights(u - i);
    for (let k = 0; k < 4; k++) {
      const c = i + k - 1;
      cell[p * 4 + k] = wrap ? (c + cells) % cells : Math.min(cells - 1, Math.max(0, c));
      weight[p * 4 + k] = w[k] ?? 0;
    }
  }
  return { cell, weight };
}

/** Lleva un campo al tamaño de salida, suave aunque la grilla sea más gruesa. */
export function resize(field: Field, width: number, height: number): Float32Array {
  const { data, width: cells } = field;
  const xs = axis(width, cells, true);
  const ys = axis(height, cells / 2, false);
  const out = new Float32Array(width * height);
  const row = new Float32Array(cells);
  for (let y = 0; y < height; y++) {
    row.fill(0);
    for (let k = 0; k < 4; k++) {
      const from = (ys.cell[y * 4 + k] ?? 0) * cells;
      const w = ys.weight[y * 4 + k] ?? 0;
      for (let x = 0; x < cells; x++) row[x] = (row[x] ?? 0) + w * (data[from + x] ?? 0);
    }
    for (let x = 0; x < width; x++) {
      let sum = 0;
      for (let k = x * 4; k < x * 4 + 4; k++)
        sum += (xs.weight[k] ?? 0) * (row[xs.cell[k] ?? 0] ?? 0);
      out[y * width + x] = sum;
    }
  }
  return out;
}

/** El id que más pesa alrededor de cada píxel de tierra (0 no cuenta): fronteras redondeadas. */
function dominant(
  field: Field<Uint16Array>,
  shore: Float32Array,
  width: number,
  height: number,
): Uint16Array {
  const { data, width: cells } = field;
  const xs = axis(width, cells, true);
  const ys = axis(height, cells / 2, false);
  const out = new Uint16Array(width * height);
  const ids = new Uint16Array(16);
  const sums = new Float32Array(16);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if ((shore[y * width + x] ?? 0) <= 0) continue;
      let found = 0;
      let [best, most] = [0, 0];
      for (let j = y * 4; j < y * 4 + 4; j++) {
        const from = (ys.cell[j] ?? 0) * cells;
        const wy = ys.weight[j] ?? 0;
        for (let k = x * 4; k < x * 4 + 4; k++) {
          const id = data[from + (xs.cell[k] ?? 0)] ?? 0;
          if (id === 0) continue;
          let n = 0;
          while (n < found && ids[n] !== id) n++;
          if (n === found) {
            ids[found] = id;
            sums[found++] = 0;
          }
          const sum = (sums[n] ?? 0) + wy * (xs.weight[k] ?? 0);
          sums[n] = sum;
          if (sum > most) {
            most = sum;
            best = id;
          }
        }
      }
      out[y * width + x] = best;
    }
  }
  return out;
}

/** Color de bioma por píxel, con transiciones suaves; el mar no tiñe la costa. */
function biomeColor(
  { width: cells, data }: Field<Uint8Array>,
  width: number,
  height: number,
): readonly [Float32Array, Float32Array, Float32Array] {
  const channel = (value: (b: number) => number) => {
    const table = Float32Array.from({ length: 256 }, (_, b) => value(b));
    return resize({ width: cells, data: lookUp(table, data) }, width, height);
  };
  const weight = channel((b) => (BIOME[b] ? 1 : 0));
  const color = ([0, 1, 2] as const).map((c) => {
    const sum = channel((b) => BIOME[b]?.[c] ?? 0);
    for (let i = 0; i < sum.length; i++) sum[i] = (sum[i] ?? 0) / Math.max(1e-6, weight[i] ?? 0);
    return sum;
  });
  return color as unknown as readonly [Float32Array, Float32Array, Float32Array];
}

function lookUp(table: Float32Array, ids: Uint8Array): Float32Array {
  const out = new Float32Array(ids.length);
  for (let i = 0; i < ids.length; i++) out[i] = table[ids[i] ?? 0] ?? 0;
  return out;
}

/** Distancia (px) a la frontera entre provincias más cercana, hasta `reach`; más lejos, infinito. */
function borderDistance(
  ids: Uint16Array,
  width: number,
  height: number,
  reach: number,
): Float32Array {
  const out = new Float32Array(ids.length).fill(Infinity);
  const r = Math.ceil(reach);
  const mark = (x: number, y: number) => {
    for (let dy = -r; dy <= r; dy++) {
      if (y + dy < 0 || y + dy >= height) continue;
      for (let dx = -r; dx <= r; dx++) {
        if (x + dx < 0 || x + dx >= width) continue;
        const i = (y + dy) * width + x + dx;
        out[i] = Math.min(out[i] ?? 0, Math.sqrt(dx * dx + dy * dy));
      }
    }
  };
  for (let y = 0; y < height - 1; y++) {
    for (let x = 0; x < width - 1; x++) {
      const i = y * width + x;
      const own = ids[i];
      if (!own) continue;
      const right = ids[i + 1];
      const below = ids[i + width];
      if ((right && right !== own) || (below && below !== own)) mark(x, y);
    }
  }
  return out;
}

/** Lo que ya se sabe del planeta: cada cuadro suma lo suyo. */
export type PlanetSoFar = Partial<
  Omit<Extract<GenesisFrame, { act: 'plates' }>, 'act' | 'still'> &
    Omit<Extract<GenesisFrame, { act: 'climate' }>, 'act' | 'still'> &
    Omit<Extract<GenesisFrame, { act: 'rivers' }>, 'act' | 'still'> &
    Omit<Extract<GenesisFrame, { act: 'biomes' }>, 'act' | 'still'> &
    Omit<Extract<GenesisFrame, { act: 'soils' }>, 'act' | 'still'> &
    Omit<Extract<GenesisFrame, { act: 'provinces' }>, 'act' | 'still'>
>;

export interface Picture {
  readonly width: number;
  readonly height: number;
  /** RGBA. */
  readonly data: Uint8ClampedArray<ArrayBuffer>;
}

/** Actos en los que la sombra va más suave, para no tapar el dato. */
const SOFT_SHADE: ReadonlySet<GenesisAct | 'ocean'> = new Set(['climate', 'soils'] as const);
/** Halo claro del mar junto a la costa: opacidad y ancho (px). */
const SHELF = { opacity: 0.22, px: 9 } as const;

/** Tabla de `n` colores entre dos valores, para no calcularlos en cada píxel. */
function table(n: number, color: (t: number) => Rgb): readonly Rgb[] {
  return Array.from({ length: n + 1 }, (_, i) => color(i / n));
}
const STEPS = 512;
const HIGHEST = LAND.at(-1)?.[0] ?? 1;
const WATER_BY_DEPTH = table(STEPS, (t) => mix(WATER.shallow, WATER.deep, smooth(0, 1, t)));
const LAND_BY_HEIGHT = table(STEPS, (t) => tint(t * HIGHEST));
const RAIN_COLOR = table(STEPS, (t) => ramp(RAIN, t));
const FERTILITY_COLOR = table(STEPS, (t) => ramp(FERTILITY, t));
const PLATE_COLOR = table(STEPS, (t) => {
  // De separarse (0) a chocar (1): los extremos de la divergente, sin el neutro del medio.
  const v = 2 * t - 1;
  const from = DIVERGING[v > 0 ? 5 : 3] ?? WHITE;
  return mix(from, DIVERGING[v > 0 ? 7 : 1] ?? WHITE, Math.abs(v));
});
const shade = (colors: readonly Rgb[], t: number): Rgb =>
  colors[Math.round(clamp01(t) * STEPS)] ?? WHITE;

/** Pinta el planeta como se ve en `act`. `dpr`: píxeles por px de la página, para las líneas. */
export function paintPlanet(
  planet: PlanetSoFar,
  act: GenesisAct | 'ocean',
  width: number,
  dpr: number,
): Picture {
  const height = width / 2;
  const at = (field: Field | undefined) => field && resize(field, width, height);
  const shore = at(planet.shore);
  const elevation = at(planet.elevation);
  const lake = act === 'climate' ? undefined : at(planet.lake);
  const scalar =
    act === 'climate' && planet.rain
      ? { value: at(planet.rain), full: RAIN_FULL_MM, colors: RAIN_COLOR }
      : act === 'soils' && planet.fertility
        ? { value: at(planet.fertility), full: FERTILITY_FULL, colors: FERTILITY_COLOR }
        : undefined;
  const plates =
    act === 'plates' ? { km: at(planet.boundaryKm), speed: at(planet.convergence) } : undefined;
  const biome =
    (act === 'biomes' || act === 'provinces') && planet.biome
      ? biomeColor(planet.biome, width, height)
      : undefined;
  const border =
    act === 'provinces' && planet.province && shore
      ? borderDistance(
          dominant(planet.province, shore, width, height),
          width,
          height,
          PROVINCE_LINE[1] * dpr,
        )
      : undefined;

  const data = new Uint8ClampedArray(width * height * 4);
  let [r, g, b] = [0, 0, 0];
  const blend = (c: Rgb, t: number) => {
    r += (c[0] - r) * t;
    g += (c[1] - g) * t;
    b += (c[2] - b) * t;
  };
  const grid = (MAP.graticule.degrees * width) / 360; // px entre líneas
  const slopeScale = (SHADE * width) / WORLD_WIDTH / 2;
  const shadeStrength = SOFT_SHADE.has(act) ? 0.45 : 1;
  for (let y = 0; y < height; y++) {
    const up = y > 0 ? -width : 0;
    const down = y < height - 1 ? width : 0;
    const toParallel = Math.abs(y / grid - Math.round(y / grid)) * grid;
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const left = x > 0 ? i - 1 : i;
      const right = x < width - 1 ? i + 1 : i;
      const s = shore?.[i] ?? -1;
      const e = elevation?.[i] ?? -DEEP_M;
      let edge = Infinity; // px hasta la orilla
      if (shore && s > -0.999 && s < 0.999) {
        const sx = (shore[right] ?? 0) - (shore[left] ?? 0);
        const sy = (shore[i + down] ?? 0) - (shore[i + up] ?? 0);
        edge = (2 * Math.abs(s)) / Math.max(1e-6, Math.sqrt(sx * sx + sy * sy));
      }
      if (s <= 0) {
        blend(shade(WATER_BY_DEPTH, -e / DEEP_M), 1);
        const reach = SHELF.px * dpr;
        if (edge < reach) blend(WHITE, SHELF.opacity * (1 - smooth(0, reach, edge)));
        const toMeridian = Math.abs(x / grid - Math.round(x / grid)) * grid;
        if (Math.min(toParallel, toMeridian) < 0.5 * dpr) blend(GRATICULE, 0.2);
      } else if (lake && (lake[i] ?? 0) > 0.5) {
        blend(WATER.lake, 1);
      } else {
        if (act === 'plates') blend(LAND_BY_HEIGHT[0] ?? WHITE, 1);
        else if (scalar) blend(shade(scalar.colors, (scalar.value?.[i] ?? 0) / scalar.full), 1);
        else if (biome) {
          // Menos saturado y con parte del tinte de altura: se leen el relieve y el bioma.
          r = biome[0][i] ?? 0;
          g = biome[1][i] ?? 0;
          b = biome[2][i] ?? 0;
          const grey = 0.3 * r + 0.59 * g + 0.11 * b;
          r += (grey - r) * 0.28;
          g += (grey - g) * 0.28;
          b += (grey - b) * 0.28;
          blend(shade(LAND_BY_HEIGHT, e / HIGHEST), 0.4);
        } else blend(shade(LAND_BY_HEIGHT, e / HIGHEST), 1);
        if (act !== 'plates' && elevation) {
          // Luz del noroeste.
          const gx = ((elevation[right] ?? 0) - (elevation[left] ?? 0)) * slopeScale;
          const gy = ((elevation[i + down] ?? 0) - (elevation[i + up] ?? 0)) * slopeScale;
          const dark = 1 - (1 + 0.9 * (gx + gy)) / Math.sqrt(1 + gx * gx + gy * gy);
          if (dark > 0) blend(SHADOW, Math.min(1, dark * 1.5) * 0.8 * shadeStrength);
          else blend(WHITE, Math.min(1, Math.min(0.5, -dark) * 1.2) * 0.6 * shadeStrength);
        }
        if (border)
          blend(
            BORDER,
            0.62 * (1 - smooth(PROVINCE_LINE[0] * dpr, PROVINCE_LINE[1] * dpr, border[i] ?? 0)),
          );
      }
      if (edge < 1.2 * dpr)
        blend(COAST, MAP.coast.opacity * (1 - smooth(0.35 * dpr, 1.1 * dpr, edge)));
      if (plates) {
        const near = 1 - smooth(PLATE_LINE_KM[0], PLATE_LINE_KM[1], plates.km?.[i] ?? Infinity);
        const speed = (plates.speed?.[i] ?? 0) / PLATE_FULL_CM;
        if (near > 0) blend(shade(PLATE_COLOR, (1 + speed) / 2), near);
      }
      data[i * 4] = r;
      data[i * 4 + 1] = g;
      data[i * 4 + 2] = b;
      data[i * 4 + 3] = 255;
    }
  }
  return { width, height, data };
}
