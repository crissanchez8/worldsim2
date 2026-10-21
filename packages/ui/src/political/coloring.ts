// Coloreo político (P2.4, D63 · D02-f A): vista derivada, función pura de los dueños de provincia
// por año. No toca el motor, el hash, el golden ni el `.wsim`: el hilo principal (y `ws health`) la
// recalculan desde los dueños que ya tienen. Reglas:
// - K slots (colores de la paleta) y una matriz de choques K×K que entra como dato;
// - vecinos = polities con al menos una arista de TIERRA entre sus provincias (los estrechos cruzan
//   agua y en el mapa no se tocan). Se mantiene con contadores incrementales por cambio de dueño;
// - al nacer, el slot preferido (`colorSeed mod K`) si no choca con ningún vecino; si choca, el
//   primero libre en orden cíclico desde el preferido;
// - si una expansión crea un choque nuevo, cambia la polity con menos provincias (empate: la de id
//   mayor, la más joven) al primer slot libre desde su preferido;
// - sin slot libre (fallback): elige el slot que obliga a cambiar a los vecinos más chicos (menos
//   provincias en total) y los recolorea a ellos también;
// - orden fijo (polities y provincias por id ascendente) y solo aritmética entera: da lo mismo en
//   cualquier navegador, en vivo, al rebobinar, con un archivo o con un link.
// Cada cambio de slot queda registrado con su paso k (años completados, como `History`), así que
// rebobinar consulta el registro y da exactamente lo mismo que la reproducción hacia adelante.
import { type ClashMatrix, validateClashMatrix } from './clash';

/** Sin slot: provincia sin dueño, o polity que todavía no nació a esa fecha. */
export const NO_SLOT = 255;

/** Grafo de provincias en CSR por id (como `WorldStatic.graph`), sin depender del motor. */
export interface ProvinceGraphInput {
  /** Provincias (ids 1..count). */
  readonly count: number;
  /** Largo count + 2: los vecinos de p están en `neighbors[offsets[p] .. offsets[p + 1])`. */
  readonly offsets: ArrayLike<number>;
  readonly neighbors: ArrayLike<number>;
  /** Tipo de cada arista (mismo índice que `neighbors`). */
  readonly kind: ArrayLike<number>;
  /** Valor de `kind` de las aristas de tierra: las únicas que hacen vecinas a dos polities. */
  readonly landKind: number;
}

export interface ColoringOptions {
  readonly graph: ProvinceGraphInput;
  readonly clash: ClashMatrix;
  /** Semilla del slot preferido de una polity (u32; `Polity.colorSeed`, D63). */
  readonly seedOf: (polity: number) => number;
  /** Dueños en k = 0 (índice = provincia); por defecto, ninguno. */
  readonly initialOwner?: ArrayLike<number>;
}

export interface ColoringStats {
  /** Paso actual (años completados). */
  readonly step: number;
  /** Polities que recibieron un slot alguna vez. */
  readonly polities: number;
  /** Polities que cambiaron de slot al menos una vez después de nacer. */
  readonly changed: number;
  /** Cambios de slot después del nacimiento, entre todas las polities. */
  readonly changes: number;
  /** Máximo de cambios de una sola polity. */
  readonly maxChanges: number;
  /** Veces que no había slot libre y se recolorearon también vecinos. */
  readonly fallbacks: number;
  /** Veces que ni el fallback resolvió el choque (se reintenta el paso siguiente). Objetivo: 0. */
  readonly unresolved: number;
}

interface PolityState {
  readonly id: number;
  /** Slot preferido: semilla mod K. */
  readonly preferred: number;
  provinces: number;
  /** Tiene provincias y slot asignado. */
  active: boolean;
  /** Slot actual (o el último, si dejó de tener provincias); -1 = nunca tuvo. */
  slot: number;
  /** Polity vecina → aristas de tierra compartidas (solo > 0). */
  readonly adj: Map<number, number>;
  /** Cambios de slot: pares planos [k, slot, k, slot…] con k creciente. */
  readonly history: number[];
}

const U32 = 0x1_0000_0000;

