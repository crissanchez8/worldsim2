// La paleta política provisoria y la utilidad que arma su matriz de choques. Los casos de la
// utilidad son canónicos y propios (L-004): pares elegidos a mano que solo colapsan en una visión,
// independientes de la paleta que se prueba después.
import { describe, expect, it } from 'vitest';
import { clashMatrix, clashPairsOf } from './clash';
import { buildClashPairs, pairDistances } from './clash-build';
import { PROVISIONAL_POLITICAL_PALETTE } from './palette';

describe('matriz de choques desde colores (culori)', () => {
  const only = (a: string, b: string) => {
    const [d] = pairDistances([a, b]);
    if (!d) throw new Error('sin par');
    return d;
  };

  it('dos grises casi iguales chocan en la visión normal; blanco y negro no chocan', () => {
    expect(only('#808080', '#828282').deltaE).toBeLessThan(1);
    expect(buildClashPairs(['#808080', '#828282'], 10)).toEqual([[0, 1]]);
    expect(only('#000000', '#ffffff').deltaE).toBeGreaterThan(90);
    expect(buildClashPairs(['#000000', '#ffffff'], 10)).toEqual([]);
  });

  it.each([
    ['protanopia', '#006666', '#ff4466'],
    ['deuteranopia', '#226644', '#ee0044'],
    ['tritanopia', '#cc6600', '#ee00aa'],
  ] as const)('un par bien distinto en visión normal choca si colapsa en %s', (vision, a, b) => {
    const d = only(a, b);
    expect(d.vision).toBe(vision);
    expect(d.deltaE).toBeLessThan(5);
    // En la visión normal (y en las otras simuladas) están lejos: el choque lo pone esta.
    for (const [v, x] of Object.entries(d.byVision))
      if (v !== vision) expect(x).toBeGreaterThan(20);
    expect(buildClashPairs([a, b], 10)).toEqual([[0, 1]]);
  });

  it('el umbral es un parámetro (ΔE00): el mismo par choca o no según el umbral', () => {
    const d = only('#cc6600', '#ee00aa').deltaE; // ~4,9 en tritanopia
    expect(buildClashPairs(['#cc6600', '#ee00aa'], d + 0.1)).toEqual([[0, 1]]);
    expect(buildClashPairs(['#cc6600', '#ee00aa'], d - 0.1)).toEqual([]);
    expect(() => buildClashPairs(['#000000'], 0)).toThrow(/umbral/);
    expect(() => pairDistances(['#000000', 'no-es-un-color'])).toThrow(/inválido/);
  });
});

describe('paleta política PROVISORIA', () => {
  const p = PROVISIONAL_POLITICAL_PALETTE;

  it('K entre 12 y 16 colores hex distintos', () => {
    expect(p.colors.length).toBeGreaterThanOrEqual(12);
    expect(p.colors.length).toBeLessThanOrEqual(16);
    for (const c of p.colors) expect(c).toMatch(/^#[0-9a-f]{6}$/);
    expect(new Set(p.colors).size).toBe(p.colors.length);
  });

  it('los pares guardados son los que da culori con su umbral (si cambian, actualizar la paleta)', () => {
    const now = buildClashPairs(p.colors, p.thresholdDeltaE2000);
    expect(now, `pares en choque actuales: ${JSON.stringify(now)}`).toEqual(p.clashPairs);
    // La matriz que recibe el algoritmo sale de esos pares.
    expect(clashPairsOf(clashMatrix(p.colors.length, p.clashPairs))).toEqual(now);
  });

  it('el par más parecido queda por encima del umbral en las 4 visiones', () => {
    const closest = pairDistances(p.colors).reduce((a, b) => (b.deltaE < a.deltaE ? b : a));
    expect(closest.deltaE).toBeGreaterThanOrEqual(p.thresholdDeltaE2000);
  });
});
