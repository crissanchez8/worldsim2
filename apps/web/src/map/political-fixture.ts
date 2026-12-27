// Historia sintética para los tests del color político (solo tests): los mundos de grilla no
// forman polities solos, así que acá nacen, se expanden y mueren con un azar propio del test.
import { emptyFrame, encodeDelta, type HistoryData } from '@ws/history';
import type { WorldStatic } from '@ws/worldgen';

/** LCG de 32 bits: solo para armar la secuencia de prueba. */
export function lcg(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x1_0000_0000;
  };
}

/**
 * Historia sintética: polities que nacen en provincias libres, se expanden a vecinas (libres o
 * ajenas) y a veces pierden todo. Devuelve los datos del espejo, los dueños por año y las semillas.
 */
export function syntheticHistory(world: WorldStatic, years: number, seed: number) {
  const n = world.provinces.count;
  const { offsets, neighbors } = world.graph;
  const rand = lcg(seed);
  let frame = emptyFrame(n);
  const visual = [emptyFrame(n)];
  const deltas: Uint32Array[] = [];
  const owners: Uint32Array[] = [frame.owner.slice()];
  const seeds = new Map<number, number>();
  let nextId = 1;
  for (let k = 1; k <= years; k++) {
    const next = emptyFrame(n);
    next.owner.set(frame.owner);
    if (rand() < 0.08) {
      const p = 1 + Math.floor(rand() * n);
      if (next.owner[p] === 0) {
        const id = nextId++;
        seeds.set(id, Math.floor(rand() * 0x1_0000_0000));
        next.owner[p] = id;
      }
    }
    for (let i = 0; i < 6; i++) {
      const p = 1 + Math.floor(rand() * n);
      const o = frame.owner[p] ?? 0;
      if (o === 0) continue;
      const start = offsets[p] ?? 0;
      const degree = (offsets[p + 1] ?? 0) - start;
      const q = neighbors[start + Math.floor(rand() * degree)] ?? p;
      if (rand() < 0.7) next.owner[q] = o;
    }
    if (rand() < 0.01) {
      const victim = 1 + Math.floor(rand() * (nextId - 1));
      for (let p = 1; p <= n; p++) if (next.owner[p] === victim) next.owner[p] = 0;
    }
    deltas.push(encodeDelta(frame, next));
    frame = next;
    owners.push(frame.owner.slice());
  }
  // Agregados en cero (k = 0..years): la reproducción los necesita, el color no.
  const zeros = () => Array.from({ length: years + 1 }, () => 0);
  const data: HistoryData = {
    startYear: -12000,
    keyframeEvery: 100,
    seriesEvery: 10,
    visual,
    deltas,
    series: [],
    aggregates: {
      population: zeros(),
      polities: zeros(),
      largestPolity: zeros(),
      era: zeros(),
      urbanization: zeros(),
    },
    events: deltas.map(() => []),
    keyframes: new Map(),
  };
  const pairs: number[] = [];
  for (const [id, s] of seeds) pairs.push(id, s);
  return { data, owners, seeds: Uint32Array.from(pairs), seedOf: seeds, polities: nextId - 1 };
}
