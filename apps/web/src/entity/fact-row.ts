// Una fila de datos de una ficha: la comparten la ficha y sus partes.
import type { ReactNode } from 'react';

export interface FactRow {
  /** Clave de `ui.inspector.*`: también es el rótulo. */
  readonly key: string;
  readonly value: ReactNode;
  readonly note?: ReactNode;
}
