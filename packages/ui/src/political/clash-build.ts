// Armado de la matriz de choques desde una lista de colores (P2.4, D63). SOLO desarrollo y tests:
// usa culori (devDependency), así que la app no lo importa (el subpath `@ws/ui/political` no lo
// exporta). La paleta guarda los pares ya calculados y un test verifica que sigan al día.
import {
  type Color,
  differenceCiede2000,
  filterDeficiencyDeuter,
  filterDeficiencyProt,
  filterDeficiencyTrit,
  rgb,
} from 'culori';

/** Visiones en las que se mide cada par: la normal y las 3 dicromacias simuladas (severidad 1). */
export const VISIONS = ['normal', 'protanopia', 'deuteranopia', 'tritanopia'] as const;
export type Vision = (typeof VISIONS)[number];

const SIMULATE: Readonly<Record<Vision, (c: Color) => Color>> = {
  normal: (c) => c,
  protanopia: filterDeficiencyProt(1),
  deuteranopia: filterDeficiencyDeuter(1),
  tritanopia: filterDeficiencyTrit(1),
};

export interface PairDistance {
  readonly a: number;
  readonly b: number;
  /** ΔE2000 mínimo entre las 4 visiones (ΔE00, adimensional). */
  readonly deltaE: number;
  /** Visión en la que se da ese mínimo. */
  readonly vision: Vision;
  /** ΔE2000 en cada visión (ΔE00). */
  readonly byVision: Readonly<Record<Vision, number>>;
}

/** sRGB 0–1 → luz lineal y vuelta (IEC 61966-2-1). */
const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toGamma = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

/** Los colores como se ven en el atlas: sobre `land`, a `opacity`, mezclados en luz lineal. */
export function blendOver(
  colors: readonly string[],
  over: { readonly land: string; readonly opacity: number },
): string[] {
  const channels = (hex: string) =>
    [1, 3, 5].map((i) => toLinear(parseInt(hex.slice(i, i + 2), 16) / 255));
  const land = channels(over.land);
  return colors.map((hex) => {
    const mixed = channels(hex).map((v, i) =>
      Math.round(toGamma(v * over.opacity + (land[i] ?? 0) * (1 - over.opacity)) * 255),
    );
    return `#${mixed.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  });
}

/** ΔE2000 de todos los pares (a < b), con el mínimo entre la visión normal y las 3 simuladas. */
export function pairDistances(colors: readonly string[]): PairDistance[] {
  const de = differenceCiede2000();
  const parsed = colors.map((hex) => {
    const c = rgb(hex);
    if (!c) throw new Error(`paleta política: color inválido ${hex}`);
    return c;
  });
  const seen = VISIONS.map((v) => parsed.map((c) => SIMULATE[v](c)));
  const out: PairDistance[] = [];
  for (let a = 0; a < colors.length; a++) {
    for (let b = a + 1; b < colors.length; b++) {
      let deltaE = Number.POSITIVE_INFINITY;
      let vision: Vision = 'normal';
      const byVision: Record<Vision, number> = {
        normal: 0,
        protanopia: 0,
        deuteranopia: 0,
        tritanopia: 0,
      };
      VISIONS.forEach((v, i) => {
        const ca = seen[i]?.[a];
        const cb = seen[i]?.[b];
        if (!ca || !cb) return;
        const d = de(ca, cb);
        byVision[v] = d;
        if (d < deltaE) {
          deltaE = d;
          vision = v;
        }
      });
      out.push({ a, b, deltaE, vision, byVision });
    }
  }
  return out;
}

/**
 * Pares (a < b) que chocan: ΔE2000 < `thresholdDeltaE2000` (ΔE00) en la visión normal o en alguna
 * de las 3 simuladas. La diagonal no se lista (siempre choca).
 */
export function buildClashPairs(
  colors: readonly string[],
  thresholdDeltaE2000: number,
): [number, number][] {
  if (!(thresholdDeltaE2000 > 0)) throw new Error('paleta política: umbral ΔE2000 ≤ 0');
  return pairDistances(colors)
    .filter((d) => d.deltaE < thresholdDeltaE2000)
    .map((d): [number, number] => [d.a, d.b]);
}
