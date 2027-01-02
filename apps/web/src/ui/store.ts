// Estado de UI (P1.6, zustand, D54): el mundo abierto, sus sesiones (mapa y simulación), el estado
// de la reproducción para React y la selección del inspector con sus migas. No es estado del motor.
import type { WorldgenStage, WorldProblem, WorldStatic } from '@ws/worldgen';
import { create } from 'zustand';
import type { LiveSession, LiveStatus } from '../live/live-session';
import type { ColorMode } from '../map/colors';
import type { MapSession } from '../map/map-session';
import type { SavedWorld } from '../storage/world-store';
import type { EntityRef } from '../worker/sim-protocol';

export type Boot =
  | {
      readonly kind: 'generating';
      readonly stage: WorldgenStage;
      readonly index: number;
      readonly total: number;
    }
  | { readonly kind: 'map' }
  | { readonly kind: 'ready' }
  /** El motor rechazó el planeta (P3.11). */
  | { readonly kind: 'rejected'; readonly problem: WorldProblem }
  /** El mundo guardado es de otra versión del motor: no se puede abrir (D82). */
  | { readonly kind: 'outdated'; readonly saved: SavedWorld }
  | { readonly kind: 'error'; readonly message: string };

/** Lo que se le avisa a la persona (se traduce al mostrarlo). */
export type Problem =
  | { readonly key: 'live.status.error' | 'live.saves.error'; readonly message: string }
  | { readonly key: 'live.saves.notFound'; readonly id: number };

/** Migas del inspector (cuántas entidades atrás se puede volver). */
const MAX_TRAIL = 20;

export interface UiState {
  readonly boot: Boot;
  readonly world: WorldStatic | null;
  readonly session: LiveSession | null;
  readonly map: MapSession | null;
  readonly status: LiveStatus | null;
  readonly problem: Problem | null;
  /** El mapa terminó de prepararse (la simulación puede ir antes). */
  readonly mapReady: boolean;
  /** Falló el mapa (no el mundo): la simulación y la UI siguen. */
  readonly mapError: string | null;
  /** Versión del motor de un link compartido (`?v=`), si el mundo se abrió desde uno. */
  readonly linkVersion: string | null;
  readonly selected: EntityRef | null;
  readonly trail: readonly EntityRef[];
  /** Mundo ya generado en "Crear" para la URL `key` (la vista en vivo no lo regenera). */
  readonly pending: { readonly key: string; readonly world: WorldStatic } | null;
  readonly colorMode: ColorMode;
  /** Riel de modos de mapa desplegado. */
  readonly railOpen: boolean;
  readonly helpOpen: boolean;
  readonly patch: (partial: Partial<Omit<UiState, 'patch' | 'select' | 'back'>>) => void;
  /** Selecciona una entidad (la anterior queda en las migas); null cierra el inspector. */
  readonly select: (ref: EntityRef | null) => void;
  readonly back: () => void;
}

export const useUi = create<UiState>()((set, get) => ({
  boot: { kind: 'map' },
  world: null,
  session: null,
  map: null,
  status: null,
  problem: null,
  mapReady: false,
  mapError: null,
  linkVersion: null,
  selected: null,
  trail: [],
  pending: null,
  colorMode: 'political',
  railOpen: true,
  helpOpen: false,
  patch: (partial) => {
    set(partial);
  },
  select: (ref) => {
    const { selected, trail } = get();
    if (ref === null) {
      set({ selected: null, trail: [] });
      return;
    }
    if (selected?.kind === ref.kind && selected.id === ref.id) return;
    set({ selected: ref, trail: selected ? [...trail, selected].slice(-MAX_TRAIL) : trail });
  },
  back: () => {
    const { trail } = get();
    const previous = trail.at(-1) ?? null;
    set({ selected: previous, trail: trail.slice(0, -1) });
  },
}));

/** Cambia el modo de mapa: lo dibujado y lo que muestran el riel y la leyenda. */
export function setMapMode(mode: ColorMode): void {
  const { map, patch } = useUi.getState();
  map?.setColorMode(mode);
  patch({ colorMode: mode });
}
