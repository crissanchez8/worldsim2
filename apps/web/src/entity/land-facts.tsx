// La tierra de una provincia (P3.6–P3.8, D82): paisaje, suelo, materiales, yacimientos y especies.
// No cambia con el tiempo; se muestra para poder revisarla antes de que la economía la use.
import { Biomes, Resources, Soils, WildSpecies } from '@ws/content';
import { formatNumber } from '@ws/i18n';
import { InlineList } from '@ws/ui/components';
import { speciesIn, type WorldStatic } from '@ws/worldgen';
import type { i18n as I18n, TFunction } from 'i18next';
import type { FactRow } from './fact-row';
import { formatCompact } from './format';
import { placeName } from '../map/place-name';
import { depthOf, resourcesOf } from './land';

export function landRows(
  t: TFunction,
  i18n: I18n,
  world: WorldStatic,
  province: number,
): readonly FactRow[] {
  const p = world.provinces;
  const percent = (fraction: number | undefined) =>
    t('ui.inspector.percent', { value: formatNumber(i18n, Math.round((fraction ?? 0) * 100)) });
  const resource = (index: number) =>
    t(`content.resource.${Resources.at(index).key}` as 'content.resource.copper');
  const deposits = resourcesOf(world.deposits, province);
  const species = speciesIn(p.wildSpecies[province] ?? 0);
  const none = t('ui.inspector.none');
  return [
    {
      key: 'landscape',
      value: t(
        `content.biome.${Biomes.at(p.dominantBiome[province] ?? 0).key}` as 'content.biome.taiga',
      ),
      note: t('ui.inspector.climate', {
        celsius: formatNumber(i18n, Math.round(p.meanTemperature[province] ?? 0)),
        rain: formatNumber(i18n, Math.round(p.meanPrecipitation[province] ?? 0)),
      }),
    },
    {
      key: 'river',
      value: p.river[province] ? placeName(t, world, p.river[province] ?? 0) : none,
    },
    {
      key: 'soil',
      value: t(`content.soil.${Soils.at(p.soil[province] ?? 0).key}` as 'content.soil.loess'),
      note: t('ui.inspector.farmland', {
        fertility: percent(p.fertility[province]),
        arable: percent(p.arableFraction[province]),
      }),
    },
    {
      key: 'materials',
      value: (
        <InlineList>
          {(
            [
              ['stone', p.stone],
              ['clay', p.clay],
              ['timber', p.woodland],
            ] as const
          ).map(([key, share]) => (
            <span key={key}>
              {t('ui.inspector.material', {
                resource: resource(Resources.indexOf(key)),
                share: percent(share[province]),
              })}
            </span>
          ))}
        </InlineList>
      ),
    },
    {
      key: 'deposits',
      value:
        deposits.length === 0 ? (
          none
        ) : (
          <InlineList>
            {deposits.map((d) => (
              <span key={d.resource}>
                {t('ui.inspector.deposit', {
                  resource: resource(d.resource),
                  tons: formatCompact(i18n, d.tons),
                  depth: t(`ui.inspector.depth.${depthOf(d.accessibility)}`),
                })}
              </span>
            ))}
          </InlineList>
        ),
    },
    {
      key: 'species',
      value:
        species.length === 0 ? (
          none
        ) : (
          <InlineList>
            {species.map((s) => (
              <span key={s}>
                {t(`content.wildSpecies.${WildSpecies.at(s).key}` as 'content.wildSpecies.wheat')}
              </span>
            ))}
          </InlineList>
        ),
    },
  ];
}
