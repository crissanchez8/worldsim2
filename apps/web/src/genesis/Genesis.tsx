// La génesis en "Crear" (P3.12, D81, D101): el planeta mientras se forma y qué está pasando.
import { formatNumber } from '@ws/i18n';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { createMeasure, drawLabels, loadLabelFonts } from '../labels/draw';
import { BiomeLegend, PlateLegend, ScaleLegend } from '../ui/legends';
import type { GenesisAct, GenesisNames } from './frames';
import css from './genesis.module.css';
import type { PaintResponse } from './paint.worker';
import { placeSeaNames } from './sea-names';

/** Lo que hay a la vista: el último cuadro sobre el anterior, para fundirlos. */
export interface GenesisScene {
  readonly pictures: readonly PaintResponse[];
  readonly names: GenesisNames | null;
}
export const EMPTY_SCENE: GenesisScene = { pictures: [], names: null };

const LEGEND: Record<GenesisAct, () => React.ReactNode> = {
  plates: () => <PlateLegend />,
  mountains: () => <ScaleLegend scale="height" />,
  erosion: () => <ScaleLegend scale="height" />,
  climate: () => <ScaleLegend scale="rain" />,
  rivers: () => <ScaleLegend scale="height" />,
  biomes: () => <BiomeLegend />,
  soils: () => <ScaleLegend scale="fertility" />,
  provinces: () => null,
};

const currentAct = (scene: GenesisScene): GenesisAct => {
  const act = scene.pictures.at(-1)?.act ?? 'ocean';
  return act === 'ocean' ? 'plates' : act;
};

function useActTitle(scene: GenesisScene): string {
  const { t, i18n } = useTranslation();
  const provinces = scene.pictures.at(-1)?.provinces ?? 0;
  return t(`ui.genesis.act.${currentAct(scene)}.title`, {
    provinces: formatNumber(i18n, provinces),
  });
}

function PictureCanvas({ image }: { readonly image: ImageBitmap }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    ref.current?.getContext('2d')?.drawImage(image, 0, 0);
  }, [image]);
  return <canvas ref={ref} width={image.width} height={image.height} className={css['picture']} />;
}

function SeaNames({ names }: { readonly names: GenesisNames }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let live = true;
    void loadLabelFonts(['sea']).then(() => {
      const canvas = ref.current;
      const ctx = canvas?.getContext('2d');
      if (!live || !canvas || !ctx) return;
      const width = canvas.clientWidth;
      const dpr = window.devicePixelRatio;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round((width / 2) * dpr);
      const measure = createMeasure(ctx);
      const labels = placeSeaNames(names, width, measure, (name, ocean) =>
        t(ocean ? 'map.place.ocean' : 'map.place.sea', { name }),
      );
      ctx.scale(dpr, dpr);
      drawLabels(ctx, labels, measure);
    });
    return () => {
      live = false;
    };
  }, [names, t]);
  return <canvas ref={ref} />;
}

/** El planeta: va dentro del mismo marco que el ejemplo. */
export function GenesisPictures({ scene }: { readonly scene: GenesisScene }) {
  const { t } = useTranslation();
  const act = useActTitle(scene);
  return (
    <div role="img" aria-label={t('ui.genesis.picture', { act })} className={css['pictures']}>
      {scene.pictures.map((p) => (
        <PictureCanvas key={p.id} image={p.image} />
      ))}
      {scene.names && <SeaNames names={scene.names} />}
    </div>
  );
}

/** Qué está pasando y con qué colores se ve. */
export function GenesisCaption({ scene }: { readonly scene: GenesisScene }) {
  const { t } = useTranslation();
  const act = currentAct(scene);
  return (
    <div className={css['act']} data-wide={act === 'biomes' || undefined}>
      <div aria-live="polite">
        <h2>{useActTitle(scene)}</h2>
        <p>{t(`ui.genesis.act.${act}.text`)}</p>
      </div>
      <div>{LEGEND[act]()}</div>
    </div>
  );
}
