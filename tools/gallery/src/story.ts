import type { ReactNode } from 'react';

/** Una página de la galería: un componente (o familia) con todos sus estados. */
export interface StoryPage {
  readonly id: string;
  readonly group: 'Fundamentos' | 'Componentes' | 'Datos y dominio' | 'Pantallas';
  readonly title: string;
  /** Cuándo usarlo y cuándo no. */
  readonly note: string;
  /** Ocupa toda la ventana, sin la cáscara de la galería. */
  readonly full?: ReactNode;
  readonly stories?: readonly { readonly name: string; readonly view: ReactNode }[];
}

const modules = import.meta.glob<{ default: StoryPage | readonly StoryPage[] }>(
  './stories/*.stories.tsx',
  { eager: true },
);

export const GROUPS = ['Fundamentos', 'Componentes', 'Datos y dominio', 'Pantallas'] as const;
export const PAGES: readonly StoryPage[] = Object.keys(modules)
  .sort()
  .flatMap((path) => modules[path]?.default ?? []);
