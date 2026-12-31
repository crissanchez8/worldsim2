import { describe, expect, it } from 'vitest';
import { depthOf, resourcesOf } from './land';

describe('resourcesOf', () => {
  // Provincia 1: dos yacimientos del recurso 0 y uno del 3; provincia 2: ninguno; 3: uno del 0.
  const deposits = {
    count: 4,
    start: Uint32Array.from([1, 1, 4, 4, 5]),
    province: Uint16Array.from([0, 1, 1, 1, 3]),
    cell: new Uint32Array(5),
    resource: Uint8Array.from([0, 0, 0, 3, 0]),
    quantity: Float64Array.from([0, 100, 50, 7, 9]),
    accessibility: Float32Array.from([0, 0.25, 0.75, 0.5, 1]),
  };
  it('suma las toneladas por recurso y toma el más accesible', () => {
    expect(resourcesOf(deposits, 1)).toEqual([
      { resource: 0, tons: 150, accessibility: 0.75 },
      { resource: 3, tons: 7, accessibility: 0.5 },
    ]);
  });
  it('no mezcla provincias', () => {
    expect(resourcesOf(deposits, 2)).toEqual([]);
    expect(resourcesOf(deposits, 3)).toEqual([{ resource: 0, tons: 9, accessibility: 1 }]);
  });
});

describe('depthOf', () => {
  it('parte la accesibilidad en tercios', () => {
    expect([0.1, 0.5, 0.9].map(depthOf)).toEqual(['deep', 'middle', 'shallow']);
  });
});
