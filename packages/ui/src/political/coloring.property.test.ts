// Propiedades del coloreo político (fast-check) sobre grillas con estrechos al azar y secuencias de
// dueños sintéticas: sin choques cuando hay slots de sobra, choques solo si quedó alguno sin
// resolver, rebobinar = hacia adelante y la misma entrada da los mismos slots (en cualquier orden
// de los cambios de un año).
import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';
import { clashMatrix, type ClashMatrix } from './clash';
import { PoliticalColoring, type ProvinceGraphInput } from './coloring';
import { NO_SLOT } from './slot';
import { clashesNow, graphOf, LAND, STRAIT } from './test-support';

// Cientos de corridas por propiedad: holgado bajo `pnpm check` (L-017).
vi.setConfig({ testTimeout: 60_000 });

interface Scenario {
  readonly graph: ProvinceGraphInput;
  /** Ids de polity en juego (no consecutivos a propósito). */
  readonly ids: readonly number[];
  /** Cambios por año: (provincia, dueño), sin provincias repetidas en el mismo año. */
  readonly years: readonly (readonly [number, number][])[];
  readonly seeds: ReadonlyMap<number, number>;
}

const scenario = fc
  .record({
    w: fc.integer({ min: 2, max: 6 }),
    h: fc.integer({ min: 1, max: 5 }),
    polities: fc.integer({ min: 1, max: 7 }),
    straits: fc.array(fc.boolean(), { minLength: 64, maxLength: 64 }),
    years: fc.array(fc.array(fc.tuple(fc.nat(), fc.nat()), { maxLength: 6 }), {
      minLength: 1,
      maxLength: 30,
    }),
    seeds: fc.array(fc.integer({ min: 0, max: 0xffff_ffff }), { minLength: 7, maxLength: 7 }),
  })
  .map(({ w, h, polities, straits, years, seeds }): Scenario => {
    const edges: [number, number, number][] = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const id = y * w + x + 1;
        const kind = () => (straits[edges.length % straits.length] === true ? STRAIT : LAND);
        if (x + 1 < w) edges.push([id, id + 1, kind()]);
        if (y + 1 < h) edges.push([id, id + w, kind()]);
      }
    }
    const n = w * h;
    const ids = Array.from({ length: polities }, (_, i) => 3 + i * 5);
    return {
      graph: graphOf(n, edges),
      ids,
      years: years.map((changes) => {
        const last = new Map<number, number>();
        for (const [p, o] of changes) last.set(1 + (p % n), o % (polities + 1));
        return [...last.entries()]
          .sort((a, b) => a[0] - b[0])
          .map(([p, o]): [number, number] => [p, o === 0 ? 0 : (ids[o - 1] ?? 0)]);
      }),
      seeds: new Map(ids.map((id, i) => [id, seeds[i] ?? 0])),
    };
  });

/** Matriz K×K al azar: K de 2 a 5 y pares extra en choque. */
const tightClash = fc
  .record({
    k: fc.integer({ min: 2, max: 5 }),
    extra: fc.array(fc.tuple(fc.nat(), fc.nat()), { maxLength: 4 }),
  })
  .map(({ k, extra }) =>
    clashMatrix(
      k,
      extra.map(([a, b]): [number, number] => [a % k, b % k]),
    ),
  );

interface Run {
  readonly coloring: PoliticalColoring;
  /** Dueños al final de cada año (índice k; el 0 = sin dueños). */
  readonly owners: Uint32Array[];
  /** Slot de cada provincia al final de cada año, leído del estado actual (hacia adelante). */
  readonly forward: Uint8Array[];
  /** Pares en choque al final de cada año y `unresolved` acumulado en ese momento. */
  readonly clashes: { readonly pairs: number; readonly unresolved: number }[];
}

