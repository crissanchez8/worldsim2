// Vientos en dos dimensiones (P3.3): bandas de presión que se corren con las estaciones, más las
// bajas y altas térmicas de los continentes (monzones). El viento equilibra presión, rotación y roce.
import { math } from '@ws/core';
import { CLIMATE } from './config';
import { type Grid, latitudeOf } from './raster';
import type { Wind } from './transport';

/** Dos veces la rotación de la Tierra (1/s) y densidad del aire (kg por m3). */
const CORIOLIS = 1.458e-4;
const AIR_DENSITY = 1.2;
const KM_PER_DAY = 86.4;

function bump(x: number, center: number, width: number): number {
  const q = (x - center) / width;
  return math.exp(-q * q);
}

/** Presión zonal al nivel del mar (hPa, relativa) con las bandas corridas `shift` grados al norte. */
export function zonalPressure(latDeg: number, shift: number): number {
  const a = Math.abs(latDeg - shift);
  const w = CLIMATE.bandWidthDeg;
  return (
    CLIMATE.subtropicHighHpa * bump(a, CLIMATE.subtropicDeg, w) -
    CLIMATE.equatorLowHpa * bump(a, 0, w) -
    CLIMATE.subpolarLowHpa * bump(a, CLIMATE.subpolarDeg, w)
  );
}

/** Viento de la capa húmeda (km por día) a partir de la presión (hPa). */
export function windFrom(g: Grid, cellKm: number, pressure: Float64Array): Wind {
  const { width, height } = g;
  const u = new Float64Array(width * height);
  const v = new Float64Array(width * height);
  const r = CLIMATE.frictionPerS;
  // hPa por celda → Pa por metro.
  const scale = 100 / (2 * cellKm * 1000) / AIR_DENSITY;
  for (let y = 0; y < height; y++) {
    const f = CORIOLIS * math.sin((latitudeOf(height, y) * math.PI) / 180);
    const k = (CLIMATE.windScale * scale) / (r * r + f * f);
    const up = y > 0 ? -width : 0;
    const down = y < height - 1 ? width : 0;
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const east = y * width + (x === width - 1 ? 0 : x + 1);
      const west = y * width + (x === 0 ? width - 1 : x - 1);
      const px = (pressure[east] ?? 0) - (pressure[west] ?? 0);
      const py = (pressure[i + down] ?? 0) - (pressure[i + up] ?? 0);
      const ui = -k * (r * px - f * py);
      const vi = -k * (r * py + f * px);
      const speed = math.hypot(ui, vi);
      // Tope suave: cerca del ecuador el equilibrio daría vientos sin límite.
      const soft = KM_PER_DAY / (1 + speed / CLIMATE.maxWindMs);
      u[i] = ui * soft;
      v[i] = vi * soft;
    }
  }
  return { u, v };
}

/** Convergencia del viento (1/día): > 0 donde el aire se junta y sube. */
export function convergenceOf(g: Grid, cellKm: number, wind: Wind): Float64Array {
  const { width, height } = g;
  const out = new Float64Array(width * height);
  for (let y = 0; y < height; y++) {
    const up = y > 0 ? -width : 0;
    const down = y < height - 1 ? width : 0;
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const east = y * width + (x === width - 1 ? 0 : x + 1);
      const west = y * width + (x === 0 ? width - 1 : x - 1);
      const du = (wind.u[east] ?? 0) - (wind.u[west] ?? 0);
      const dv = (wind.v[i + down] ?? 0) - (wind.v[i + up] ?? 0);
      out[i] = -(du + dv) / (2 * cellKm);
    }
  }
  return out;
}
