// Especies silvestres por provincia (P3.8; tabla en `@ws/content`). Cada especie aparece en uno o más
// focos al azar y se expande por tierra mientras encuentra su clima: por eso un continente ancho de
// este a oeste comparte más especies que uno largo de norte a sur.
import { toleratesClimate, WildSpecies } from '@ws/content';
import { rng } from '@ws/core';
import type { LocalClimate } from './biomes';
import type { Climate } from './climate';
import { SPECIES } from './config';
import { MinHeap } from './heap';
import type { ProvinceGraph } from './world-static';

export interface SpeciesInput {
  readonly climate: Climate;
  readonly local: LocalClimate;
  readonly province: Uint16Array;
  readonly graph: ProvinceGraph;
  readonly width: number;
  readonly cellKm: number;
  /** km2, por provincia. */
  readonly area: Float64Array;
  /** Centroides en celdas del ráster. */
  readonly centroidX: Float32Array;
  readonly centroidY: Float32Array;
}

/** Sub-streams de `worldgenSpecies`. */
const SUB_FAUNA = 1;
const SUB_HOMELAND = 2;

export interface Landmasses {
  /** Continente de cada provincia: 0..count − 1 de mayor a menor; −1 en islas chicas. */
  readonly of: Int32Array;
  readonly count: number;
}

/** Masas de tierra conectadas por el grafo, desde `minContinentKm2`. */
export function landmasses(graph: ProvinceGraph, area: Float64Array): Landmasses {
  const n = area.length - 1;
  const label = new Int32Array(n + 1).fill(-1);
  const found: { first: number; km2: number }[] = [];
  for (let s = 1; s <= n; s++) {
    if ((label[s] ?? 0) >= 0) continue;
    const id = found.length;
    const stack = [s];
    label[s] = id;
    let km2 = 0;
    for (let p = stack.pop(); p !== undefined; p = stack.pop()) {
      km2 += area[p] ?? 0;
      for (let e = graph.offsets[p] ?? 0; e < (graph.offsets[p + 1] ?? 0); e++) {
        const q = graph.neighbors[e] ?? 0;
        if ((label[q] ?? 0) >= 0) continue;
        label[q] = id;
        stack.push(q);
      }
    }
    found.push({ first: s, km2 });
  }
  const big = found
    .map((f, id) => ({ ...f, id }))
    .filter((f) => f.km2 >= SPECIES.minContinentKm2)
    .sort((a, b) => b.km2 - a.km2 || a.first - b.first);
  const rank = new Int32Array(found.length).fill(-1);
  big.forEach((f, k) => {
    rank[f.id] = k;
  });
  return { of: label.map((id, p) => (p === 0 ? -1 : (rank[id] ?? -1))), count: big.length };
}

/** Continentes donde los grandes mamíferos se extinguieron: nunca el mayor; si hay otros, al menos uno. */
export function poorContinents(seed: number, count: number): Uint8Array {
  const poor = new Uint8Array(count);
  if (count < 2) return poor;
  const d = rng.createRng(seed).stream(rng.Streams.worldgenSpecies).sub(SUB_FAUNA).at(0, 0);
  poor[1 + d.int(count - 1)] = 1;
  for (let c = 1; c < count; c++) if (d.chance(SPECIES.poorChance)) poor[c] = 1;
  return poor;
}

