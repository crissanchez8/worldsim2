// Red de drenaje (P3.2/P3.5): inundación por prioridad desde la costa (Barnes 2014). Da, para cada
// celda de tierra, hacia dónde escurre y un orden en que toda celda viene después de su desagüe.
//
// Dentro de una depresión se inunda primero lo más hondo: el agua cruza por el fondo del valle
// sumergido hasta la salida, en vez de cortar en línea recta por una planicie rellenada.
import { rng } from '@ws/core';
import { EROSION } from './config';
import { MinHeap } from './heap';
import { D8_DX, D8_DY, D8_LENGTH, type Grid, NO_DIR } from './raster';

/** Entradas de la tabla de desvíos (count, potencia de 2) y corrimiento que deja su índice. */
const WANDER_SIZE = 4096;
const WANDER_SHIFT = 20;
/** Constante de dispersión de Knuth: reparte celdas vecinas por toda la tabla. */
const SCATTER = 0x9e3779b1;

/**
 * Desvíos al elegir la mayor pendiente (ratio). En una ladera pareja, D8 manda todos los ríos por la
 * misma dirección y salen rectos; con un desvío fijo por celda serpentean (Fairfield y Leymarie 1991).
 */
function createWander(seed: number): Float64Array {
  const d = rng.createRng(seed).stream(rng.Streams.worldgenErosion).sub(0).at(0, 0);
  return Float64Array.from({ length: WANDER_SIZE + 8 }, () =>
    d.range(1 - EROSION.wander, 1 + EROSION.wander),
  );
}

export class Router {
  /** Desagüe D8 (0–7) de cada celda de tierra; NO_DIR en el océano o sin salida. */
  readonly dir: Uint8Array;
  /** Celda aguas abajo; −1 si desagua en el océano o no tiene salida. */
  readonly receiver: Int32Array;
  /** Celdas de tierra, cada una después de su `receiver`; las primeras `count` son válidas. */
  readonly order: Int32Array;
  count = 0;
  /** Nivel del agua (m) al que desborda cada celda: mayor que el terreno en las depresiones. */
  readonly level: Float64Array;
  /** Celda por la que desborda la depresión que contiene a esta; −1 fuera de una depresión. */
  readonly spill: Int32Array;

  private readonly seen: Uint8Array;
  private readonly heap: MinHeap;
  private readonly pit = new MinHeap();
  private readonly offsets: Int32Array;

  readonly width: number;
  private readonly cells: number;
  private readonly wander: Float64Array;

  constructor(g: Grid, seed: number) {
    this.wander = createWander(seed);
    this.width = g.width;
    const n = g.width * g.height;
    this.cells = n;
    this.dir = new Uint8Array(n);
    this.receiver = new Int32Array(n);
    this.order = new Int32Array(n);
    this.level = new Float64Array(n);
    this.spill = new Int32Array(n);
    this.seen = new Uint8Array(n);
    this.heap = new MinHeap(n >> 4);
    this.offsets = Int32Array.from(D8_DX, (dx, k) => (D8_DY[k] ?? 0) * g.width + dx);
  }

  /** Vecina D8 `k` de la celda `i` (columna `x`), o −1 si sale por un polo. */
  neighbor(i: number, x: number, k: number): number {
    const width = this.width;
    let j = i + (this.offsets[k] ?? 0);
    const dx = D8_DX[k] ?? 0;
    if (dx > 0 && x === width - 1) j -= width;
    else if (dx < 0 && x === 0) j += width;
    return j < 0 || j >= this.cells ? -1 : j;
  }

  /** Recalcula la red para el terreno `h` (m). `ocean[i]` = 1 en el mar (altura de base 0). */
  route(h: Float64Array, ocean: Uint8Array): void {
    const width = this.width;
    const { dir, receiver, order, level, spill, seen, heap, pit } = this;
    const n = h.length;
    dir.fill(NO_DIR);
    receiver.fill(-1);
    spill.fill(-1);
    seen.fill(0);
    let popped = 0;
    // Costa: desagua en el mar (los vecinos ortogonales primero).
    for (let i = 0; i < n; i++) {
      if (ocean[i]) continue;
      const x = i % width;
      for (let t = 0; t < 8; t++) {
        const k = t < 4 ? t * 2 : t * 2 - 7;
        const j = this.neighbor(i, x, k);
        if (j < 0 || !ocean[j]) continue;
        dir[i] = k;
        seen[i] = 1;
        level[i] = h[i] ?? 0;
        heap.push(i, h[i] ?? 0);
        break;
      }
    }
    const spread = () => {
      while (pit.size > 0 || heap.size > 0) {
        const c = pit.size > 0 ? pit.pop() : heap.pop();
        order[popped++] = c;
        const lc = level[c] ?? 0;
        const x = c % width;
        for (let k = 0; k < 8; k++) {
          const j = this.neighbor(c, x, k);
          if (j < 0 || seen[j] || ocean[j]) continue;
          seen[j] = 1;
          dir[j] = (k + 4) & 7;
          receiver[j] = c;
          const hj = h[j] ?? 0;
          if (hj <= lc) {
            level[j] = lc;
            if (hj < lc) spill[j] = (spill[c] ?? -1) >= 0 ? (spill[c] ?? -1) : c;
            // En una llanura pareja el orden al azar hace serpentear al río.
            const w = Math.imul(j, SCATTER) >>> WANDER_SHIFT;
            pit.push(j, hj + EROSION.flatWanderM * (this.wander[w] ?? 0));
          } else {
            level[j] = hj;
            heap.push(j, hj);
          }
        }
      }
    };
    spread();
    // Tierra que no toca el mar (un mundo sin océano): drena a su punto más bajo.
    for (;;) {
      let lowest = -1;
      for (let i = 0; i < n; i++) {
        if (!ocean[i] && !seen[i] && (lowest < 0 || (h[i] ?? 0) < (h[lowest] ?? 0))) lowest = i;
      }
      if (lowest < 0) break;
      seen[lowest] = 1;
      level[lowest] = h[lowest] ?? 0;
      heap.push(lowest, h[lowest] ?? 0);
      spread();
    }
    this.count = popped;

    // Fuera de las depresiones, por la mayor pendiente (hacia un nivel más bajo: no hay ciclos).
    for (let p = 0; p < popped; p++) {
      const i = order[p] ?? 0;
      const hi = h[i] ?? 0;
      const li = level[i] ?? 0;
      if (li > hi || (receiver[i] ?? -1) < 0) continue;
      const x = i % width;
      const w = Math.imul(i, SCATTER) >>> WANDER_SHIFT;
      let best = 0;
      for (let k = 0; k < 8; k++) {
        const j = this.neighbor(i, x, k);
        if (j < 0 || ocean[j]) continue;
        const lj = level[j] ?? 0;
        if (lj >= li) continue;
        const slope = ((hi - lj) / (D8_LENGTH[k] ?? 1)) * (this.wander[w + k] ?? 1);
        if (slope > best) {
          best = slope;
          dir[i] = k;
          receiver[i] = j;
        }
      }
    }
  }

  /** Suma aguas abajo: `out[i]` queda con lo propio más todo lo que llega de aguas arriba. */
  accumulate(out: Float64Array): void {
    const { order, receiver } = this;
    for (let p = this.count - 1; p >= 0; p--) {
      const i = order[p] ?? 0;
      const r = receiver[i] ?? -1;
      if (r >= 0) out[r] = (out[r] ?? 0) + (out[i] ?? 0);
    }
  }
}
