import { MapModeSwitcher, TimeControls, Timeline } from '@ws/ui/components';
import { useState } from 'react';
import { END_K, yearOfK } from './data/format';
import { ERAS, MAP_MODES, TIMELINE, WORLD } from './data/world-real';

export const SPEEDS = [
  { value: 'pause', label: 'Pausa', icon: 'pause' },
  { value: '1', label: '1×' },
  { value: '2', label: '2×' },
  { value: '4', label: '4×' },
  { value: 'max', label: 'Máx.' },
] as const;

/** Marcas cada 2.000 años, con la fecha final. */
export const TICKS = [1, 2001, 4001, 6001, 8001, 10001, 12001, END_K].map((k) => ({
  k,
  label: yearOfK(k),
}));

export function TimeDemo({
  k: controlled,
  onScrub,
}: {
  readonly k?: number;
  readonly onScrub?: (k: number) => void;
}) {
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]['value']>('pause');
  const [own, setOwn] = useState<number>(WORLD.k);
  const k = controlled ?? own;
  return (
    <>
      <TimeControls
        label="Velocidad"
        speeds={SPEEDS}
        speed={speed}
        onSpeed={setSpeed}
        status={`simulado hasta ${WORLD.head}`}
      />
      <Timeline
        label="Línea de tiempo"
        end={END_K}
        playhead={k}
        seen={WORLD.k}
        simulated={END_K}
        bands={TIMELINE.bands.map((b) => ({
          key: String(b.era),
          from: b.from,
          to: b.to,
          era: b.era,
          label: ERAS[b.era] ?? '',
        }))}
        markers={TIMELINE.markers}
        ticks={TICKS}
        formatYear={yearOfK}
        onScrub={onScrub ?? setOwn}
      />
    </>
  );
}

export function MapModes() {
  const [mode, setMode] = useState(MAP_MODES[0] ?? '');
  return (
    <MapModeSwitcher
      label="Modo de mapa"
      value={mode}
      onChange={setMode}
      groups={[
        {
          key: 'all',
          modes: MAP_MODES.map((m) => ({ value: m, label: m })),
        },
      ]}
    />
  );
}

/** Cómo queda con los ~20 modos de P3 a P10: agrupados por tema. */
export function MapModesGrouped() {
  const [mode, setMode] = useState('Densidad');
  return (
    <MapModeSwitcher
      label="Modo de mapa, agrupado"
      value={mode}
      onChange={setMode}
      groups={GROUPED.map(([label, modes]) => ({
        key: label,
        label,
        modes: modes.map((m) => ({ value: m, label: m })),
      }))}
    />
  );
}
const GROUPED = [
  ['Estados', ['Político', 'Estabilidad']],
  ['Gente', ['Densidad', 'Cultura', 'Fe']],
  ['Tierra', ['Bioma dominante', 'Cultivo']],
] as const;
