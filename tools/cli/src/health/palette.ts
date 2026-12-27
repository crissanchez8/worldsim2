// Chequeo de la paleta política en `ws health` (P2.4, D63): colorea la corrida con el mismo
// algoritmo y la misma paleta que la web y verifica año por año, por fuerza bruta sobre todas las
// aristas de tierra, que ningún par de polities vecinas tenga colores en choque. También mide lo que
// cuesta colorear la corrida entera (lo que hace la web al cargar un archivo) y rebobinar, y que
// rebobinar dé lo mismo que lo visto hacia adelante.
import { performance } from 'node:perf_hooks';
import {
  type ClashMatrix,
  clashMatrix,
  NO_SLOT,
  PoliticalColoring,
  type PoliticalPalette,
  PROVISIONAL_POLITICAL_PALETTE,
} from '@ws/ui/political';
import { EdgeKind, type WorldStatic } from '@ws/worldgen';

export interface PaletteResult {
  /** K de la paleta. */
  readonly slots: number;
  /** Pares de polities vecinas por tierra con colores en choque, sumados año por año. Objetivo: 0. */
  readonly clashPairYears: number;
  /** Años con al menos un par en choque. */
  readonly clashYears: number;
  /** Polities que tuvieron color. */
  readonly polities: number;
  /** Polities que cambiaron de color al menos una vez. */
  readonly changed: number;
  /** Cambios de color después de nacer, entre todas. */
  readonly changes: number;
  readonly maxChanges: number;
  /** Polities por cantidad de cambios: 0, 1, 2 y 3 o más. */
  readonly histogram: readonly [number, number, number, number];
  readonly fallbacks: number;
  readonly unresolved: number;
  /** Máximo de polities vecinas de una sola polity (muestreado cada `sample` años). */
  readonly maxNeighbors: number;
  /** Colorear la corrida entera (ms): lo que hace la web al cargar un archivo. */
  readonly coloringMs: number;
  /** Rebobinar: slots de todas las provincias a un año muestreado (ms, media). */
  readonly rewindMs: number;
  /** Provincias en las que rebobinar dio otro slot que el visto hacia adelante. Objetivo: 0. */
  readonly rewindMismatches: number;
  /** Huella del registro de slots (8 hex). */
  readonly fingerprint: string;
}

interface Snapshot {
  readonly k: number;
  readonly owner: Uint32Array;
  /** Slot de cada provincia leído del estado del coloreo en ese momento (hacia adelante). */
  readonly forward: Uint8Array;
}

export class PaletteCheck {
  private readonly coloring: PoliticalColoring;
  private readonly clash: ClashMatrix;
  /** Aristas de tierra (p < q). */
  private readonly edgeP: Uint32Array;
  private readonly edgeQ: Uint32Array;
  private readonly owner: Uint32Array;
  private readonly sample: number;
  private readonly snapshots: Snapshot[] = [];
  private clashPairYears = 0;
  private clashYears = 0;
  private maxNeighbors = 0;
  private coloringMs = 0;

  /** `seedOf`: `colorSeed` de cada polity (del estado de la simulación). */
  constructor(
    world: WorldStatic,
    seedOf: (polity: number) => number,
    sample: number,
    palette: PoliticalPalette = PROVISIONAL_POLITICAL_PALETTE,
  ) {
    const n = world.provinces.count;
    const g = world.graph;
    this.sample = sample;
    this.clash = clashMatrix(palette.colors.length, palette.clashPairs);
    this.coloring = new PoliticalColoring({
      graph: {
        count: n,
        offsets: g.offsets,
        neighbors: g.neighbors,
        kind: g.kind,
        landKind: EdgeKind.land,
      },
      clash: this.clash,
      seedOf,
    });
    const ps: number[] = [];
    const qs: number[] = [];
    for (let p = 1; p <= n; p++) {
      for (let e = g.offsets[p] ?? 0; e < (g.offsets[p + 1] ?? 0); e++) {
        const q = g.neighbors[e] ?? 0;
        if (q > p && g.kind[e] === EdgeKind.land) {
          ps.push(p);
          qs.push(q);
        }
      }
    }
    this.edgeP = Uint32Array.from(ps);
    this.edgeQ = Uint32Array.from(qs);
    this.owner = new Uint32Array(n + 1);
  }

