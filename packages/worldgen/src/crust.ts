// Corteza continental v2 (P3.1): los continentes viajan sobre las placas pero no tienen su forma.
// Cada uno es un grupo de lóbulos corrido hacia donde deriva su placa (margen activo adelante,
// pasivo atrás), con la costa recortada por ruido.
import type { MapTypes } from '@ws/content';
import { math, rng } from '@ws/core';
import { CRUST, PLANET } from './config';
import { distanceTo, thresholdFor } from './field';
import { createPerm, fbmField } from './noise';
import type { Plate } from './plates';
import { type Grid, wrapDx } from './raster';

type MapType = (typeof MapTypes.rows)[number];

export interface Crust {
  readonly continents: readonly Continent[];
  /** Mar en el centro de un anillo de continentes: ahí la corteza se hunde. */
  readonly inlandSea?: Lobe;
}

export interface Continent {
  /** Centro (km) y radio medio (km). */
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly lobes: readonly Lobe[];
}

/** Lóbulo elíptico: centro (km), dirección del eje largo y semiejes (km). */
interface Lobe {
  readonly x: number;
  readonly y: number;
  readonly cos: number;
  readonly sin: number;
  readonly long: number;
  readonly short: number;
}

const SUB_CONTINENT = 20;
const SUB_LOBE = 21;
const SUB_COAST = 22;
const SUB_WARP_X = 23;
const SUB_WARP_Y = 24;
const SUB_RING = 25;

export function createCrust(
  seed: number,
  type: MapType,
  plates: readonly Plate[],
  heightKm: number,
  landFraction: number,
): Crust {
  const stream = rng.createRng(seed).stream(rng.Streams.worldgenPlates);
  const widthKm = PLANET.circumferenceKm;
  const [yMin, yMax] = [CRUST.centerMinY * heightKm, CRUST.centerMaxY * heightKm];
  // Las primeras placas son las más separadas entre sí; las polares van al final.
  const inBand = (p: Plate) => p.y >= yMin && p.y <= yMax;
  let order = plates
    .map((p, k) => ({ p, k }))
    .sort((a, b) => {
      const band = Number(inBand(b.p)) - Number(inBand(a.p));
      return band || a.k - b.k;
    });
  const hub = order[0]?.p;
  if (type.layout !== 'spread' && hub) {
    const d = (p: Plate) => math.hypot(wrapDx(widthKm, hub.x, p.x), p.y - heightKm / 2);
    order = order.sort((a, b) => d(a.p) - d(b.p) || a.k - b.k);
  }
  const ring = stream.sub(SUB_RING).at(0, 0);
  const turn = ring.range(0, math.TAU);
  const plateRadius = Math.sqrt((widthKm * heightKm) / (plates.length * math.PI));

  // Tamaños: en progresión, para que haya continentes grandes y chicos; suman la tierra pedida.
  const count = Math.min(type.continents, plates.length);
  const sizes = Array.from({ length: count }, (_, k) => {
    const t = count === 1 ? 0 : k / (count - 1);
    return math.pow(type.sizeSpread, -t) * stream.sub(SUB_CONTINENT).at(k, 1).range(0.85, 1.15);
  });
  const total = sizes.reduce((s, r) => s + r * r, 0);
  const scale = Math.sqrt((landFraction * widthKm * heightKm) / (math.PI * total));

  const continents = sizes.map((size, k) => {
    const d = stream.sub(SUB_CONTINENT).at(k, 0);
    const p = order[k]?.p;
    if (!p) throw new Error('worldgen: más continentes que placas');
    const radius = size * scale;
    const speed = Math.max(1e-6, math.hypot(p.vx, p.vy));
    const lead = d.range(0, CRUST.leadShare) * plateRadius;
    let x = p.x + (p.vx / speed) * lead;
    let y = p.y + (p.vy / speed) * lead;
    if (type.layout === 'cluster' && hub) {
      x = hub.x + wrapDx(widthKm, hub.x, x) * CRUST.clusterPull;
      y = heightKm / 2 + (y - heightKm / 2) * CRUST.clusterPull;
    } else if (type.layout === 'ring' && hub) {
      const step = k + d.range(-CRUST.ringJitter, CRUST.ringJitter);
      const angle = turn + (math.TAU * step) / count;
      x = hub.x + CRUST.ringLongKm * math.cos(angle);
      y = heightKm / 2 + CRUST.ringShortKm * math.sin(angle);
    }
    y = math.clamp(y, yMin, yMax);
    const lobes = Array.from({ length: CRUST.lobes }, (_, l) => {
      const e = stream.sub(SUB_LOBE).at(k, l);
      const angle = e.range(0, math.TAU);
      const off = (l === 0 ? 0 : e.range(CRUST.lobeOffsetMin, CRUST.lobeOffsetMax)) * radius;
      const share = l === 0 ? 1 : e.range(CRUST.lobeSizeMin, CRUST.lobeSizeMax);
      const axis = e.range(0, math.PI);
      const stretch = Math.sqrt(e.range(1, CRUST.lobeStretch));
      const r = radius * CRUST.lobeReach * share;
      return {
        x: x + off * math.cos(angle),
        y: y + off * math.sin(angle),
        cos: math.cos(axis),
        sin: math.sin(axis),
        long: r * stretch,
        short: r / stretch,
      };
    });
    return { x, y, radius, lobes };
  });
  if (type.layout !== 'ring' || !hub) return { continents };
  const [long, short] = [CRUST.ringLongKm, CRUST.ringShortKm].map(
    (km) => km * ring.range(CRUST.ringSeaMin, CRUST.ringSeaMax),
  ) as [number, number];
  return { continents, inlandSea: { x: hub.x, y: heightKm / 2, cos: 1, sin: 0, long, short } };
}

