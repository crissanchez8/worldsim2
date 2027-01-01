// Leyendas de lo que pintan el mapa y la génesis: los mismos colores y los mismos valores.
import { Biomes } from '@ws/content';
import { formatNumber } from '@ws/i18n';
import { ColorSwatch, Legend, RampLegend } from '@ws/ui/components';
import { BIOME_COLOR, MAP, RAMP } from '@ws/ui/tokens';
import { useTranslation } from 'react-i18next';
import { FERTILITY_FULL, RAIN_FULL_MM } from '../map/scales';

const SCALES = {
  height: { colors: MAP.land.map(([, color]) => color), full: MAP.land.at(-1)?.[0] ?? 0 },
  rain: { colors: RAMP.quantity, full: RAIN_FULL_MM },
  fertility: { colors: RAMP.value, full: FERTILITY_FULL * 100 },
} as const;

export function ScaleLegend({ scale }: { readonly scale: keyof typeof SCALES }) {
  const { t, i18n } = useTranslation();
  const { colors, full } = SCALES[scale];
  return (
    <RampLegend
      title={t(`ui.legend.${scale}`)}
      colors={colors}
      ticks={['0', t('ui.legend.orMore', { value: formatNumber(i18n, full) })]}
    />
  );
}

export function useBiomeItems() {
  const { t } = useTranslation();
  return Biomes.rows.map(({ key }) => ({
    key,
    label: t(`content.biome.${key}` as 'content.biome.grassland'),
    swatch: <ColorSwatch colors={[BIOME_COLOR[key as keyof typeof BIOME_COLOR]]} />,
  }));
}

export function BiomeLegend() {
  return <Legend items={useBiomeItems()} />;
}

/** Bordes de placa: los mismos extremos de la rampa divergente con los que se dibujan. */
export function PlateLegend() {
  const { t } = useTranslation();
  return (
    <Legend
      items={[
        {
          key: 'in',
          label: t('ui.legend.platesIn'),
          swatch: <ColorSwatch colors={[RAMP.diverging[7]]} />,
        },
        {
          key: 'out',
          label: t('ui.legend.platesOut'),
          swatch: <ColorSwatch colors={[RAMP.diverging[1]]} />,
        },
      ]}
    />
  );
}
