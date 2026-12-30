// Emblema de una polity (P2.5, Emblem v1): bandera 3:2 determinista por `colorSeed`. Puro: la misma
// semilla da la misma bandera en cualquier navegador (aritmética entera). Las casas lo usan en P7.

/** Colores de tela, en dos grupos: uno oscuro siempre linda con uno claro (se lee a 20 px). */
export const EMBLEM_DARK = [
  '#a3262b',
  '#1c4a80',
  '#23663f',
  '#2a2a2a',
  '#6a2c6e',
  '#8a4513',
] as const;
export const EMBLEM_LIGHT = ['#f6f5f1', '#e2b33a', '#a9cbe3', '#cfd9b4'] as const;

export const EMBLEM_PATTERNS = [
  'bands',
  'pales',
  'cross',
  'saltire',
  'canton',
  'hoist',
  'disc',
  'bend',
  'border',
  'lozenge',
] as const;
export type EmblemPattern = (typeof EMBLEM_PATTERNS)[number];

export interface EmblemDesign {
  readonly pattern: EmblemPattern;
  /** Campo y figura: uno oscuro y uno claro. */
  readonly field: string;
  readonly charge: string;
  /** Segundo tono del mismo grupo que el campo, distinto de él. */
  readonly accent: string;
}

/** Mezcla de enteros de 32 bits (avalancha): semillas vecinas dan diseños sin relación. */
function mix(seed: number): number {
  let h = seed >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return (h ^ (h >>> 16)) >>> 0;
}

export function emblemDesign(seed: number): EmblemDesign {
  let state = seed >>> 0;
  const pick = <T>(list: readonly T[]): T => {
    state = mix((state + 0x9e3779b9) >>> 0);
    const item = list[state % list.length];
    if (item === undefined) throw new Error('emblema: lista vacía');
    return item;
  };
  const pattern = pick(EMBLEM_PATTERNS);
  const darkField = pick([true, true, false]);
  const [fields, charges] = darkField ? [EMBLEM_DARK, EMBLEM_LIGHT] : [EMBLEM_LIGHT, EMBLEM_DARK];
  const field = pick<string>(fields);
  const charge = pick<string>(charges);
  const accent = pick<string>((fields as readonly string[]).filter((c) => c !== field));
  return { pattern, field, charge, accent };
}