/** Cuánto pesa un lóbulo en un punto (km): 1 en el centro, 0 desde su borde. */
function lobeAt(l: Lobe, widthKm: number, x: number, y: number): number {
  const dx = wrapDx(widthKm, l.x, x);
  const dy = y - l.y;
  const u = (dx * l.cos + dy * l.sin) / l.long;
  const v = (dy * l.cos - dx * l.sin) / l.short;
  const q = 1 - u * u - v * v;
  return q > 0 ? q * q : 0;
}

/** Distancia a la costa (km): > 0 dentro del continente, < 0 en el mar. */
export function coastDistance(
  seed: number,
  g: Grid,
  cellKm: number,
  type: MapType,
  { continents, inlandSea }: Crust,
  landFraction: number,
): Float32Array {
  const { width, height } = g;
  const widthKm = width * cellKm;
  const stream = rng.createRng(seed).stream(rng.Streams.worldgenNoise);
  const field = (sub: number, km: number, octaves: number, gain: number, coarse: number) =>
    fbmField(createPerm(stream.sub(sub).at(0, 0)), g, km / cellKm, octaves, gain, coarse);
  const warpX = field(SUB_WARP_X, CRUST.warpWavelengthKm, CRUST.warpOctaves, 0.5, 2);
  const warpY = field(SUB_WARP_Y, CRUST.warpWavelengthKm, CRUST.warpOctaves, 0.5, 2);
  const rough = field(SUB_COAST, CRUST.coastWavelengthKm, CRUST.coastOctaves, CRUST.coastGain, 1);
  const lobes = continents.flatMap((c) => c.lobes);
  const crust = new Float64Array(width * height);
  for (let y = 0; y < height; y++) {
    const lat = Math.abs(((y + 0.5) / height) * 2 - 1);
    const polar = CRUST.polarSink * math.smoothstep(CRUST.polarSinkFrom, 1, lat);
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const wx = (x + 0.5) * cellKm + CRUST.warpKm * (warpX[i] ?? 0);
      const wy = (y + 0.5) * cellKm + CRUST.warpKm * (warpY[i] ?? 0);
      let c = 0;
      for (const l of lobes) c += lobeAt(l, widthKm, wx, wy);
      const sunk = inlandSea ? CRUST.ringSeaDepth * lobeAt(inlandSea, widthKm, wx, wy) : 0;
      crust[i] = Math.min(CRUST.lobeCap, c) + type.coastNoise * (rough[i] ?? 0) - polar - sunk;
    }
  }
  const level = thresholdFor(crust, landFraction, CRUST.levelBins);
  const land = (i: number) => (crust[i] ?? 0) >= level;
  const inside = distanceTo(g, (i) => !land(i));
  const outside = distanceTo(g, land);
  for (let i = 0; i < inside.length; i++) {
    // Medido al borde entre celdas, no al centro de la vecina.
    inside[i] = land(i) ? ((inside[i] ?? 0) - 0.5) * cellKm : -((outside[i] ?? 0) - 0.5) * cellKm;
  }
  return inside;
}
