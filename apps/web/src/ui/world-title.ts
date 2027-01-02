// Cómo se nombra un mundo en toda la app: su semilla y, en tono menor, tamaño y tipo de mapa. La
// edad y el clima, solo si no son los de siempre.
import { DEFAULT_PARAMS, type WorldParams } from '@ws/worldgen';
import type { i18n as I18n, TFunction } from 'i18next';
import { ageText, rainfallText, temperatureText } from './param-text';

export function worldTitle(
  t: TFunction,
  i18n: I18n,
  params: WorldParams,
): { readonly name: string; readonly details: readonly string[] } {
  const { worldAge, temperature, rainfall } = params;
  return {
    name: t('ui.world.seed', { seed: params.seed }),
    details: [
      t(`content.worldSize.${params.size}` as 'content.worldSize.medium'),
      t(`content.mapType.${params.mapType}` as 'content.mapType.continents'),
      ...(worldAge === DEFAULT_PARAMS.worldAge
        ? []
        : [t('ui.world.age', { age: ageText(t, worldAge) })]),
      ...(temperature === DEFAULT_PARAMS.temperature
        ? []
        : [temperatureText(t, i18n, temperature)]),
      ...(rainfall === DEFAULT_PARAMS.rainfall
        ? []
        : [t('ui.world.rainfall', { value: rainfallText(t, i18n, rainfall) })]),
    ],
  };
}