function assertU32(value: number, what: string): void {
  if (!Number.isInteger(value) || value < 0 || value >= U32) {
    throw new Error(`coloreo político: ${what} = ${value} no es un entero u32`);
  }
}

export class PoliticalColoring {
  /** Provincias (ids 1..provinces). */
  readonly provinces: number;
  /** K. */
  readonly slots: number;
  private readonly landStart: Uint32Array;
  private readonly landNeighbors: Uint32Array;
  private readonly clash: Uint8Array;
  private readonly seedOf: (polity: number) => number;
  private readonly owner: Uint32Array;
  private readonly polities = new Map<number, PolityState>();
  /** Choques que quedaron sin resolver (pares planos a < b): se reintentan en el paso siguiente. */
  private pending: number[] = [];
  /** Pares que ya quedaron pendientes en este paso (no se reintentan hasta el siguiente). */
  private readonly stuck = new Set<string>();
  private k = 0;
  private fallbackCount = 0;
  private unresolvedCount = 0;
  /** Slots bloqueados (scratch de `freeSlot`). */
  private readonly blocked: Uint8Array;

  constructor(options: ColoringOptions) {
    const { graph, clash } = options;
    validateClashMatrix(clash);
    const n = graph.count;
    if (!Number.isInteger(n) || n < 0) throw new Error(`coloreo político: ${n} provincias`);
    if (graph.offsets.length < n + 2) throw new Error('coloreo político: offsets cortos');
    this.provinces = n;
    this.slots = clash.size;
    this.clash = clash.cells;
    this.seedOf = options.seedOf;
    this.blocked = new Uint8Array(clash.size);
    // Grafo de tierra en CSR (los estrechos no cuentan).
    const start = new Uint32Array(n + 2);
    for (let p = 1; p <= n; p++) {
      let degree = 0;
      for (let e = graph.offsets[p] ?? 0; e < (graph.offsets[p + 1] ?? 0); e++) {
        if (graph.kind[e] === graph.landKind) degree++;
      }
      start[p + 1] = (start[p] ?? 0) + degree;
    }
    const neighbors = new Uint32Array(start[n + 1] ?? 0);
    for (let p = 1; p <= n; p++) {
      let at = start[p] ?? 0;
      for (let e = graph.offsets[p] ?? 0; e < (graph.offsets[p + 1] ?? 0); e++) {
        if (graph.kind[e] !== graph.landKind) continue;
        const q = graph.neighbors[e] ?? 0;
        if (q < 1 || q > n || q === p) throw new Error(`coloreo político: arista ${p}–${q}`);
        neighbors[at++] = q;
      }
    }
    this.landStart = start;
    this.landNeighbors = neighbors;
    this.owner = new Uint32Array(n + 1);
    // k = 0: los dueños iniciales, como un paso sin avanzar el contador.
    const initial = options.initialOwner;
    if (initial) {
      const changes: number[] = [];
      for (let p = 1; p <= n; p++) {
        const o = initial[p] ?? 0;
        if (o !== 0) changes.push(p, o);
      }
      this.apply(changes, 0, changes.length >> 1);
    }
  }

  /** Paso actual: años completados (0 = dueños iniciales). */
  get step(): number {
    return this.k;
  }

  /**
   * Avanza un año con los cambios de dueño de ese año: pares planos (provincia, dueño nuevo) en
   * `changes[start .. start + 2·count)`, como la sección de dueños de un delta visual.
   */
  advance(changes: ArrayLike<number>, start = 0, count = (changes.length - start) >> 1): void {
    this.k++;
    this.apply(changes, start, count);
  }

  /** Avanza un año con el array completo de dueños (índice = provincia; 0 = sin dueño). */
  advanceOwners(owner: ArrayLike<number>): void {
    const changes: number[] = [];
    for (let p = 1; p <= this.provinces; p++) {
      const o = owner[p] ?? 0;
      if (o !== this.owner[p]) changes.push(p, o);
    }
    this.advance(changes, 0, changes.length >> 1);
  }

