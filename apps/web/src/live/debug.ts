// Asa de prueba de la vista en vivo (`window.__live`): la usan el E2E de guardar y continuar y
// las mediciones. No es UI: no lleva textos.
import { NO_LEVEL } from '@ws/history';
import { politicalColors } from '../map/colors';
import type { PoliticalReport } from '../map/political';
import type { SavedWorld, WorldStore } from '../storage/world-store';
import type { Speed } from './config';
import type { LiveSession, LiveStatus } from './live-session';
import { saveLive } from './save';
import { eraBands, type EraBand, type Marker } from './timeline';

export interface LiveDebug {
  status(): LiveStatus | null;
  setSpeed(speed: Speed): void;
  scrub(k: number): void;
  /** Lo que muestra el mapa en k: provincias con dueño, polities y asentamientos (count). */
  frame(k: number): { owned: number; polities: number; settlements: number } | null;
  /** Datos crudos del marco k (maquetas de P2.2): dueño y nivel por provincia y capitales. */
  frameData(k: number): {
    owner: number[];
    level: number[];
    capitals: [number, number][];
  } | null;
  /** Nombres del registro (maquetas de P2.2): polities y asentamientos con su provincia. */
  names(): { polities: [number, string][]; settlements: [number, string, number][] };
  /** Bandas de eras y marcadores de la línea de tiempo hasta k (maquetas de P2.2). */
  timeline(k: number): { bands: EraBand[]; markers: readonly Marker[] };
  /** Hash del estado completo exacto en k (keyframe + re-simulación en el Worker). */
  hash(k: number): Promise<string>;
  /**
   * Color político (P2.4): estadísticas del coloreo, pares de provincias vecinas con colores en
   * choque en k (fuerza bruta; tiene que ser 0) y costo medio de rebobinar a un año al azar sin
   * contar el marco visual (slots + colores, ms).
   */
  political(
    k?: number,
  ): (PoliticalReport & { k: number; clashes: number; rewindMs: number }) | null;
  /** Guarda en el store del navegador y devuelve el id. */
  save(): Promise<number>;
  saves(): Promise<SavedWorld[]>;
  remove(id: number): Promise<void>;
}

declare global {
  interface Window {
    __live?: LiveDebug;
  }
}

export function liveDebug(
  session: LiveSession,
  store: WorldStore,
  status: () => LiveStatus | null,
): LiveDebug {
  return {
    status,
    setSpeed: (speed) => {
      session.setSpeed(speed);
    },
    scrub: (k) => {
      session.scrub(k);
    },
    frame: (k) => {
      const f = session.history?.frameAtIndex(k);
      if (!f) return null;
      let owned = 0;
      let settlements = 0;
      for (let p = 1; p < f.owner.length; p++) {
        if ((f.owner[p] ?? 0) !== 0) owned++;
        if ((f.level[p] ?? NO_LEVEL) !== NO_LEVEL) settlements++;
      }
      return { owned, polities: f.capitals.size, settlements };
    },
    frameData: (k) => {
      const f = session.history?.frameAtIndex(k);
      if (!f) return null;
      return { owner: [...f.owner], level: [...f.level], capitals: [...f.capitals] };
    },
    names: () => ({
      polities: [...session.registry.polities].map(([id, r]) => [id, r.name]),
      settlements: [...session.registry.settlements].map(([id, r]) => [id, r.name, r.province]),
    }),
    timeline: (k) => ({
      bands: eraBands(session.history?.data.aggregates.era ?? [], k),
      markers: session.markers.visible(k),
    }),
    hash: async (k) => (await session.fullState(k)).hash,
    political: (k) => {
      const track = session.political;
      const history = session.history;
      if (!track || !history) return null;
      const at = Math.min(k ?? track.step, track.step);
      const owner = history.frameAtIndex(at).owner;
      // Rebobinar: 50 años repartidos en lo coloreado, con sus dueños ya armados.
      const samples = Array.from({ length: 50 }, (_, i) => {
        const kk = Math.floor(((i + 0.5) * track.step) / 50);
        return { kk, owner: history.frameAtIndex(kk).owner };
      });
      const t0 = performance.now();
      for (const s of samples) politicalColors(track.slotsAt(s.owner, s.kk), s.owner.length - 1);
      const rewindMs = (performance.now() - t0) / samples.length;
      return { ...track.report(), k: at, clashes: track.clashesAt(owner, at), rewindMs };
    },
    save: async () => (await saveLive(session, store)).id,
    saves: () => store.list(),
    remove: (id) => store.remove(id),
  };
}
