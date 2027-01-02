// Islas (P3.10): un islote no es una provincia. Los que tienen una costa a la vista se suman a
// ella; los demás se agrupan en archipiélagos hasta tener un tamaño razonable.
import { PROVINCES } from './config';
import { findCrossings } from './crossings';
import type { Grid } from './raster';

/**
 * Agrupa las islas de menos de `minKm2` y renumera 1..k. Devuelve la cantidad nueva de provincias.
 */
export function groupIslands(
  g: Grid,
  cellKm: number,
  region: Uint16Array,
  shore: Int32Array,
  count: number,
  minKm2: number,
): number {
  const { width, height } = g;
  const cellArea = cellKm * cellKm;
  const area = new Float64Array(count + 1);
  const mainland = new Uint8Array(count + 1); // comparte frontera de tierra con otra
  const join = (i: number, j: number) => {
    const p = region[i] ?? 0;
    const q = region[j] ?? 0;
    if (p !== 0 && q !== 0 && p !== q) mainland[p] = mainland[q] = 1;
  };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const p = region[i] ?? 0;
      if (p !== 0) area[p] = (area[p] ?? 0) + cellArea;
      join(i, y * width + ((x + 1) % width));
      if (y + 1 < height) join(i, i + width);
    }
  }
  const alias = Uint32Array.from({ length: count + 1 }, (_, p) => p);
  const find = (start: number): number => {
    let p = start;
    while ((alias[p] ?? p) !== p) p = alias[p] ?? p;
    return p;
  };
  const small = (p: number) => mainland[p] === 0 && (area[p] ?? 0) < minKm2;
  // Del cruce más corto al más largo (a igual largo, por ids): cada islote se une a lo más cercano.
  const crossings = findCrossings(g, cellKm, region, shore, PROVINCES.archipelagoKm).sort(
    (p, q) => p.km - q.km || p.a - q.a || p.b - q.b,
  );
  for (const { a, b, km } of crossings) {
    const p = find(a);
    const q = find(b);
    if (p === q || !(small(p) || small(q))) continue;
    // Lejos de la costa solo se juntan islas entre sí, y solo hasta el tamaño mínimo.
    const far = km > PROVINCES.straitMaxKm;
    if (far && !(small(p) && small(q))) continue;
    alias[q] = p;
    area[p] = (area[p] ?? 0) + (area[q] ?? 0);
    if (mainland[q]) mainland[p] = 1;
  }
  const newId = new Uint16Array(count + 1);
  let next = 0;
  for (const p of region) {
    if (p === 0) continue;
    const root = find(p);
    if (newId[root] === 0) newId[root] = ++next;
  }
  for (let i = 0; i < region.length; i++) {
    const p = region[i] ?? 0;
    if (p !== 0) region[i] = newId[find(p)] ?? 0;
  }
  return next;
}