/** Bits de `WildSpecies` por provincia. */
export function computeSpecies(seed: number, input: SpeciesInput): Uint32Array {
  const { graph, area } = input;
  const n = area.length - 1;
  const kinds = WildSpecies.rows.length;
  const share = habitatShare(input, n, kinds);
  const lands = landmasses(graph, area);
  const poor = poorContinents(seed, lands.count);
  const root = rng.createRng(seed).stream(rng.Streams.worldgenSpecies).sub(SUB_HOMELAND);
  const out = new Uint32Array(n + 1);
  const cost = new Float64Array(n + 1);
  WildSpecies.rows.forEach((row, s) => {
    const lives = (p: number) => (share[p * kinds + s] ?? 0) >= SPECIES.minShare;
    // Tierra apta (km2) de cada provincia y de cada continente.
    const habitat = Array.from({ length: n + 1 }, (_, p) =>
      (lands.of[p] ?? -1) >= 0 && lives(p) ? (area[p] ?? 0) * (share[p * kinds + s] ?? 0) : 0,
    );
    const byLand = new Array<number>(lands.count).fill(0);
    habitat.forEach((km2, p) => {
      const c = lands.of[p] ?? -1;
      if (c >= 0) byLand[c] = (byLand[c] ?? 0) + km2;
    });
    if (!byLand.some((km2) => km2 > 0)) return;
    // La raíz deja que un continente mediano también tenga lo suyo: aislado, evoluciona aparte.
    const chance = byLand.map(
      (km2, c) =>
        Math.sqrt(km2) * (row.kind === 'largeMammal' && poor[c] === 1 ? SPECIES.poorShare : 1),
    );
    const d = root.at(s, 0);
    for (let h = 0; h < row.homelands; h++) {
      const land = d.weighted(chance);
      chance[land] = (chance[land] ?? 0) * SPECIES.sameLandShare;
      const from = d.weighted(habitat.map((km2, p) => (lands.of[p] === land ? km2 : 0)));
      spread(input, from, row.rangeKm, lives, cost, (p) => {
        out[p] = ((out[p] ?? 0) | (1 << s)) >>> 0;
      });
    }
  });
  return out;
}

/** Parte de cada provincia (fraction) con el clima de cada especie: [provincia · especies + especie]. */
function habitatShare(input: SpeciesInput, n: number, kinds: number): Float32Array {
  const { climate, local, province } = input;
  const share = new Float32Array((n + 1) * kinds);
  const cells = new Uint32Array(n + 1);
  const h = { temperature: 0, summer: 0, winter: 0, rain: 0, seasonality: 0 };
  for (let i = 0; i < province.length; i++) {
    const p = province[i] ?? 0;
    if (p === 0) continue;
    cells[p] = (cells[p] ?? 0) + 1;
    const amplitude = climate.tempAmplitude[i] ?? 0;
    h.temperature = local.temperature[i] ?? 0;
    h.summer = h.temperature + amplitude;
    h.winter = h.temperature - amplitude;
    h.rain = local.precipitation[i] ?? 0;
    h.seasonality = climate.precipSeasonality[i] ?? 0;
    for (let s = 0; s < kinds; s++) {
      if (toleratesClimate(s, h)) share[p * kinds + s] = (share[p * kinds + s] ?? 0) + 1;
    }
  }
  for (let p = 1; p <= n; p++) {
    for (let s = 0; s < kinds; s++)
      share[p * kinds + s] = (share[p * kinds + s] ?? 0) / Math.max(1, cells[p] ?? 0);
  }
  return share;
}

/** Expansión desde un foco: Dijkstra sobre provincias; el clima ajeno cuesta más. */
function spread(
  input: SpeciesInput,
  from: number,
  rangeKm: number,
  lives: (p: number) => boolean,
  cost: Float64Array,
  reach: (p: number) => void,
): void {
  const { graph, width, cellKm, centroidX: cx, centroidY: cy } = input;
  cost.fill(Infinity);
  cost[from] = 0;
  const heap = new MinHeap();
  heap.push(from, 0);
  while (heap.size > 0) {
    const at = heap.peekKey();
    const p = heap.pop();
    if (at > (cost[p] ?? 0)) continue;
    if (lives(p)) reach(p);
    for (let e = graph.offsets[p] ?? 0; e < (graph.offsets[p + 1] ?? 0); e++) {
      const q = graph.neighbors[e] ?? 0;
      const across = Math.abs((cx[p] ?? 0) - (cx[q] ?? 0));
      const dx = Math.min(across, width - across);
      const dy = (cy[p] ?? 0) - (cy[q] ?? 0);
      const step = cellKm * Math.sqrt(dx * dx + dy * dy) * (lives(q) ? 1 : SPECIES.hostileCost);
      const next = at + step;
      if (next > rangeKm || next >= (cost[q] ?? 0)) continue;
      cost[q] = next;
      heap.push(q, next);
    }
  }
}

/** Índices de `WildSpecies` de un conjunto de bits. */
export function speciesIn(bits: number): readonly number[] {
  return WildSpecies.rows.map((_, s) => s).filter((s) => ((bits >>> s) & 1) === 1);
}