function run(
  s: Scenario,
  clash: ClashMatrix,
  feed: 'changes' | 'owners' | 'shuffled' = 'changes',
): Run {
  const n = s.graph.count;
  const coloring = new PoliticalColoring({
    graph: s.graph,
    clash,
    seedOf: (id) => s.seeds.get(id) ?? 0,
  });
  const owner = new Uint32Array(n + 1);
  const owners = [owner.slice()];
  const forward = [new Uint8Array(n + 1).fill(NO_SLOT)];
  const clashes = [];
  for (const changes of s.years) {
    for (const [p, o] of changes) owner[p] = o;
    if (feed === 'owners') coloring.advanceOwners(owner);
    else {
      // Orden alternativo determinista: los cambios del año al revés y rotados.
      const order =
        feed === 'shuffled'
          ? [...changes].reverse().map((_, i, a) => a[(i + 1) % a.length] ?? [0, 0])
          : changes;
      coloring.advance(order.flat());
    }
    owners.push(owner.slice());
    const now = new Uint8Array(n + 1).fill(NO_SLOT);
    for (let p = 1; p <= n; p++) {
      const o = owner[p] ?? 0;
      if (o !== 0) now[p] = coloring.currentSlot(o);
    }
    forward.push(now);
    clashes.push({
      pairs: clashesNow(coloring, s.graph, owner, clash).length,
      unresolved: coloring.stats().unresolved,
    });
  }
  return { coloring, owners, forward, clashes };
}

describe('coloreo político · propiedades', () => {
  it('con K ≥ polities (siempre hay slot libre) no hay choques nunca, ni fallback', () => {
    fc.assert(
      fc.property(scenario, (s) => {
        const r = run(s, clashMatrix(Math.max(2, s.ids.length), []));
        expect(r.clashes.every((c) => c.pairs === 0)).toBe(true);
        expect(r.coloring.stats()).toMatchObject({ fallbacks: 0, unresolved: 0 });
      }),
      { numRuns: 300 },
    );
  });

  it('con K chico y pares extra, un año con choques implica un choque sin resolver', () => {
    fc.assert(
      fc.property(scenario, tightClash, (s, clash) => {
        const r = run(s, clash);
        for (const c of r.clashes) if (c.pairs > 0) expect(c.unresolved).toBeGreaterThan(0);
        for (const id of r.coloring.colored()) {
          for (let k = 0; k <= s.years.length; k++) {
            const slot = r.coloring.slotAt(id, k);
            expect(slot === NO_SLOT || slot < clash.size).toBe(true);
          }
        }
      }),
      { numRuns: 300 },
    );
  });

  it('rebobinar a cualquier año da lo mismo que la reproducción hacia adelante', () => {
    fc.assert(
      fc.property(scenario, tightClash, (s, clash) => {
        const r = run(s, clash);
        for (let k = 0; k < r.owners.length; k++) {
          const owner = r.owners[k] ?? new Uint32Array(0);
          expect([...r.coloring.provinceSlots(owner, k)]).toEqual([...(r.forward[k] ?? [])]);
        }
      }),
      { numRuns: 300 },
    );
  });

  it('la misma entrada da los mismos slots: dos veces, por array de dueños y en otro orden', () => {
    fc.assert(
      fc.property(scenario, tightClash, (s, clash) => {
        const a = run(s, clash);
        const runs = [run(s, clash), run(s, clash, 'owners'), run(s, clash, 'shuffled')];
        const ids = a.coloring.colored();
        for (const b of runs) {
          expect(b.coloring.colored()).toEqual(ids);
          expect(b.coloring.stats()).toEqual(a.coloring.stats());
          expect(b.coloring.fingerprint()).toBe(a.coloring.fingerprint());
          for (const id of ids) {
            for (let k = 0; k <= s.years.length; k++) {
              expect(b.coloring.slotAt(id, k)).toBe(a.coloring.slotAt(id, k));
            }
          }
        }
      }),
      { numRuns: 200 },
    );
  });
});
