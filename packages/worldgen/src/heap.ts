// Montículo binario mínimo con arrays tipados (Dijkstra, relleno de depresiones). Clave f64 y, a
// igual clave, el ítem menor primero: el orden de salida es total y no depende de la historia de
// inserciones (determinismo).

export class MinHeap {
  private keys: Float64Array;
  private items: Int32Array;
  private length = 0;

  constructor(capacity = 1024) {
    this.keys = new Float64Array(Math.max(1, capacity));
    this.items = new Int32Array(Math.max(1, capacity));
  }

  get size(): number {
    return this.length;
  }

  push(item: number, key: number): void {
    if (this.length === this.keys.length) {
      // Crecer en una sentencia aparte y recién después escribir (L-007).
      const keys = new Float64Array(this.keys.length * 2);
      keys.set(this.keys);
      const items = new Int32Array(this.items.length * 2);
      items.set(this.items);
      this.keys = keys;
      this.items = items;
    }
    // El hueco sube hasta su lugar y recién ahí se escribe.
    const { keys: k, items: it } = this;
    let i = this.length++;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      const pk = k[parent] ?? 0;
      const pi = it[parent] ?? 0;
      if (pk < key || (pk === key && pi <= item)) break;
      k[i] = pk;
      it[i] = pi;
      i = parent;
    }
    k[i] = key;
    it[i] = item;
  }

  /** Clave del mínimo (antes de `pop`). */
  peekKey(): number {
    return this.keys[0] ?? 0;
  }

  /** Saca el ítem de menor clave. Falla si está vacío. */
  pop(): number {
    if (this.length === 0) throw new Error('MinHeap vacío');
    const { keys, items } = this;
    const top = items[0] ?? 0;
    const n = --this.length;
    if (n === 0) return top;
    // El último ocupa el hueco que baja por el hijo menor.
    const key = keys[n] ?? 0;
    const item = items[n] ?? 0;
    let i = 0;
    for (;;) {
      let child = 2 * i + 1;
      if (child >= n) break;
      let ck = keys[child] ?? 0;
      let ci = items[child] ?? 0;
      if (child + 1 < n) {
        const rk = keys[child + 1] ?? 0;
        const ri = items[child + 1] ?? 0;
        if (rk < ck || (rk === ck && ri < ci)) {
          child++;
          ck = rk;
          ci = ri;
        }
      }
      if (key < ck || (key === ck && item <= ci)) break;
      keys[i] = ck;
      items[i] = ci;
      i = child;
    }
    keys[i] = key;
    items[i] = item;
    return top;
  }
}
