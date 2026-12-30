// Marcadores del mapa (datos puros): asentamientos, capitales y batallas, con los símbolos del
// Design System. La capa instanciada (`MarkerLayer`) los dibuja como figuras planas de tamaño fijo.
import { CAPITAL_BANDS, SETTLEMENT_BANDS } from '@ws/ui/tokens';

export interface SettlementMarker {
  /** Posición en celdas del ráster (x con wrap; se aceptan fracciones). */
  readonly x: number;
  readonly y: number;
  /** Nivel 0 (aldea) … 4 (metrópolis): índice de `SettlementLevels`. */
  readonly level: number;
  /** La capital de un estado lleva su propio símbolo y se ve a cualquier distancia. */
  readonly capital: boolean;
}

export interface BattleMarker {
  readonly x: number;
  readonly y: number;
  /** 1 = de este año, 0 = vieja (se desvanece). */
  readonly recency: number;
}

/** Floats por instancia: x, z, rango, opacidad · radios core, inner, ring, outer (px). */
export const MARKER_FLOATS = 8;

const TOP_LEVEL = SETTLEMENT_BANDS.length - 1;
/** Rango de la capital: más alto que cualquier nivel, así el zoom nunca la esconde. */
export const CAPITAL_RANK = SETTLEMENT_BANDS.length;
/** Opacidad de una batalla que está por salir del mapa (fraction). */
const OLD_BATTLE_OPACITY = 0.35;

export function settlementInstances(markers: readonly SettlementMarker[]): Float32Array {
  const out = new Float32Array(markers.length * MARKER_FLOATS);
  markers.forEach((m, i) => {
    const level = Math.min(TOP_LEVEL, Math.max(0, Math.round(m.level)));
    const b = m.capital ? CAPITAL_BANDS : (SETTLEMENT_BANDS[level] ?? CAPITAL_BANDS);
    out.set(
      [m.x, m.y, m.capital ? CAPITAL_RANK : level, 1, b.core, b.inner, b.ring, b.outer],
      i * MARKER_FLOATS,
    );
  });
  return out;
}

export function battleInstances(markers: readonly BattleMarker[]): Float32Array {
  const out = new Float32Array(markers.length * MARKER_FLOATS);
  markers.forEach((m, i) => {
    const t = Math.min(1, Math.max(0, m.recency));
    out.set([m.x, m.y, 0, OLD_BATTLE_OPACITY + (1 - OLD_BATTLE_OPACITY) * t], i * MARKER_FLOATS);
  });
  return out;
}
