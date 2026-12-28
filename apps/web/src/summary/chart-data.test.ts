import type { HistoryData } from '@ws/history';
import { describe, expect, it } from 'vitest';
import { peakOf, summarySeries } from './chart-data';

describe('gráficos del resumen', () => {
  it('submuestrea, pero siempre termina en el último año visto', () => {
    const values = Float64Array.from({ length: 13_901 }, (_, k) => k);
    const a = { population: values, polities: values, largestPolity: values };
    const s = summarySeries(a as unknown as HistoryData['aggregates'], 13_000, (k) => k - 12_000);
    expect(s.years.length).toBeLessThanOrEqual(1500);
    expect(s.population.at(-1)).toBe(13_000);
    expect(s.years.at(-1)).toBe(1000);
    expect(s.population[0]).toBeGreaterThanOrEqual(1);
  });

  it('sabe si la serie está en su máximo o cuándo lo tuvo', () => {
    expect(peakOf([1, 5, 9], [10, 20, 30])).toMatchObject({ atPeak: true, maxYear: 30 });
    expect(peakOf([1, 9, 6], [10, 20, 30])).toEqual({
      last: 6,
      max: 9,
      maxYear: 20,
      atPeak: false,
    });
    expect(peakOf([], [])).toMatchObject({ last: 0, max: 0 });
  });
});
