// URL de un mundo (P1.6; P1.7 le suma la versión del motor): los parámetros del worldgen y, si se
// continúa un mundo guardado, su id.
import { ENGINE_VERSION } from '@ws/core';
import { DEFAULT_PARAMS, type WorldParams } from '@ws/worldgen';

const OPTIONAL = [
  ['age', 'worldAge'],
  ['temp', 'temperature'],
  ['rain', 'rainfall'],
] as const;

export function worldSearch(params: WorldParams, load?: number): string {
  const q = new URLSearchParams({
    seed: String(params.seed),
    size: params.size,
    map: params.mapType,
    land: String(params.landFraction),
  });
  // La edad y el clima van solo si no son los de siempre: los links comunes quedan cortos.
  for (const [key, param] of OPTIONAL) {
    if (params[param] !== DEFAULT_PARAMS[param]) q.set(key, String(params[param]));
  }
  if (load !== undefined) q.set('load', String(load));
  return `?${q.toString()}`;
}

/**
 * Link para compartir (P1.7): el mundo y la versión del motor (otra versión no garantiza el mismo
 * mundo). Abrirlo regenera el mundo y simula la historia a máx. antes de reproducirla.
 */
export function shareUrl(origin: string, params: WorldParams): string {
  return `${origin}/mundo${worldSearch(params)}&v=${encodeURIComponent(ENGINE_VERSION)}`;
}

/** Identidad del mundo abierto: si cambia, se regenera y se arranca otra simulación. */
export function worldKey(params: WorldParams, load: number | null): string {
  return worldSearch(params, load ?? undefined);
}
