// Color político de la vista (P2.4, D63 · D02-f A): une el coloreo puro de `@ws/ui/political` con
// el espejo de la historia. Avanza con los deltas visuales a medida que llegan (en vivo) o de una
// vez (archivo cargado, link compartido) y da el slot de cada provincia a cualquier año: rebobinar
// consulta el registro de cambios, no recalcula. No toca el motor, el hash ni el `.wsim`.
import type { History } from '@ws/history';
import {
  type ClashMatrix,
  clashMatrix,
  NO_SLOT,
  PoliticalColoring,
  type PoliticalPalette,
  POLITICAL_PALETTE,
} from '@ws/ui/political';
import { EdgeKind, type WorldStatic } from '@ws/worldgen';

export interface PoliticalReport {
  /** Años avanzados (k del último año coloreado). */
  readonly years: number;
  readonly polities: number;
  /** Polities que cambiaron de color alguna vez. */
  readonly changed: number;
  readonly changes: number;
  readonly maxChanges: number;
  readonly fallbacks: number;
  readonly unresolved: number;
  /** Polities sin semilla del Worker (historia de otra versión): su color sale del id. */
  readonly missingSeeds: number;
  /** Tiempo total avanzando el coloreo (ms). */
  readonly advanceMs: number;
  /** Huella del registro de slots: igual en vivo, con archivo, con link y en otro navegador. */
  readonly fingerprint: string;
}

export class PoliticalTrack {
  readonly palette: PoliticalPalette;
  private readonly world: WorldStatic;
  private readonly clash: ClashMatrix;
  private readonly coloring: PoliticalColoring;
  /** `colorSeed` por polity, tal como lo manda el Worker. */
  private readonly seeds = new Map<number, number>();
  private missing = 0;
  private advanceMs = 0;

  constructor(world: WorldStatic, history: History, palette = POLITICAL_PALETTE) {
    this.world = world;
    this.palette = palette;
    this.clash = clashMatrix(palette.colors.length, palette.clashPairs);
    const g = world.graph;
    this.coloring = new PoliticalColoring({
      graph: {
        count: world.provinces.count,
        offsets: g.offsets,
        neighbors: g.neighbors,
        kind: g.kind,
        landKind: EdgeKind.land,
      },
      clash: this.clash,
      seedOf: (id) => {
        const seed = this.seeds.get(id);
        if (seed !== undefined) return seed;
        // Historia de otra versión del motor: sin estado, no hay `colorSeed`.
        this.missing++;
        return id;
      },
      initialOwner: history.frameAtIndex(0).owner,
    });
  }

  /** Semillas del Worker: pares planos (id de polity, `colorSeed`). */
  addSeeds(pairs: ArrayLike<number>): void {
    for (let i = 0; i + 1 < pairs.length; i += 2) this.seeds.set(pairs[i] ?? 0, pairs[i + 1] ?? 0);
  }

  /** Semilla del color y del emblema de una polity (sin estado de esa versión, su id). */
  seedOf(id: number): number {
    return this.seeds.get(id) ?? id;
  }

  /** Último año coloreado (k). */
  get step(): number {
    return this.coloring.step;
  }

  /** Avanza hasta el último año grabado en el espejo de la historia. */
  sync(history: History): void {
    const deltas = history.data.deltas;
    if (this.coloring.step >= deltas.length) return;
    const t0 = performance.now();
    for (let k = this.coloring.step + 1; k <= deltas.length; k++) {
      const delta = deltas[k - 1] ?? new Uint32Array(1);
      // Sección de dueños del delta visual (`encodeDelta`): [n, (provincia, dueño) × n, …].
      this.coloring.advance(delta, 1, delta[0] ?? 0);
    }
    this.advanceMs += performance.now() - t0;
  }

  /** Slot de cada provincia en k, con los dueños de ese año (NO_SLOT = sin dueño). */
  slotsAt(owner: ArrayLike<number>, k: number, out?: Uint8Array): Uint8Array {
    return this.coloring.provinceSlots(owner, Math.min(k, this.coloring.step), out);
  }

  /**
   * Pares de provincias vecinas por tierra, de polities distintas, con colores en choque en k
   * (verificación por fuerza bruta, independiente de la adyacencia del coloreo). Tiene que ser 0.
   */
  clashesAt(owner: ArrayLike<number>, k: number): number {
    const slots = this.slotsAt(owner, k);
    const g = this.world.graph;
    const K = this.clash.size;
    let clashes = 0;
    for (let p = 1; p <= this.world.provinces.count; p++) {
      const a = owner[p] ?? 0;
      if (a === 0) continue;
      for (let e = g.offsets[p] ?? 0; e < (g.offsets[p + 1] ?? 0); e++) {
        const q = g.neighbors[e] ?? 0;
        if (q < p || g.kind[e] !== EdgeKind.land) continue;
        const b = owner[q] ?? 0;
        if (b === 0 || b === a) continue;
        const sa = slots[p] ?? NO_SLOT;
        const sb = slots[q] ?? NO_SLOT;
        if (sa === NO_SLOT || sb === NO_SLOT || this.clash.cells[sa * K + sb] === 1) clashes++;
      }
    }
    return clashes;
  }

  report(): PoliticalReport {
    const s = this.coloring.stats();
    return {
      years: s.step,
      polities: s.polities,
      changed: s.changed,
      changes: s.changes,
      maxChanges: s.maxChanges,
      fallbacks: s.fallbacks,
      unresolved: s.unresolved,
      missingSeeds: this.missing,
      advanceMs: this.advanceMs,
      fingerprint: this.coloring.fingerprint(),
    };
  }
}
