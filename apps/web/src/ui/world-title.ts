// Cómo se nombra un mundo en toda la app: su semilla y, en tono menor, tamaño y tipo de mapa.
import type { WorldParams } from '@ws/worldgen';
import type { TFunction } from 'i18next';

export function worldTitle(
  t: TFunction,
  params: WorldParams,
): { readonly name: string; readonly details: readonly string[] } {
  return {
    name: t('ui.world.seed', { seed: params.seed }),
    details: [
      t(`content.worldSize.${params.size}` as 'content.worldSize.medium'),
      t(`content.mapType.${params.mapType}` as 'content.mapType.continents'),
    ],
  };
}
