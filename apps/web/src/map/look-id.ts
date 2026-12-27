// Ids de los estilos del mapa, en un módulo propio: los lee la pantalla de entrada (params.ts) y no
// debe arrastrar los tokens del mapa a la primera carga (L-027).
export const LOOK_IDS = ['p1', 'suizo'] as const;
export type LookId = (typeof LOOK_IDS)[number];

export function isLookId(value: string): value is LookId {
  return (LOOK_IDS as readonly string[]).includes(value);
}
