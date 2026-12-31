// Mapas de `ws geo` para mirar un mundo sin abrir la app: relieve con sombra y ríos, biomas,
// lluvia, fertilidad, placas y provincias. Usan los tokens cartográficos del Design System.
import { Biomes } from '@ws/content';
import { BIOME_COLOR, MAP, RAMP } from '@ws/ui/tokens';
import { isLake, type TectonicFields, Water, type WorldStatic } from '@ws/worldgen';

type Rgb = readonly [number, number, number];

export const MAP_KINDS = ['relief', 'biome', 'rain', 'fertility', 'plates', 'provinces'] as const;
export type MapKind = (typeof MAP_KINDS)[number];

const hex = (c: string): Rgb => [
  parseInt(c.slice(1, 3), 16),
  parseInt(c.slice(3, 5), 16),
  parseInt(c.slice(5, 7), 16),
];
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

const LAND = MAP.land.map(([m, c]) => [m, hex(c)] as const);
const SHADOW = hex(MAP.reliefShadow);
const WATER = {
  shallow: hex(MAP.water.shallow),
  deep: hex(MAP.water.deep),
  lake: hex(MAP.water.lake),
  river: hex(MAP.water.river),
};
const BIOME = Biomes.rows.map((b) => {
  const c = (BIOME_COLOR as Readonly<Record<string, string>>)[b.key];
  if (c === undefined) throw new Error(`ws geo: el bioma ${b.key} no tiene color`);
  return hex(c);
});
const QUANTITY = RAMP.quantity.map(hex);
const PLATE = RAMP.diverging.map(hex);
const BORDER = hex(MAP.provinceBorder.color);
const SEA_BORDER = hex(MAP.graticule.color);
/** Intensidad de las líneas de provincias y de zonas marítimas (fraction). */
const BORDER_INK = 0.7;
const SEA_BORDER_INK = 0.35;
/** Lluvia que satura la rampa (mm_per_year). */
const RAIN_MAX_MM = 2800;
/** Profundidad que satura el agua (m). */
const DEEP_M = 5000;
/** Caudal desde el que se dibuja un río (m3_per_s). */
const RIVER_FLOW = 700;
/** Convergencia que satura el color de un borde (cm_per_year). */
const FAST_CM = 6;
/** Desnivel entre vecinos que da la sombra plena (m por celda del mundo mediano). */
const SHADE_M = 700;

function tint(h: number): Rgb {
  for (let k = 1; k < LAND.length; k++) {
    const [m1, c1] = LAND[k] ?? [0, SHADOW];
    const [m0, c0] = LAND[k - 1] ?? [0, SHADOW];
    if (h <= m1) return mix(c0, c1, Math.max(0, h - m0) / (m1 - m0));
  }
  return LAND[LAND.length - 1]?.[1] ?? SHADOW;
}

/** Imagen RGB del mundo, un píxel por celda. */
export function drawMap(w: WorldStatic, t: TectonicFields, kind: MapKind): Uint8Array {
  const { width, height, elevation, water, flow, biome, precipitation, fertility } = w.raster;
  const { province, seaZone } = w.raster;
  const out = new Uint8Array(width * height * 3);
  const shadeM = (SHADE_M * 2048) / width;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const h = elevation[i] ?? 0;
      let c: Rgb;
      if (water[i] === Water.ocean) {
        c = mix(WATER.shallow, WATER.deep, Math.min(1, -h / DEEP_M));
      } else if (isLake(water[i])) {
        c = WATER.lake;
      } else if (kind === 'rain' || kind === 'fertility') {
        const share =
          kind === 'rain' ? (precipitation[i] ?? 0) / RAIN_MAX_MM : (fertility[i] ?? 0) / 255;
        const q = Math.min(0.999, share) * (QUANTITY.length - 1);
        const k = Math.floor(q);
        c = mix(QUANTITY[k] ?? SHADOW, QUANTITY[k + 1] ?? SHADOW, q - k);
      } else {
        c = kind === 'biome' ? (BIOME[biome[i] ?? 0] ?? SHADOW) : tint(h);
      }
      if (kind === 'plates') {
        const conv = Math.max(-1, Math.min(1, (t.convergence[i] ?? 0) / FAST_CM));
        const near = Math.exp(-(t.boundaryKm[i] ?? 0) / 120);
        c = mix(c, PLATE[Math.round(((conv + 1) / 2) * (PLATE.length - 1))] ?? SHADOW, near);
      } else if (water[i] === Water.land) {
        // Luz del noroeste.
        const nw = elevation[Math.max(0, y - 1) * width + ((x + width - 1) % width)] ?? 0;
        const se = elevation[Math.min(height - 1, y + 1) * width + ((x + 1) % width)] ?? 0;
        const s = Math.max(-1, Math.min(1, (Math.max(0, nw) - Math.max(0, se)) / shadeM));
        c = s > 0 ? mix(c, SHADOW, s * 0.75) : mix(c, [255, 255, 255], -s * 0.45);
        if ((flow[i] ?? 0) >= RIVER_FLOW) c = WATER.river;
      }
      if (kind === 'provinces') {
        const area = water[i] === Water.land ? province : seaZone;
        const own = area[i] ?? 0;
        const right = area[y * width + ((x + 1) % width)] ?? 0;
        const below = y + 1 < height ? (area[i + width] ?? 0) : 0;
        if ((right !== 0 && right !== own) || (below !== 0 && below !== own))
          c = area === province ? mix(c, BORDER, BORDER_INK) : mix(c, SEA_BORDER, SEA_BORDER_INK);
      }
      out.set(c.map(Math.round), i * 3);
    }
  }
  return out;
}
