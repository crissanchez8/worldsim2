// Matriz de choques de la paleta política (P2.4, D63): dos slots "chocan" si sus colores no se
// distinguen bien en la visión normal o en alguna de las 3 simulaciones de daltonismo. El algoritmo
// la recibe como dato; la arma `buildClashPairs` (solo desarrollo y tests, con culori) desde la
// lista de colores, y la paleta guarda los pares ya calculados.

/** K×K por filas: `cells[i * size + j] === 1` = los slots i y j chocan. La diagonal siempre choca. */
export interface ClashMatrix {
  /** K: cantidad de slots (colores) de la paleta. */
  readonly size: number;
  readonly cells: Uint8Array;
}

/** Matriz desde los pares que chocan (además de la diagonal). Valida índices y simetría. */
export function clashMatrix(
  size: number,
  pairs: readonly (readonly [number, number])[],
): ClashMatrix {
  if (!Number.isInteger(size) || size < 2 || size > 254) {
    throw new Error(`paleta política: K = ${size} fuera de 2..254`);
  }
  const cells = new Uint8Array(size * size);
  for (let i = 0; i < size; i++) cells[i * size + i] = 1;
  for (const [a, b] of pairs) {
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0 || a >= size || b >= size) {
      throw new Error(`paleta política: par en choque fuera de rango (${a}, ${b})`);
    }
    cells[a * size + b] = 1;
    cells[b * size + a] = 1;
  }
  return { size, cells };
}

/** Comprueba que una matriz dada sea cuadrada, simétrica y con la diagonal en 1. */
export function validateClashMatrix(m: ClashMatrix): void {
  const k = m.size;
  if (m.cells.length !== k * k) throw new Error('paleta política: la matriz no es K×K');
  for (let i = 0; i < k; i++) {
    if (m.cells[i * k + i] !== 1) throw new Error(`paleta política: el slot ${i} no choca consigo`);
    for (let j = i + 1; j < k; j++) {
      if (m.cells[i * k + j] !== m.cells[j * k + i]) {
        throw new Error(`paleta política: matriz no simétrica en (${i}, ${j})`);
      }
    }
  }
}

/** Pares (i < j) que chocan fuera de la diagonal, en orden. */
export function clashPairsOf(m: ClashMatrix): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < m.size; i++) {
    for (let j = i + 1; j < m.size; j++) if (m.cells[i * m.size + j] === 1) out.push([i, j]);
  }
  return out;
}
