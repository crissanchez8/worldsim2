// Temperatura (P3.3): latitud, estación, continentalidad llevada por el viento y corrientes que
// entibian o enfrían las costas. Todo al nivel del mar; la altura se resta después.
import { math } from '@ws/core';
import { CLIMATE } from './config';
import { gaussianBlur } from './field';
import { type Grid, latitudeOf } from './raster';

/** Temperatura media anual al nivel del mar (celsius) a una latitud (grados), sin continentes. */
export function seaLevelTemperature(latDeg: number): number {
  const t = Math.abs(latDeg) / 90;
  return CLIMATE.equatorC - CLIMATE.poleDropC * math.pow(t, CLIMATE.latitudeExponent);
}

/** Semiamplitud anual (celsius): verano = media + amplitud. */
export function seasonalAmplitude(latDeg: number, interior: number): number {
  const s = math.sin((Math.abs(latDeg) * math.PI) / 180);
  return (
    CLIMATE.seaAmplitudeC * s +
    interior * CLIMATE.landAmplitudeC * math.pow(s, CLIMATE.landAmplitudeExponent)
  );
}

/** Diferencia de la media anual en el interior de un continente contra la costa (celsius). */
export function interiorOffset(latDeg: number, interior: number): number {
  const a = Math.abs(latDeg);
  // Cálido bajo el cielo despejado de los subtrópicos; frío donde el invierno pesa más.
  const cold = math.smoothstep(35, 65, a);
  return interior * (CLIMATE.interiorWarmC * bump(a, 23, 11) - CLIMATE.interiorColdC * cold);
}

function bump(x: number, center: number, width: number): number {
  const q = (x - center) / width;
  return math.exp(-q * q);
}

/**
 * Anomalía por corrientes (celsius). Los giros oceánicos llevan agua cálida por las costas orientales
 * de los continentes y fría por las occidentales hasta ≈ 40°; más allá se invierte.
 */
export function currentAnomaly(g: Grid, cellKm: number, land: Float64Array): Float64Array {
  const { width, height } = g;
  // Las islas no desvían una corriente: solo cuenta la tierra que sigue siéndolo al suavizar.
  const coast = Float64Array.from(land);
  gaussianBlur(g, coast, CLIMATE.currentSpreadKm / cellKm);
  const isLand = (i: number) => (coast[i] ?? 0) > 0.5;
  const out = new Float64Array(width * height);
  const reach = CLIMATE.currentReachKm / cellKm;
  const decay = math.exp(-1 / reach);
  for (let y = 0; y < height; y++) {
    const a = Math.abs(latitudeOf(height, y));
    const gyre = bump(a, 24, 13) - bump(a, 58, 13);
    const row = y * width;
    // Al este del continente (su costa oriental) queda la corriente cálida del giro subtropical.
    for (const dir of [1, -1]) {
      let near = 0;
      for (let s = 0; s < 2 * width; s++) {
        const x = dir > 0 ? s % width : width - 1 - (s % width);
        const i = row + x;
        near = isLand(i) ? 1 : near * decay;
        if (s >= width && !isLand(i)) out[i] = (out[i] ?? 0) + dir * gyre * near;
      }
    }
  }
  gaussianBlur(g, out, CLIMATE.currentSpreadKm / cellKm);
  for (let i = 0; i < out.length; i++) out[i] = (out[i] ?? 0) * CLIMATE.currentC;
  return out;
}
