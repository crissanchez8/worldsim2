// Riel de la vista en vivo: modos de mapa y la leyenda de lo que se está viendo.
import { Biomes, SettlementLevels } from '@ws/content';
import { ColorSwatch, Legend, MapModeSwitcher } from '@ws/ui/components';
import { MapSymbol, SETTLEMENT_SYMBOLS } from '@ws/ui/icons';
import { BIOME_COLOR, POLITICAL_PALETTE } from '@ws/ui/tokens';
import { useTranslation } from 'react-i18next';
import { COLOR_MODES } from '../map/colors';
import { setMapMode, useUi } from '../ui/store';

/** Cuatro colores de muestra: alcanza para decir "cada uno el suyo". */
const SAMPLE = POLITICAL_PALETTE.colors.slice(5, 9);

export function MapRail() {
  const { t } = useTranslation();
  const mode = useUi((s) => s.colorMode);
  const fill = () => {
    switch (mode) {
      case 'political':
        return [
          {
            key: 'state',
            label: t('ui.rail.legendPolity'),
            swatch: <ColorSwatch colors={SAMPLE} />,
          },
        ];
      case 'id':
        return [
          {
            key: 'province',
            label: t('ui.rail.legendProvince'),
            swatch: <ColorSwatch colors={SAMPLE} />,
          },
        ];
      case 'biome':
        return Biomes.rows.map(({ key }) => ({
          key,
          label: t(`content.biome.${key}` as 'content.biome.grassland'),
          swatch: <ColorSwatch colors={[BIOME_COLOR[key as keyof typeof BIOME_COLOR]]} />,
        }));
      case 'none':
        return [];
    }
  };
  return (
    <>
      <MapModeSwitcher
        label={t('ui.rail.mapMode')}
        value={mode}
        onChange={setMapMode}
        groups={[
          {
            key: 'all',
            modes: COLOR_MODES.map((value) => ({ value, label: t(`map.colors.${value}`) })),
          },
        ]}
      />
      <Legend
        items={[
          ...fill(),
          {
            key: 'capital',
            label: t('ui.rail.capital'),
            swatch: <MapSymbol name="capital" />,
          },
          ...SettlementLevels.rows
            .map(({ key }, level) => ({
              key,
              label: t(`content.settlementLevel.${key}` as 'content.settlementLevel.village'),
              swatch: <MapSymbol name={SETTLEMENT_SYMBOLS[level] ?? 'village'} />,
            }))
            .reverse(),
          {
            key: 'battle',
            label: t('ui.rail.battle'),
            swatch: <MapSymbol name="battle" />,
          },
        ]}
      />
    </>
  );
}
