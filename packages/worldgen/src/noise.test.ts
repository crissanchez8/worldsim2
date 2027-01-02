import { rng } from '@ws/core';
import { describe, expect, it } from 'vitest';
import { createPerm, cylinderColumns, fbmField, noise3, ridged3, ridgedField } from './noise';

const perm = createPerm(rng.createRng(7).stream(rng.Streams.worldgenNoise).at(0, 0));
const g = { width: 96, height: 48 };
const { cx, cy } = cylinderColumns(g.width);

/** El campo calculado celda por celda: la referencia de las versiones por fila. */
function byCell(f: number, at: (x: number, y: number, z: number) => number): Float64Array {
  return Float64Array.from({ length: g.width * g.height }, (_, i) => {
    const x = i % g.width;
    return at((cx[x] ?? 0) * f, (cy[x] ?? 0) * f, ((i - x) / g.width) * f);
  });
}

describe('ruido por filas', () => {
  // De más suave que la grilla a más fino que una celda.
  it.each([40, 7.3, 1.9])(
    'fBm con ondas de %s celdas: los mismos bits que punto por punto',
    (w) => {
      const point = (x: number, y: number, z: number) =>
        (noise3(perm, x, y, z) +
          0.6 * noise3(perm, x * 2, y * 2, z * 2) +
          0.6 * 0.6 * noise3(perm, x * 4, y * 4, z * 4)) /
        (1 + 0.6 + 0.6 * 0.6);
      const field = fbmField(perm, g, w, 3, 0.6);
      expect(field).toEqual(byCell(1 / w, point));
      expect(new Set(field).size).toBeGreaterThan(field.length / 2);
    },
  );

  it('crestas: los mismos bits en las filas pedidas y 1 en el resto', () => {
    const field = ridgedField(perm, g, 9, 3, 0.5, [
      [0, 10],
      [40, 48],
    ]);
    const reference = byCell(1 / 9, (x, y, z) => ridged3(perm, x, y, z, 3, 0.5));
    reference.fill(1, 10 * g.width, 40 * g.width);
    expect(field).toEqual(reference);
  });
});
