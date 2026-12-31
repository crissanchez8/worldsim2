// Nombre visible de un lugar del mapa (D80): el nombre propio es igual en todos los idiomas y el tipo
// se traduce ("mar Aru", "Aru Sea").
import { PLACE_KINDS, type WorldStatic } from '@ws/worldgen';
import type { TFunction } from 'i18next';

export function placeName(t: TFunction, world: Pick<WorldStatic, 'places'>, place: number): string {
  const { name, kind } = world.places;
  const key = PLACE_KINDS[kind[place] ?? 0] ?? 'ocean';
  return place === 0 ? t('map.hover.ocean') : t(`map.place.${key}`, { name: name[place] ?? '' });
}
