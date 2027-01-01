// Riel de la vista en vivo: modos de mapa y la leyenda de lo que se está viendo.
import { SettlementLevels } from '@ws/content';
import { ColorSwatch, Legend, MapModeSwitcher } from '@ws/ui/components';
import { MapSymbol, SETTLEMENT_SYMBOLS } from '@ws/ui/icons';
import { POLITICAL_PALETTE } from '@ws/ui/tokens';
import { useTranslation } from 'react-i18next';
import { COLOR_MODES } from '../map/colors';
import { SEMANTIC_ZOOM } from '../map/config';
import { BiomeLegend, ScaleLegend } from '../ui/legends';
import { setMapMode, useUi } from '../ui/store';

/** Cuatro colores de muestra: alcanza para decir "cada uno el suyo". */
const SAMPLE = POLITICAL_PALETTE.colors.slice(5, 9);

export function MapRail() {
  const { t } = useTranslation();
  const mode = useUi((s) => s.colorMode);
  const political = mode === 'political';
  /** Los modos físicos muestran solo ciudades, y de cerca. */
  const least = political ? 0 : SEMANTIC_ZOOM.physicalSettlements.level;
  const settlements = SettlementLevels.rows
    .map(({ key }, level) => ({
      key,
      level,
      label: t(`content.settlementLevel.${key}` as 'content.settlementLevel.village'),
      swatch: <MapSymbol name={SETTLEMENT_SYMBOLS[level] ?? 'village'} />,
    }))
    .filter(({ level }) => level >= least)
    .reverse();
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
      {(mode === 'terrain' || mode === 'biome') && <BiomeLegend />}
      {mode === 'relief' && <ScaleLegend scale="height" />}
      {mode === 'fertility' && <ScaleLegend scale="fertility" />}
      <Legend
        items={
          political
            ? [
                {
                  key: 'state',
                  label: t('ui.rail.legendPolity'),
                  swatch: <ColorSwatch colors={SAMPLE} />,
                },
                {
                  key: 'capital',
                  label: t('ui.rail.capital'),
                  swatch: <MapSymbol name="capital" />,
                },
                ...settlements,
                {
                  key: 'battle',
                  label: t('ui.rail.battle'),
                  swatch: <MapSymbol name="battle" />,
                },
              ]
            : settlements
        }
      />
    </>
  );
}
