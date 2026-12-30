// Lo que comparten las partes de una ficha: la sesión, la fecha (k) y si se está en el inspector o
// en la página.
import { createContext, useContext } from 'react';
import type { LiveSession } from '../live/live-session';

export type Density = 'panel' | 'page';

export interface EntityScope {
  readonly session: LiveSession;
  /** Estado mostrado: la fecha de la ficha. */
  readonly k: number;
  readonly density: Density;
}

const Context = createContext<EntityScope | null>(null);

export const EntityScopeProvider = Context.Provider;

export function useEntityScope(): EntityScope {
  const scope = useContext(Context);
  if (!scope) throw new Error('ficha: falta EntityScopeProvider');
  return scope;
}
