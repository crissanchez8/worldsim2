// El mapa con rótulos y modos (maqueta del checkpoint 3, antes de P3.13): semilla 1 en 999 d.C.,
// pintada con los datos del motor 0.8.0 y los tokens del Design System.
import {
  Button,
  ButtonLink,
  ColorSwatch,
  Legend,
  MapModeSwitcher,
  Segmented,
  TimeControls,
  Timeline,
} from '@ws/ui/components';
import { MapSymbol } from '@ws/ui/icons';
import { DateReadout, LiveShell, TopBar, WorldTitle } from '@ws/ui/layout';
import { POLITICAL_PALETTE } from '@ws/ui/tokens';
import { type ReactNode, useState } from 'react';
import { biomeLegend, fertilityLegend, heightLegend } from './create-screen';
import atlas from './data/atlas-p3.json';
import { END_K, yearOfK } from './data/format';
import { ERAS } from './data/world-real';
import { MapLabels, type PlacedSymbol } from './map-labels';
import css from './p3.module.css';
import { SPEEDS, TICKS } from './time-demo';

const MODES = [
  { value: 'political', label: 'Político' },
  { value: 'terrain', label: 'Terreno' },
  { value: 'biome', label: 'Biomas' },
  { value: 'relief', label: 'Relieve' },
  { value: 'fertility', label: 'Fertilidad' },
] as const;
type Mode = (typeof MODES)[number]['value'];
type Zoom = 'far' | 'near';

/** Años completados: 999 d.C. */
const K = 12_999;
const VIEW = { width: 1440, height: 900 } as const;

const symbol = (name: 'capital' | 'city' | 'greatCity', label: string) => ({
  key: name,
  label,
  swatch: <MapSymbol name={name} />,
});
const states = {
  key: 'state',
  label: 'Un color por estado',
  swatch: <ColorSwatch colors={POLITICAL_PALETTE.colors.slice(5, 9)} />,
};

function legendOf(mode: Mode, zoom: Zoom): ReactNode {
  const great = symbol('greatCity', 'Gran ciudad');
  const towns = zoom === 'near' ? [great, symbol('city', 'Ciudad')] : [];
  if (mode === 'political')
    return (
      <Legend
        items={[states, symbol('capital', 'Capital'), ...(zoom === 'near' ? towns : [great])]}
      />
    );
  return (
    <>
      {mode === 'relief' && heightLegend}
      {mode === 'fertility' && fertilityLegend}
      {mode === 'biome' && <Legend items={biomeLegend} />}
      {towns.length > 0 && <Legend items={towns} />}
    </>
  );
}

export function AtlasMock() {
  const [mode, setMode] = useState<Mode>('political');
  const [zoom, setZoom] = useState<Zoom>('far');
  const [rail, setRail] = useState(true);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]['value']>('pause');
  const view = atlas.views[`${zoom}-${mode}`];
  const band = atlas.timeline.bands.findLast((b) => b.from <= K);
  const label = MODES.find((m) => m.value === mode)?.label ?? '';
  return (
    <LiveShell
      topBar={
        <TopBar
          title={<WorldTitle heading name="Semilla 1" details={['Mediano', 'Continentes']} />}
          center={<DateReadout year={yearOfK(K)} era={ERAS[band?.era ?? 0] ?? ''} />}
          actions={
            <>
              <ButtonLink href="#/datos" variant="quiet" icon="summary">
                Resumen
              </ButtonLink>
              <Button variant="quiet" icon="save">
                Guardar
              </Button>
              <Button variant="quiet" icon="share">
                Compartir
              </Button>
            </>
          }
        />
      }
      map={
        <svg
          viewBox={`0 0 ${VIEW.width} ${VIEW.height}`}
          preserveAspectRatio="xMidYMid slice"
          role="img"
          aria-label={`Mapa en ${yearOfK(K)}, modo ${label.toLocaleLowerCase('es')}`}
          className={css['atlas']}
        >
          <image href={`maps/p3/${zoom}-${mode}.webp`} {...VIEW} />
          <MapLabels labels={view.labels} symbols={view.symbols as readonly PlacedSymbol[]} />
        </svg>
      }
      banners={
        <section className={css['zoom']} aria-label="Distancia de la maqueta">
          <Segmented
            label="Distancia (en la app, la rueda del mouse)"
            size="compact"
            value={zoom}
            onChange={setZoom}
            options={[
              { value: 'far', label: 'De lejos' },
              { value: 'near', label: 'De cerca' },
            ]}
          />
        </section>
      }
      rail={{
        label: 'Modo de mapa',
        open: rail,
        onToggle: () => {
          setRail((v) => !v);
        },
        toggleLabel: rail ? 'Plegar los modos de mapa' : 'Mostrar los modos de mapa',
        children: (
          <>
            <MapModeSwitcher
              label="Modo de mapa"
              value={mode}
              onChange={setMode}
              groups={[{ key: 'all', modes: MODES }]}
            />
            {legendOf(mode, zoom)}
          </>
        ),
      }}
      inspector={null}
      bottomLabel="Tiempo"
      bottom={
        <>
          <TimeControls
            label="Velocidad"
            speeds={SPEEDS}
            speed={speed}
            onSpeed={setSpeed}
            status="simulado hasta 1900 d.C."
          />
          <Timeline
            label="Línea de tiempo"
            end={END_K}
            playhead={K}
            seen={K}
            simulated={END_K}
            bands={atlas.timeline.bands.map((b) => ({
              key: String(b.era),
              from: b.from,
              to: b.to,
              era: b.era,
              label: ERAS[b.era] ?? '',
            }))}
            markers={atlas.timeline.markers}
            ticks={TICKS}
            formatYear={yearOfK}
            onScrub={() => undefined}
          />
        </>
      }
    />
  );
}