  /** Un año simulado: `column` = dueño por provincia en orden 0-based (`province.owner`). */
  step(column: ArrayLike<number>): void {
    const owner = this.owner;
    const changes: number[] = [];
    for (let p = 1; p < owner.length; p++) {
      const o = column[p - 1] ?? 0;
      if (o !== owner[p]) {
        changes.push(p, o);
        owner[p] = o;
      }
    }
    const t0 = performance.now();
    this.coloring.advance(changes);
    this.coloringMs += performance.now() - t0;

    const k = this.coloring.step;
    const sampled = k % this.sample === 0;
    const neighbors = sampled ? new Map<number, Set<number>>() : null;
    const K = this.clash.size;
    let bad = 0;
    for (let e = 0; e < this.edgeP.length; e++) {
      const a = owner[this.edgeP[e] ?? 0] ?? 0;
      const b = owner[this.edgeQ[e] ?? 0] ?? 0;
      if (a === 0 || b === 0 || a === b) continue;
      const sa = this.coloring.currentSlot(a);
      const sb = this.coloring.currentSlot(b);
      if (sa === NO_SLOT || sb === NO_SLOT || this.clash.cells[sa * K + sb] === 1) bad++;
      if (neighbors) {
        if (!neighbors.has(a)) neighbors.set(a, new Set());
        if (!neighbors.has(b)) neighbors.set(b, new Set());
        neighbors.get(a)?.add(b);
        neighbors.get(b)?.add(a);
      }
    }
    if (bad > 0) {
      this.clashYears++;
      this.clashPairYears += bad;
    }
    if (neighbors) {
      for (const set of neighbors.values())
        this.maxNeighbors = Math.max(this.maxNeighbors, set.size);
      const forward = new Uint8Array(owner.length).fill(NO_SLOT);
      for (let p = 1; p < owner.length; p++) {
        const o = owner[p] ?? 0;
        if (o !== 0) forward[p] = this.coloring.currentSlot(o);
      }
      this.snapshots.push({ k, owner: owner.slice(), forward });
    }
  }

  result(): PaletteResult {
    const c = this.coloring;
    const out = new Uint8Array(this.owner.length);
    let mismatches = 0;
    const t0 = performance.now();
    for (const s of this.snapshots) c.provinceSlots(s.owner, s.k, out);
    const rewindMs = this.snapshots.length ? (performance.now() - t0) / this.snapshots.length : 0;
    for (const s of this.snapshots) {
      const back = c.provinceSlots(s.owner, s.k);
      for (let p = 0; p < back.length; p++) if (back[p] !== s.forward[p]) mismatches++;
    }
    const histogram: [number, number, number, number] = [0, 0, 0, 0];
    for (const id of c.colored()) {
      const bin = Math.min(3, c.changesOf(id));
      histogram[bin] = (histogram[bin] ?? 0) + 1;
    }
    const stats = c.stats();
    return {
      slots: this.clash.size,
      clashPairYears: this.clashPairYears,
      clashYears: this.clashYears,
      polities: stats.polities,
      changed: stats.changed,
      changes: stats.changes,
      maxChanges: stats.maxChanges,
      histogram,
      fallbacks: stats.fallbacks,
      unresolved: stats.unresolved,
      maxNeighbors: this.maxNeighbors,
      coloringMs: this.coloringMs,
      rewindMs,
      rewindMismatches: mismatches,
      fingerprint: c.fingerprint(),
    };
  }
}

/** Errores de la paleta para la lista de errores de la seed (vacío = sana). */
export function paletteErrors(r: PaletteResult): string[] {
  const out: string[] = [];
  if (r.clashPairYears > 0) {
    out.push(
      `paleta política: ${r.clashPairYears} pares vecinos en choque en ${r.clashYears} años`,
    );
  }
  if (r.rewindMismatches > 0) {
    out.push(`paleta política: rebobinar difiere de lo visto en ${r.rewindMismatches} provincias`);
  }
  return out;
}

export interface PaletteSummary {
  readonly slots: number;
  /** Pares vecinos en choque, sumados sobre años y seeds. Objetivo: 0. */
  readonly clashPairYears: number;
  readonly seedsWithClashes: number;
  readonly polities: number;
  /** Fracción de polities que nunca cambian de color (todas las seeds juntas; objetivo ≥ 0,9). */
  readonly neverChanged: number;
  /** La peor seed. */
  readonly neverChangedMin: number;
  readonly changes: number;
  readonly maxChanges: number;
  readonly histogram: readonly [number, number, number, number];
  readonly fallbacks: number;
  readonly unresolved: number;
  readonly maxNeighbors: number;
  /** Colorear la corrida entera (ms): mediana y máximo entre seeds. */
  readonly coloringMs: number;
  readonly coloringMsMax: number;
  /** Rebobinar (ms): mediana y máximo entre seeds. */
  readonly rewindMs: number;
  readonly rewindMsMax: number;
  readonly rewindMismatches: number;
}

/** Objetivo propuesto de polities que nunca cambian de color (BRIEF P2 §8). */
export const NEVER_CHANGED_TARGET = 0.9;

