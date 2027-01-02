// Transporte por el viento en régimen estacionario: cada celda equilibra lo que le llega de
// barlovento y por mezcla con lo que gana y pierde. Se resuelve con barridos en las cuatro
// diagonales (Gauss-Seidel): converge en pocas pasadas porque alguno va siempre a favor del viento.
import type { Grid } from './raster';

export interface Wind {
  /** Velocidad (km por día): x al este, y al sur. */
  readonly u: Float64Array;
  readonly v: Float64Array;
}

/**
 * Resuelve `viento·∇f − ∇·(eddy ∇f) = source − sink·f` sobre `f` (que trae la semilla).
 * `eddy` va por fila (km2 por día); `source` y `sink`, por celda y por día.
 */
export function transport(
  g: Grid,
  cellKm: number,
  wind: Wind,
  eddy: Float64Array,
  source: Float64Array,
  sink: Float64Array,
  f: Float64Array,
  rounds: number,
): void {
  const { width, height } = g;
  const { u, v } = wind;
  for (let r = 0; r < rounds; r++) {
    const down = r % 2 === 0;
    const east = r % 4 === 0 || r % 4 === 3;
    for (let sy = 0; sy < height; sy++) {
      const y = down ? sy : height - 1 - sy;
      const row = y * width;
      const north = y > 0 ? -width : 0;
      const south = y < height - 1 ? width : 0;
      const mix = (eddy[y] ?? 0) / (cellKm * cellKm);
      // Una vuelta y pico: el mundo es un cilindro y la fila no tiene principio.
      for (let sx = 0; sx < width + 8; sx++) {
        const x = (east ? sx : 2 * width - 1 - sx) % width;
        const i = row + x;
        const w = row + (x === 0 ? width - 1 : x - 1);
        const e = row + (x === width - 1 ? 0 : x + 1);
        const ui = (u[i] ?? 0) / cellKm;
        const vi = (v[i] ?? 0) / cellKm;
        const ax = Math.abs(ui);
        const ay = Math.abs(vi);
        const [fw, fe] = [f[w] ?? 0, f[e] ?? 0];
        const [fn, fs] = [f[i + north] ?? 0, f[i + south] ?? 0];
        const gain = ax * (ui > 0 ? fw : fe) + ay * (vi > 0 ? fn : fs) + mix * (fw + fe + fn + fs);
        f[i] = (gain + (source[i] ?? 0)) / (ax + ay + 4 * mix + (sink[i] ?? 0) + 1e-9);
      }
    }
  }
}
