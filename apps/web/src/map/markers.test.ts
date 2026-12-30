import { CAPITAL_BANDS, SETTLEMENT_BANDS } from '@ws/ui/tokens';
import { describe, expect, it } from 'vitest';
import { battleInstances, CAPITAL_RANK, MARKER_FLOATS, settlementInstances } from './markers';

const row = (data: Float32Array, i: number) => [
  ...data.subarray(i * MARKER_FLOATS, (i + 1) * MARKER_FLOATS),
];
const radii = (b: (typeof SETTLEMENT_BANDS)[number] | undefined) =>
  b && [b.core, b.inner, b.ring, b.outer].map(Math.fround);

describe('marcadores', () => {
  it('asentamientos: posición, rango y los radios del símbolo de su nivel (acotado)', () => {
    const at = { x: 10.5, y: 20, capital: false };
    const data = settlementInstances([
      { ...at, level: 0 },
      { ...at, level: 9 },
      { ...at, level: -2 },
    ]);
    expect(data.length).toBe(3 * MARKER_FLOATS);
    expect(row(data, 0).slice(0, 4)).toEqual([10.5, 20, 0, 1]);
    expect(row(data, 0).slice(4)).toEqual(radii(SETTLEMENT_BANDS[0]));
    expect(row(data, 1).slice(4)).toEqual(radii(SETTLEMENT_BANDS.at(-1)));
    expect(row(data, 2)).toEqual(row(data, 0));
  });

  it('la capital usa su símbolo y su rango supera a todos los niveles', () => {
    const data = settlementInstances([{ x: 1, y: 2, level: 1, capital: true }]);
    expect(row(data, 0).slice(4)).toEqual(radii(CAPITAL_BANDS));
    expect(row(data, 0)[2]).toBe(CAPITAL_RANK);
    expect(CAPITAL_RANK).toBeGreaterThan(SETTLEMENT_BANDS.length - 1);
  });

  it('los radios de cada símbolo crecen hacia afuera (si no, el shader pinta al revés)', () => {
    for (const b of [...SETTLEMENT_BANDS, CAPITAL_BANDS]) {
      expect(b.core).toBeLessThanOrEqual(b.inner);
      expect(b.inner).toBeLessThanOrEqual(b.ring);
      expect(b.ring).toBeLessThan(b.outer);
    }
  });

  it('batallas: se desvanecen con los años, sin desaparecer', () => {
    const data = battleInstances([
      { x: 0, y: 0, recency: 0 },
      { x: 0, y: 0, recency: 1 },
    ]);
    const [old, fresh] = [row(data, 0)[3] ?? 0, row(data, 1)[3] ?? 0];
    expect(old).toBeGreaterThan(0);
    expect(old).toBeLessThan(fresh);
    expect(fresh).toBe(1);
  });
});
