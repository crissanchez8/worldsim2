// environment v1 (P3.9, D75; docs/model.md §9): el mar que sube al final de la glaciación. En el año
// que el worldgen le dio (`floodYear`), una provincia queda bajo el agua para siempre: se queda sin
// dueño y su gente se muda a las vecinas secas. Si era un paso de tierra, del otro lado quedan
// pueblos aislados.
// No hace: deshielo de provincias, clima que cambia, erupciones ni sismos (P4, P11).
import { MinHeap, neighborsOf } from '@ws/worldgen';
import { PopDeltaKind, popDeltaCause, territoryCause } from '../buffers';
import type { SimContext, SimSystem } from '../context';

const FLOOD = popDeltaCause('flood');
const SUBMERSION = territoryCause('submersion');

/**
 * Adónde va la gente de una provincia que se inunda: a sus vecinas secas o, si ya no le queda
 * ninguna, a la tierra seca más cercana por el camino de las que se inundaron antes. Vacío si no hay.
 */
export function refuges(w: SimContext, p: number): readonly number[] {
  const { graph } = w.world;
  const submerged = w.state.province.column('submerged');
  const dry = (q: number) => submerged[q - 1] === 0;
  const near = [...neighborsOf(graph, p)].filter(dry);
  if (near.length > 0) return near;
  const days = new Map([[p, 0]]);
  const heap = new MinHeap(16);
  heap.push(p, 0);
  while (heap.size > 0) {
    const d = heap.peekKey();
    const a = heap.pop();
    if (dry(a)) return [a];
    if (d > (days.get(a) ?? Infinity)) continue;
    for (let e = graph.offsets[a] ?? 0; e < (graph.offsets[a + 1] ?? 0); e++) {
      const b = graph.neighbors[e] ?? 0;
      const nd = d + (graph.baseCost[e] ?? 0);
      if (nd >= (days.get(b) ?? Infinity)) continue;
      days.set(b, nd);
      heap.push(b, nd);
    }
  }
  return [];
}

/**
 * Provincias que el agua acaba de separar del resto al cubrir `p`: las de todos los grupos que
 * partían de sus vecinas secas, menos el más grande (a igual tamaño, menos el de la primera vecina).
 */
export function cutOffBy(w: SimContext, p: number): readonly number[] {
  const { graph } = w.world;
  const submerged = w.state.province.column('submerged');
  const seen = new Set<number>();
  const groups: number[][] = [];
  for (const start of neighborsOf(graph, p)) {
    if (submerged[start - 1] !== 0 || seen.has(start)) continue;
    seen.add(start);
    const group = [start];
    // `group` crece mientras se recorre.
    for (const a of group) {
      for (const b of neighborsOf(graph, a)) {
        if (submerged[b - 1] !== 0 || seen.has(b)) continue;
        seen.add(b);
        group.push(b);
      }
    }
    groups.push(group);
  }
  let largest = 0;
  groups.forEach((group, k) => {
    if (group.length > (groups[largest]?.length ?? 0)) largest = k;
  });
  return groups.filter((_, k) => k !== largest).flat();
}

/** Muda a toda la gente de `p`, repartida según lo que da cada refugio. */
function evacuate(w: SimContext, p: number): void {
  const { pop } = w.state;
  const { area, habitability } = w.world.provinces;
  const { popRowsStart, popRows } = w.derived;
  const deltas = w.buffers.popDeltas;
  const places = refuges(w, p);
  const room = places.map((q) => (area[q] ?? 0) * (habitability[q] ?? 0));
  const total = room.reduce((sum, r) => sum + r, 0);
  for (let k = popRowsStart[p] ?? 0; k < (popRowsStart[p + 1] ?? 0); k++) {
    const row = popRows[k] ?? 0;
    const id = pop.idAt(row);
    const size = pop.column('size')[row] ?? 0;
    if (places.length === 0) {
      deltas.push({ pop: id, kind: PopDeltaKind.death, cause: FLOOD, persons: size });
      continue;
    }
    places.forEach((q, i) => {
      const share = total > 0 ? (room[i] ?? 0) / total : 1 / places.length;
      deltas.push({
        pop: id,
        kind: PopDeltaKind.transfer,
        cause: FLOOD,
        persons: size * share,
        toProvince: q,
        toCulture: pop.column('culture')[row] ?? 0,
        toReligion: pop.column('religion')[row] ?? 0,
        toStratum: pop.column('stratum')[row] ?? 0,
      });
    });
  }
}

export const environment: SimSystem = {
  contract: {
    name: 'environment',
    phase: 'environment',
    cadence: { kind: 'annual' },
    reads: ['pop.province', 'pop.culture', 'pop.religion', 'pop.stratum', 'pop.size'],
    writes: ['province.submerged'],
    emits: ['sea.flooded', 'sea.isolated'],
    produces: ['popDeltas', 'territoryRequests'],
  },
  run(w, tick) {
    const { count, floodYear } = w.world.provinces;
    const submerged = w.state.province.column('submerged');
    const { provincePopulation } = w.derived;
    const drowning: number[] = [];
    // De a una: así cada paso que se corta queda anotado en la provincia que lo cortó.
    for (let p = 1; p <= count; p++) {
      const year = floodYear[p] ?? 0;
      if (year === 0 || tick.year < year || submerged[p - 1] !== 0) continue;
      submerged[p - 1] = 1;
      drowning.push(p);
      const place = { kind: 'province', id: p } as const;
      const flooded =
        tick.events.emit(w.types.seaFlooded, {
          actors: [],
          place,
          data: { displaced: Math.round(provincePopulation[p] ?? 0) },
        }) ?? 0;
      w.buffers.territoryRequests.push({
        province: p,
        newOwner: 0,
        cause: SUBMERSION,
        causeEvent: flooded,
      });
      const cut = cutOffBy(w, p);
      if (cut.length === 0) continue;
      const people = cut.reduce((sum, q) => sum + (provincePopulation[q] ?? 0), 0);
      tick.events.emit(w.types.seaIsolated, {
        actors: [],
        place,
        causes: flooded === 0 ? [] : [{ kind: 'event', id: flooded }],
        data: { provinces: cut.length, population: Math.round(people) },
      });
    }
    // Recién con todas marcadas: nadie se muda a una que se inunda el mismo año.
    for (const p of drowning) evacuate(w, p);
  },
};
