// Nombre visible de un lugar del mapa (D80): el nombre propio es igual en todos los idiomas y el tipo
// se traduce ("mar Aru", "Aru Sea").
import { PLACE_KINDS, type WorldStatic } from '@ws/worldgen';
import type { TFunction } from 'i18next';
import type { LabelNames } from '../labels/layout';
import type { LiveSession } from '../live/live-session';

export function placeName(t: TFunction, world: Pick<WorldStatic, 'places'>, place: number): string {
  const { name, kind } = world.places;
  const key = PLACE_KINDS[kind[place] ?? 0] ?? 'ocean';
  return place === 0 ? t('map.hover.ocean') : t(`map.place.${key}`, { name: name[place] ?? '' });
}

/**
 * Nombres de los rótulos. Las cordilleras y los ríos van sin el tipo: lo dicen el relieve y el cauce.
 * Los estados y las ciudades salen del registro, que llega de a poco.
 */
export function mapNames(
  t: TFunction,
  world: Pick<WorldStatic, 'places'>,
  session: LiveSession | null,
): LabelNames {
  const { name, kind } = world.places;
  let towns = new Map<number, string>();
  let version = -1;
  return {
    place: (id) => {
      const key = PLACE_KINDS[kind[id] ?? 0];
      return key === 'range' || key === 'river' ? (name[id] ?? '') : placeName(t, world, id);
    },
    polity: (id) => session?.registry.polities.get(id)?.name,
    town: (province) => {
      const registry = session?.registry;
      if (registry && registry.version !== version) {
        version = registry.version;
        towns = new Map([...registry.settlements.values()].map((s) => [s.province, s.name]));
      }
      return towns.get(province);
    },
  };
}
