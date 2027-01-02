// Placas tectónicas v2 (P3.1): centros repartidos, bordes curvos, deriva y giro en cm/año. De cada
// tramo de borde sale la velocidad con que las placas chocan, se separan o se rozan.
import { math, rng } from '@ws/core';
import { PLANET, TECTONICS } from './config';
import { createPerm, fbmField } from './noise';
import { D8_DX, D8_DY, type Grid, wrapDx } from './raster';

export interface Plate {
  /** Centro (km desde la columna 0 y desde el polo norte). */
  readonly x: number;
  readonly y: number;
  /** Peso en el Voronoi multiplicativo (ratio): placas de tamaños variados. */
  readonly weight: number;
  /** Deriva del centro (cm_per_year; x al este, y al sur). */
  readonly vx: number;
  readonly vy: number;
  /** Giro alrededor del centro (cm_per_year por km): la convergencia cambia a lo largo del borde. */
  readonly spin: number;
}

/** Tramo de borde entre dos placas. */
export interface BoundarySite {
  /** Posición (km). */
  readonly x: number;
  readonly y: number;
  /** Placa de cada lado; la normal apunta de `a` hacia `b` (unitaria). */
  readonly a: number;
  readonly b: number;
  readonly nx: number;
  readonly ny: number;
  /** Largo de borde que representa (km). */
  readonly km: number;
  /** Acercamiento (cm_per_year; < 0 se separan) y roce lateral (cm_per_year, ≥ 0). */
  readonly convergence: number;
  readonly shear: number;
}

/** Sub-streams de `worldgenPlates` (no reasignar; 1–6 fueron del worldgen v1). */
export const SUB_PLATE = 10;
const SUB_WARP_X = 11;
const SUB_WARP_Y = 12;

export function createPlates(seed: number, count: number, heightKm: number): Plate[] {
  const stream = rng.createRng(seed).stream(rng.Streams.worldgenPlates).sub(SUB_PLATE);
  const widthKm = PLANET.circumferenceKm;
  const radiusKm = Math.sqrt((widthKm * heightKm) / (count * math.PI));
  const plates: Plate[] = [];
  for (let k = 0; k < count; k++) {
    const d = stream.at(k, 0);
    // De varios candidatos queda el más lejos de las placas ya puestas: reparto parejo.
    let x = 0;
    let y = 0;
    let best = -1;
    for (let c = 0; c < TECTONICS.plateCandidates; c++) {
      const cx = d.range(0, widthKm);
      const cy = d.range(0, heightKm);
      let near = Infinity;
      for (const p of plates) near = Math.min(near, math.hypot(wrapDx(widthKm, p.x, cx), cy - p.y));
      if (near > best) {
        best = near;
        x = cx;
        y = cy;
      }
    }
    const angle = d.range(0, math.TAU);
    const speed = d.range(TECTONICS.speedMin, TECTONICS.speedMax);
    plates.push({
      x,
      y,
      weight: d.range(TECTONICS.weightMin, TECTONICS.weightMax),
      vx: speed * math.cos(angle),
      vy: speed * math.sin(angle),
      spin: (d.range(-1, 1) * TECTONICS.spinShare * speed) / radiusKm,
    });
  }
  return plates;
}

/** Placa de cada celda: Voronoi multiplicativo con los bordes torcidos por ruido. */
export function assignPlates(
  seed: number,
  g: Grid,
  cellKm: number,
  plates: readonly Plate[],
): Uint8Array {
  const { width, height } = g;
  const stream = rng.createRng(seed).stream(rng.Streams.worldgenPlates);
  const warp = (sub: number) =>
    fbmField(
      createPerm(stream.sub(sub).at(0, 0)),
      g,
      TECTONICS.warpWavelengthKm / cellKm,
      TECTONICS.warpOctaves,
      0.5,
      2,
    );
  const warpX = warp(SUB_WARP_X);
  const warpY = warp(SUB_WARP_Y);
  const amp = TECTONICS.warpKm;
  const widthKm = width * cellKm;
  const out = new Uint8Array(width * height);
  const inverse = Float64Array.from(plates, (p) => 1 / (p.weight * p.weight));
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const wx = (x + 0.5) * cellKm + amp * (warpX[y * width + x] ?? 0);
      const wy = (y + 0.5) * cellKm + amp * (warpY[y * width + x] ?? 0);
      let best = Infinity;
      let at = 0;
      for (let k = 0; k < plates.length; k++) {
        const p = plates[k];
        if (!p) continue;
        const dx = wrapDx(widthKm, p.x, wx);
        const dy = wy - p.y;
        const d = (dx * dx + dy * dy) * (inverse[k] ?? 1);
        if (d < best) {
          best = d;
          at = k;
        }
      }
      out[y * width + x] = at;
    }
  }
  return out;
}

/** Velocidad de una placa en un punto (cm_per_year). */
function velocityAt(p: Plate, widthKm: number, x: number, y: number): [number, number] {
  const dx = wrapDx(widthKm, p.x, x);
  const dy = y - p.y;
  return [p.vx - p.spin * dy, p.vy + p.spin * dx];
}

/** Tramos de borde: un sitio por cada par de celdas vecinas de placas distintas. */
export function boundarySites(
  g: Grid,
  cellKm: number,
  plates: readonly Plate[],
  plate: Uint8Array,
): BoundarySite[] {
  const { width, height } = g;
  const widthKm = width * cellKm;
  const radius = Math.max(2, Math.round(TECTONICS.normalRadiusKm / cellKm));
  const sites: BoundarySite[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const a = plate[i] ?? 0;
      for (let k = 0; k < 4; k += 2) {
        const yy = y + (D8_DY[k] ?? 0);
        if (yy >= height) continue;
        const b = plate[yy * width + ((x + (D8_DX[k] ?? 0)) % width)] ?? 0;
        if (a === b) continue;
        // Normal: del promedio de las celdas de `a` al de las de `b` alrededor.
        let nx = 0;
        let ny = 0;
        for (let oy = -radius; oy <= radius; oy++) {
          const ry = y + oy;
          if (ry < 0 || ry >= height) continue;
          for (let ox = -radius; ox <= radius; ox++) {
            const p = plate[ry * width + ((x + ox + width) % width)] ?? 0;
            if (p === a) {
              nx -= ox;
              ny -= oy;
            } else if (p === b) {
              nx += ox;
              ny += oy;
            }
          }
        }
        const len = Math.sqrt(nx * nx + ny * ny);
        if (len === 0) continue;
        nx /= len;
        ny /= len;
        const px = (x + 0.5 + (D8_DX[k] ?? 0) / 2) * cellKm;
        const py = (y + 0.5 + (D8_DY[k] ?? 0) / 2) * cellKm;
        const pa = plates[a];
        const pb = plates[b];
        if (!pa || !pb) continue;
        const [ax, ay] = velocityAt(pa, widthKm, px, py);
        const [bx, by] = velocityAt(pb, widthKm, px, py);
        const rx = ax - bx;
        const ry = ay - by;
        sites.push({
          x: px,
          y: py,
          a,
          b,
          nx,
          ny,
          // Un borde inclinado cruza más pares de celdas por km que uno recto.
          km: cellKm / (Math.abs(nx) + Math.abs(ny)),
          convergence: rx * nx + ry * ny,
          shear: Math.abs(rx * ny - ry * nx),
        });
      }
    }
  }
  return sites;
}
