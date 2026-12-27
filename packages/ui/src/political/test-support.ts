// Apoyo de los tests del coloreo político: grafos chicos en CSR y un verificador de choques por
// fuerza bruta, independiente de los contadores incrementales del algoritmo.
import type { ClashMatrix } from './clash';
import type { PoliticalColoring, ProvinceGraphInput } from './coloring';
import { NO_SLOT } from './slot';

/** Tipos de arista de los grafos de prueba (como `EdgeKind` del motor, sin importarlo). */
export const LAND = 0;
export const STRAIT = 1;

/** Grafo simétrico en CSR desde aristas (a, b, tipo); vecinos en orden creciente de id. */
export function graphOf(
  count: number,
  edges: readonly (readonly [number, number, number?])[],
): ProvinceGraphInput {
  const lists: [number, number][][] = Array.from({ length: count + 1 }, () => []);
  const seen = new Set<number>();
  for (const [a, b, kind = LAND] of edges) {
    const key = Math.min(a, b) * 65536 + Math.max(a, b);
    if (a === b || seen.has(key)) continue;
    seen.add(key);
    lists[a]?.push([b, kind]);
    lists[b]?.push([a, kind]);
  }
  const offsets = new Uint32Array(count + 2);
  const neighbors: number[] = [];
  const kind: number[] = [];
  for (let p = 1; p <= count; p++) {
    const list = (lists[p] ?? []).sort((x, y) => x[0] - y[0]);
    for (const [q, k] of list) {
      neighbors.push(q);
      kind.push(k);
    }
    offsets[p + 1] = neighbors.length;
  }
  return {
    count,
    offsets,
    neighbors: Uint32Array.from(neighbors),
    kind: Uint8Array.from(kind),
    landKind: LAND,
  };
}

/** Grilla de w × h provincias (ids por filas desde 1) con aristas de tierra 4-conexas. */
export function gridGraph(w: number, h: number): ProvinceGraphInput {
  const edges: [number, number][] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const id = y * w + x + 1;
      if (x + 1 < w) edges.push([id, id + 1]);
      if (y + 1 < h) edges.push([id, id + w]);
    }
  }
  return graphOf(w * h, edges);
}

/**
 * Pares de polities vecinas por tierra (a < b) con slots en choque en el estado actual, por fuerza
 * bruta sobre todas las aristas.
 */
export function clashesNow(
  coloring: PoliticalColoring,
  graph: ProvinceGraphInput,
  owner: ArrayLike<number>,
  clash: ClashMatrix,
): [number, number][] {
  const out = new Map<number, [number, number]>();
  for (let p = 1; p <= graph.count; p++) {
    const a = owner[p] ?? 0;
    if (a === 0) continue;
    for (let e = graph.offsets[p] ?? 0; e < (graph.offsets[p + 1] ?? 0); e++) {
      if (graph.kind[e] !== graph.landKind) continue;
      const b = owner[graph.neighbors[e] ?? 0] ?? 0;
      if (b === 0 || b === a) continue;
      const sa = coloring.currentSlot(a);
      const sb = coloring.currentSlot(b);
      if (sa === NO_SLOT || sb === NO_SLOT) throw new Error(`polity sin slot: ${a} o ${b}`);
      if (clash.cells[sa * clash.size + sb] === 1) {
        out.set(Math.min(a, b) * 1e6 + Math.max(a, b), [Math.min(a, b), Math.max(a, b)]);
      }
    }
  }
  return [...out.values()];
}