function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? (s[mid] ?? 0) : ((s[mid - 1] ?? 0) + (s[mid] ?? 0)) / 2;
}

export function summarizePalette(results: readonly PaletteResult[]): PaletteSummary {
  const sum = (f: (r: PaletteResult) => number) => results.reduce((a, r) => a + f(r), 0);
  const max = (f: (r: PaletteResult) => number) => Math.max(0, ...results.map(f));
  const polities = sum((r) => r.polities);
  const share = (r: PaletteResult) => (r.polities > 0 ? 1 - r.changed / r.polities : 1);
  return {
    slots: results[0]?.slots ?? 0,
    clashPairYears: sum((r) => r.clashPairYears),
    seedsWithClashes: results.filter((r) => r.clashPairYears > 0).length,
    polities,
    neverChanged: polities > 0 ? 1 - sum((r) => r.changed) / polities : 1,
    neverChangedMin: results.length ? Math.min(...results.map(share)) : 1,
    changes: sum((r) => r.changes),
    maxChanges: max((r) => r.maxChanges),
    histogram: [0, 1, 2, 3].map((i) => sum((r) => r.histogram[i] ?? 0)) as [
      number,
      number,
      number,
      number,
    ],
    fallbacks: sum((r) => r.fallbacks),
    unresolved: sum((r) => r.unresolved),
    maxNeighbors: max((r) => r.maxNeighbors),
    coloringMs: median(results.map((r) => r.coloringMs)),
    coloringMsMax: max((r) => r.coloringMs),
    rewindMs: median(results.map((r) => r.rewindMs)),
    rewindMsMax: max((r) => r.rewindMs),
    rewindMismatches: sum((r) => r.rewindMismatches),
  };
}

const pct = (x: number) => `${(x * 100).toFixed(1)} %`;

/** Sección del reporte: resumen y una fila por seed. */
export function paletteMarkdown(
  s: PaletteSummary,
  results: readonly { readonly seed: number; readonly palette: PaletteResult }[],
): string[] {
  const lines: string[] = [];
  lines.push('## Paleta política (P2.4, D63)');
  lines.push('');
  lines.push(
    s.clashPairYears === 0
      ? `**Choques:** ✅ ningún par de polities vecinas por tierra con colores en choque, en ningún año de ninguna seed (K = ${s.slots}, paleta provisoria).`
      : `**Choques:** ❌ ${s.clashPairYears} pares vecinos en choque (sumados por año) en ${s.seedsWithClashes} seed(s).`,
  );
  lines.push('');
  lines.push(
    `**Estabilidad:** ${pct(s.neverChanged)} de las polities nunca cambia de color (peor seed: ${pct(s.neverChangedMin)}; objetivo ≥ ${pct(NEVER_CHANGED_TARGET)}) ${s.neverChanged >= NEVER_CHANGED_TARGET ? '✅' : '❌'}.`,
  );
  lines.push('');
  lines.push('| Métrica | Valor |');
  lines.push('|---|---|');
  lines.push(`| Polities con color (total) | ${s.polities} |`);
  lines.push(`| Polities por cambios de color: 0 / 1 / 2 / 3+ | ${s.histogram.join(' / ')} |`);
  lines.push(`| Cambios de color (total; máx. de una polity) | ${s.changes}; ${s.maxChanges} |`);
  lines.push(
    `| Sin slot libre: recoloreos de vecinos / sin resolver | ${s.fallbacks} / ${s.unresolved} |`,
  );
  lines.push(`| Máximo de polities vecinas de una polity | ${s.maxNeighbors} |`);
  lines.push(
    `| Colorear la corrida entera (ms, mediana / máx.) | ${s.coloringMs.toFixed(1)} / ${s.coloringMsMax.toFixed(1)} |`,
  );
  lines.push(
    `| Rebobinar a un año (ms, mediana / máx.) | ${s.rewindMs.toFixed(3)} / ${s.rewindMsMax.toFixed(3)} |`,
  );
  lines.push(`| Provincias donde rebobinar ≠ hacia adelante | ${s.rewindMismatches} |`);
  lines.push('');
  lines.push(
    '| Seed | Polities | Nunca cambian | Cambios (máx.) | Choques | Vecinas máx. | Colorear (ms) | Huella |',
  );
  lines.push('|---|---|---|---|---|---|---|---|');
  for (const { seed, palette: r } of results) {
    const never = r.polities > 0 ? 1 - r.changed / r.polities : 1;
    lines.push(
      `| ${seed} | ${r.polities} | ${pct(never)} | ${r.changes} (${r.maxChanges}) | ${r.clashPairYears} | ${r.maxNeighbors} | ${r.coloringMs.toFixed(1)} | \`${r.fingerprint}\` |`,
    );
  }
  return lines;
}
