// Erosión v2 (P3.2): los ríos cavan según su cuenca y su pendiente (stream power implícito, Braun y
// Willett 2013), las montañas siguen subiendo mientras tanto, el material llena depresiones y
// levanta deltas, y las laderas muy empinadas se derrumban. Solo + − × ÷ y Math.sqrt.
import { EROSION } from './config';
import { D8_LENGTH, type Grid } from './raster';
import { Router } from './routing';

export interface ErosionStep {
  /** Iteraciones (count) y parte de la historia del mundo que cubren (fraction). */
  readonly iterations: number;
  readonly time: number;
}

export interface Eroded {
  /** Sedimento que llegó al mar por cada celda de costa (km3). */
  readonly delivered: Float64Array;
  /** Cuenca de cada celda, pesada por la lluvia (km2). */
  readonly area: Float64Array;
}

/**
 * Erosiona `h` (m) in situ. `uplift` (m) es lo que sube (o se hunde) cada celda en toda la historia;
 * `rain`, la lluvia relativa de cada fila; `carving`, cuánto cavan los ríos (ratio; 1 = lo normal);
 * `onStep`, aviso después de cada iteración (para mirar, no para tocar).
 */
export function erode(
  seed: number,
  g: Grid,
  cellKm: number,
  h: Float64Array,
  ocean: Uint8Array,
  uplift: Float64Array,
  rain: Float64Array,
  step: ErosionStep,
  carving = 1,
  onStep?: () => void,
): Eroded {
  const n = h.length;
  const router = new Router(g, seed);
  /** Cuenca pesada por la lluvia (km2 equivalentes). */
  const area = new Float64Array(n);
  const load = new Float64Array(n);
  const delivered = new Float64Array(n);
  /** Por celda de desborde: lo que le falta a su lago para llenarse y lo que le llega (m). */
  const room = new Float64Array(n);
  const trapped = new Float64Array(n);
  const dt = step.time / step.iterations;
  const cellKm2 = cellKm * cellKm;
  /** m de sedimento en una celda → km3. */
  const toKm3 = cellKm2 / 1000;
  const erodibility = EROSION.erodibility * carving * dt;

  for (let it = 0; it < step.iterations; it++) {
    const { order, receiver, level, spill, dir } = router;
    if (it % EROSION.rerouteEvery === 0) {
      router.route(h, ocean);
      for (let p = 0; p < router.count; p++) {
        const i = order[p] ?? 0;
        area[i] = cellKm2 * (rain[Math.floor(i / g.width)] ?? 1);
      }
      router.accumulate(area);
    }
    const count = router.count;
    for (let p = 0; p < count; p++) {
      const i = order[p] ?? 0;
      const r = receiver[i] ?? -1;
      // Bajo un lago nadie cava: la base es la superficie del agua, no el fondo.
      const below = r < 0 ? 0 : Math.max(h[r] ?? 0, level[r] ?? 0);
      const raised = (h[i] ?? 0) + (uplift[i] ?? 0) * dt;
      load[i] = 0;
      if (raised <= below) {
        h[i] = raised; // fondo de una depresión: no cava
        continue;
      }
      const dx = (D8_LENGTH[dir[i] ?? 0] ?? 1) * cellKm;
      const size = Math.sqrt(area[i] ?? 0);
      // Un río ya tendido no cava más: su pendiente de equilibrio baja con la cuenca.
      const graded = Math.min(raised, below + (EROSION.gradedSlope / size) * dx);
      const f = (erodibility * size) / dx;
      const next = graded + (raised - graded) / (1 + f);
      load[i] = raised - next;
      h[i] = next;
    }
    // El sedimento baja con el agua. Lo que entra a un lago levanta todo su fondo por igual, hasta
    // que lo colma y queda una llanura.
    for (let p = 0; p < count; p++) {
      const i = order[p] ?? 0;
      room[i] = 0;
      trapped[i] = 0;
      const s = spill[i] ?? -1;
      if (s >= 0) room[s] = (room[s] ?? 0) + Math.max(0, (level[i] ?? 0) - (h[i] ?? 0));
    }
    for (let p = count - 1; p >= 0; p--) {
      const i = order[p] ?? 0;
      let q = load[i] ?? 0;
      const lake = trapped[i] ?? 0;
      if (lake > 0) {
        const settled = Math.min(room[i] ?? 0, lake * EROSION.lakeTrap);
        q += lake - settled;
        // Desde acá, `trapped` es la parte del hueco que se llena.
        trapped[i] = settled / Math.max(1e-9, room[i] ?? 0);
      }
      const r = receiver[i] ?? -1;
      if (r < 0) delivered[i] = (delivered[i] ?? 0) + q * toKm3;
      else if (r === spill[i]) trapped[r] = (trapped[r] ?? 0) + q;
      else load[r] = (load[r] ?? 0) + q;
    }
    for (let p = 0; p < count; p++) {
      const i = order[p] ?? 0;
      const s = spill[i] ?? -1;
      if (s < 0) continue;
      const gap = (level[i] ?? 0) - (h[i] ?? 0);
      if (gap > 0) h[i] = (h[i] ?? 0) + gap * (trapped[s] ?? 0);
    }
    onStep?.();
  }
  return { delivered, area };
}

/** Derrumbe de laderas: lo que supera el talud (m por km) pasa a la celda de abajo. */
export function relaxSlopes(
  g: Grid,
  cellKm: number,
  h: Float64Array,
  ocean: Uint8Array,
  iterations: number,
): void {
  const { width, height } = g;
  const talus = EROSION.talusMPerKm * cellKm;
  const delta = new Float64Array(h.length);
  for (let it = 0; it < iterations; it++) {
    delta.fill(0);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        if (ocean[i]) continue;
        const hi = h[i] ?? 0;
        for (let k = 0; k < 2; k++) {
          const j =
            k === 0 ? (x + 1 < width ? i + 1 : i + 1 - width) : y + 1 < height ? i + width : -1;
          if (j < 0 || ocean[j]) continue;
          const d = hi - (h[j] ?? 0);
          const excess = Math.abs(d) - talus;
          if (excess <= 0) continue;
          const m = (d > 0 ? excess : -excess) * EROSION.talusRate;
          delta[i] = (delta[i] ?? 0) - m;
          delta[j] = (delta[j] ?? 0) + m;
        }
      }
    }
    for (let i = 0; i < h.length; i++) h[i] = (h[i] ?? 0) + (delta[i] ?? 0);
  }
}