  /** Slot de una polity al final del paso k (NO_SLOT si todavía no había nacido). */
  slotAt(polity: number, k: number): number {
    const h = this.polities.get(polity)?.history;
    if (!h || h.length === 0 || (h[0] ?? 0) > k) return NO_SLOT;
    // Último cambio con paso ≤ k (búsqueda binaria sobre los pares).
    let lo = 0;
    let hi = (h.length >> 1) - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if ((h[mid * 2] ?? 0) <= k) lo = mid;
      else hi = mid - 1;
    }
    return h[lo * 2 + 1] ?? NO_SLOT;
  }

  /** Slot actual de una polity (NO_SLOT si no tiene provincias). */
  currentSlot(polity: number): number {
    const st = this.polities.get(polity);
    return st?.active ? st.slot : NO_SLOT;
  }

  /**
   * Slot de cada provincia en el paso k, dado el array de dueños de ese paso (índice = provincia).
   * NO_SLOT = sin dueño. Rebobinar usa esto: no hay estado que deshacer.
   */
  provinceSlots(owner: ArrayLike<number>, k: number, out?: Uint8Array): Uint8Array {
    const slots = out ?? new Uint8Array(this.provinces + 1);
    slots[0] = NO_SLOT;
    let lastPolity = -1;
    let lastSlot = NO_SLOT;
    for (let p = 1; p <= this.provinces; p++) {
      const o = owner[p] ?? 0;
      if (o === 0) {
        slots[p] = NO_SLOT;
        continue;
      }
      if (o !== lastPolity) {
        lastPolity = o;
        lastSlot = this.slotAt(o, k);
      }
      slots[p] = lastSlot;
    }
    return slots;
  }

  /** Cambios de slot de una polity después de nacer. */
  changesOf(polity: number): number {
    const h = this.polities.get(polity)?.history;
    return h ? Math.max(0, (h.length >> 1) - 1) : 0;
  }

  /** Ids de las polities que tuvieron slot alguna vez, en orden. */
  colored(): number[] {
    const out: number[] = [];
    for (const st of this.polities.values()) if (st.history.length > 0) out.push(st.id);
    return out.sort((a, b) => a - b);
  }

  /**
   * Huella del registro completo de slots (FNV-1a de 32 bits sobre id, paso y slot de cada cambio,
   * por id ascendente; 8 hex): dos coloreos con la misma huella mostraron lo mismo en todos los años.
   */
  fingerprint(): string {
    let h = 0x811c9dc5;
    const mix = (v: number) => {
      for (let b = 0; b < 4; b++) {
        h = Math.imul(h ^ ((v >>> (8 * b)) & 0xff), 0x01000193) >>> 0;
      }
    };
    for (const id of this.colored()) {
      mix(id);
      for (const v of this.polities.get(id)?.history ?? []) mix(v);
    }
    return h.toString(16).padStart(8, '0');
  }

  stats(): ColoringStats {
    let polities = 0;
    let changed = 0;
    let changes = 0;
    let maxChanges = 0;
    for (const st of this.polities.values()) {
      if (st.history.length === 0) continue;
      polities++;
      const c = (st.history.length >> 1) - 1;
      if (c > 0) changed++;
      changes += c;
      maxChanges = Math.max(maxChanges, c);
    }
    return {
      step: this.k,
      polities,
      changed,
      changes,
      maxChanges,
      fallbacks: this.fallbackCount,
      unresolved: this.unresolvedCount,
    };
  }

  private polity(id: number): PolityState {
    let st = this.polities.get(id);
    if (!st) {
      const seed = this.seedOf(id);
      assertU32(seed, `semilla de la polity ${id}`);
      st = {
        id,
        preferred: seed % this.slots,
        provinces: 0,
        active: false,
        slot: -1,
        adj: new Map(),
        history: [],
      };
      this.polities.set(id, st);
    }
    return st;
  }

  /** Suma `delta` aristas de tierra entre a y b; devuelve la cuenta nueva. */
  private link(a: PolityState, b: PolityState, delta: number): number {
    const count = (a.adj.get(b.id) ?? 0) + delta;
    if (count < 0) throw new Error(`coloreo político: aristas negativas ${a.id}–${b.id}`);
    if (count === 0) {
      a.adj.delete(b.id);
      b.adj.delete(a.id);
    } else {
      a.adj.set(b.id, count);
      b.adj.set(a.id, count);
    }
    return count;
  }

  private apply(changes: ArrayLike<number>, start: number, count: number): void {
    const k = this.k;
    const owner = this.owner;
    const retry = this.pending;
    this.pending = [];
    this.stuck.clear();
    /** Polities que ganaron o perdieron provincias: nacen o mueren al final del paso. */
    const touched: number[] = [];
    /** Pares (a < b) que pasaron de 0 a 1 arista este paso: los únicos que pueden chocar. */
    const fresh: number[] = [];
    for (let i = 0; i < count; i++) {
      const p = changes[start + 2 * i] ?? 0;
      const n = changes[start + 2 * i + 1] ?? 0;
      if (!Number.isInteger(p) || p < 1 || p > this.provinces) {
        throw new Error(`coloreo político: provincia ${p} fuera de 1..${this.provinces}`);
      }
      assertU32(n, `dueño de la provincia ${p}`);
      const o = owner[p] ?? 0;
      if (o === n) continue;
      const from = o === 0 ? null : this.polity(o);
      const to = n === 0 ? null : this.polity(n);
      for (let e = this.landStart[p] ?? 0; e < (this.landStart[p + 1] ?? 0); e++) {
        const w = owner[this.landNeighbors[e] ?? 0] ?? 0;
        if (w === 0) continue;
        const other = this.polity(w);
        if (from && w !== o) this.link(from, other, -1);
        if (to && w !== n && this.link(to, other, 1) === 1) {
          fresh.push(n < w ? n : w, n < w ? w : n);
        }
      }
      if (from) {
        from.provinces--;
        if (from.provinces === 0) touched.push(o);
      }
      if (to) {
        if (to.provinces === 0) touched.push(n);
        to.provinces++;
      }
      owner[p] = n;
    }

    // Vida y muerte se deciden con los dueños del final del paso (no con el orden de los cambios):
    // muere la que quedó sin provincias; nace (o vuelve) la que tiene provincias y no tenía slot.
    // Los nacimientos van en orden de id: cada uno ve los slots de los anteriores.
    touched.sort((a, b) => a - b);
    let previous = -1;
    for (const id of touched) {
      if (id === previous) continue;
      previous = id;
      const st = this.polity(id);
      if (st.provinces === 0) st.active = false;
    }
    previous = -1;
    for (const id of touched) {
      if (id === previous) continue;
      previous = id;
      const st = this.polity(id);
      if (st.provinces === 0 || st.active) continue;
      // Una polity que vuelve a tener provincias prefiere el slot que tenía.
      this.place(st, st.slot >= 0 ? st.slot : st.preferred, k);
    }

    // Choques nuevos (y los pendientes del paso anterior), por par (a, b) ascendente.
    const candidates = fresh.concat(retry);
    const order: number[] = [];
    for (let i = 0; i < candidates.length; i += 2) order.push(i);
    order.sort(
      (x, y) =>
        (candidates[x] ?? 0) - (candidates[y] ?? 0) ||
        (candidates[x + 1] ?? 0) - (candidates[y + 1] ?? 0),
    );
    let lastA = -1;
    let lastB = -1;
    for (const i of order) {
      const a = candidates[i] ?? 0;
      const b = candidates[i + 1] ?? 0;
      if (a === lastA && b === lastB) continue;
      lastA = a;
      lastB = b;
      if (this.stuck.has(`${a},${b}`)) continue;
      const pa = this.polities.get(a);
      const pb = this.polities.get(b);
      if (!pa?.active || !pb?.active || !pa.adj.has(b)) continue;
      if (this.clash[pa.slot * this.slots + pb.slot] !== 1) continue;
      // Cambia la más chica; empate: la de id mayor (b, porque a < b).
      const loser = pa.provinces < pb.provinces ? pa : pb;
      this.place(loser, loser.preferred, k);
    }
  }

  /** Primer slot libre (sin choque con ningún vecino activo) en orden cíclico desde `from`; -1 si no hay. */
  private freeSlot(st: PolityState, from: number): number {
    const K = this.slots;
    const blocked = this.blocked;
    blocked.fill(0);
    for (const id of st.adj.keys()) {
      const other = this.polities.get(id);
      if (!other?.active) continue;
      const row = other.slot * K;
      for (let s = 0; s < K; s++) if (this.clash[row + s] === 1) blocked[s] = 1;
    }
    for (let t = 0; t < K; t++) {
      const s = (from + t) % K;
      if (blocked[s] === 0) return s;
    }
    return -1;
  }

  /** Asigna a `st` el primer slot libre desde `from`; sin slot libre, el fallback. */
  private place(st: PolityState, from: number, k: number): void {
    const s = this.freeSlot(st, from);
    if (s >= 0) this.setSlot(st, s, k);
    else this.fallback(st, from, k);
  }

  private setSlot(st: PolityState, s: number, k: number): void {
    st.slot = s;
    st.active = true;
    const h = st.history;
    const n = h.length;
    if (n > 0 && h[n - 1] === s) return;
    if (n > 0 && h[n - 2] === k) {
      // Segundo cambio en el mismo paso: queda el último (y si vuelve al anterior, no hubo cambio).
      if (n >= 4 && h[n - 3] === s) h.length = n - 2;
      else h[n - 1] = s;
      return;
    }
    h.push(k, s);
  }

  /**
   * Sin slot libre para `x`: para cada slot (en orden cíclico desde `from`) prueba recolorear a los
   * vecinos que chocan con él, de más chico a más grande, cada uno a su primer slot libre. Se queda
   * con el slot que obliga a cambiar menos provincias en total (empate: menos vecinos, después el
   * orden). Si ninguno funciona, toma el de menos vecinos en choque y deja el choque pendiente.
   */
  private fallback(x: PolityState, from: number, k: number): void {
    const K = this.slots;
    const neighbors: PolityState[] = [];
    for (const id of [...x.adj.keys()].sort((a, b) => a - b)) {
      const other = this.polities.get(id);
      if (other?.active) neighbors.push(other);
    }
    const xSlot = x.slot;
    const xActive = x.active;
    let best: { slot: number; plan: [PolityState, number][]; cost: number } | null = null;
    let leastSlot = from;
    let leastBlockers = Number.MAX_SAFE_INTEGER;
    for (let t = 0; t < K; t++) {
      const s = (from + t) % K;
      const blockers = neighbors
        .filter((y) => this.clash[s * K + y.slot] === 1)
        .sort((a, b) => a.provinces - b.provinces || a.id - b.id);
      if (blockers.length < leastBlockers) {
        leastBlockers = blockers.length;
        leastSlot = s;
      }
      const saved = blockers.map((y) => y.slot);
      x.slot = s;
      x.active = true;
      const plan: [PolityState, number][] = [];
      let ok = true;
      for (const y of blockers) {
        const free = this.freeSlot(y, y.preferred);
        if (free < 0) {
          ok = false;
          break;
        }
        plan.push([y, free]);
        y.slot = free;
      }
      blockers.forEach((y, i) => {
        y.slot = saved[i] ?? y.slot;
      });
      x.slot = xSlot;
      x.active = xActive;
      if (!ok) continue;
      let cost = 0;
      for (const y of blockers) cost += y.provinces;
      if (!best || cost < best.cost || (cost === best.cost && plan.length < best.plan.length)) {
        best = { slot: s, plan, cost };
      }
    }
    if (best) {
      this.fallbackCount++;
      this.setSlot(x, best.slot, k);
      for (const [y, free] of best.plan) this.setSlot(y, free, k);
      return;
    }
    this.unresolvedCount++;
    this.setSlot(x, leastSlot, k);
    for (const y of neighbors) {
      if (this.clash[leastSlot * K + y.slot] !== 1) continue;
      const a = Math.min(x.id, y.id);
      const b = Math.max(x.id, y.id);
      this.pending.push(a, b);
      this.stuck.add(`${a},${b}`);
    }
  }
}
