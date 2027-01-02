// Criterios de aprobación de la salud geográfica (BRIEF P3 §8). Cada uno mira un mundo; la suite
// pasa si todos dan en verde en al menos el 90 % de las semillas.
import type { GeoMetrics } from './metrics';

/** Parte de las semillas que tiene que estar en verde (fraction). */
export const PASS_SHARE = 0.9;

export interface GeoCheck {
  readonly key: string;
  readonly label: string;
  readonly target: string;
  /** null = no aplica en este mundo (por ejemplo, sin tierra en el ecuador). */
  readonly test: (m: GeoMetrics) => boolean | null;
  readonly show: (m: GeoMetrics) => string;
}

const pct = (x: number | null) => (x === null ? '—' : `${(x * 100).toFixed(0)} %`);

/**
 * Desierto cálido en la franja subtropical (fraction). En una pangea el agua no llega al centro del
 * ecuador y ahí también hay desierto, como en la Pangea real del Pérmico (D87).
 */
const desertShare = (mapType: string) => (mapType === 'pangaea' ? 0.55 : 0.7);

export const GEO_CHECKS: readonly GeoCheck[] = [
  {
    key: 'land',
    label: 'Desvío de la fracción de tierra',
    target: '≤ 5 %',
    test: (m) => m.landError <= 0.05,
    show: (m) => `${(m.landError * 100).toFixed(1)} %`,
  },
  {
    key: 'highland',
    label: 'Tierra por encima de 2.000 m',
    target: '5–20 %',
    test: (m) => m.highland >= 0.05 && m.highland <= 0.2,
    show: (m) => pct(m.highland),
  },
  {
    key: 'ranges',
    label: 'Cordilleras en bordes convergentes',
    target: '≥ 70 %',
    test: (m) => (m.convergentRanges === null ? null : m.convergentRanges >= 0.7),
    show: (m) => pct(m.convergentRanges),
  },
  {
    key: 'desertBand',
    label: 'Desierto cálido entre 15° y 35°',
    target: '≥ 70 % (pangeas: 55 %), máximo en 20–35°',
    test: (m) =>
      m.desertInBand === null || m.desertPeakLat === null
        ? null
        : m.desertInBand >= desertShare(m.mapType) &&
          m.desertPeakLat >= 20 &&
          m.desertPeakLat <= 35,
    show: (m) => `${pct(m.desertInBand)} (${m.desertPeakLat ?? '—'}°)`,
  },
  {
    key: 'wetEquator',
    label: 'Lluvia ecuatorial / subtropical',
    target: '> 1',
    test: (m) => (m.wetRatio === null ? null : m.wetRatio > 1),
    show: (m) => (m.wetRatio === null ? '—' : `${m.wetRatio.toFixed(1)}×`),
  },
  {
    key: 'rivers',
    label: 'Ríos que suben o no terminan',
    target: '0',
    test: (m) => m.riverClimbs === 0 && m.riverDeadEnds === 0,
    show: (m) => `${m.riverClimbs} / ${m.riverDeadEnds}`,
  },
  {
    key: 'straightRivers',
    label: 'Ríos grandes en tramos rectos',
    target: '≤ 10 %',
    test: (m) => m.straightRivers <= 0.1,
    show: (m) => `${pct(m.straightRivers)} (máx ${m.longestStraightKm.toFixed(0)} km)`,
  },
  {
    key: 'rowBiome',
    label: 'Bioma más común por fila',
    // La Tierra, con las mismas reglas, da entre 55 y 59 % (D87).
    target: '≤ 60 %',
    test: (m) => m.rowBiome <= 0.6,
    show: (m) => pct(m.rowBiome),
  },
  {
    key: 'provinceSize',
    label: 'Provincia más grande / mediana',
    target: '≤ 8×, y p95 ≤ 4×',
    test: (m) =>
      m.provinceKm2[3] <= 8 * m.provinceKm2[1] && m.provinceKm2[2] <= 4 * m.provinceKm2[1],
    show: (m) => `${(m.provinceKm2[3] / Math.max(1, m.provinceKm2[1])).toFixed(1)}×`,
  },
  {
    key: 'connectivity',
    label: 'Provincias sin vecinos',
    target: '≤ 5 %',
    test: (m) => m.isolated <= 0.05 * m.provinces,
    show: (m) => pct(m.isolated / Math.max(1, m.provinces)),
  },
];

export function passes(m: GeoMetrics): boolean {
  return GEO_CHECKS.every((c) => c.test(m) !== false);
}
