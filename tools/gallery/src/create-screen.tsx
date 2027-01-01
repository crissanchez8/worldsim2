// "Crear" con planetas listos y la génesis (maqueta del checkpoint 3, antes de P3.12). Las imágenes
// y los tiempos son del motor; en la app, los dibuja la página con lo que va mandando el Worker.
import {
  Button,
  ColorSwatch,
  InlineList,
  Legend,
  Notice,
  Panel,
  Progress,
  RadioList,
  RampLegend,
  Slider,
  TextField,
} from '@ws/ui/components';
import { Icon } from '@ws/ui/icons';
import { PageShell, TopBar, WorldTitle } from '@ws/ui/layout';
import { BIOME_COLOR, MAP, RAMP } from '@ws/ui/tokens';
import { type ReactNode, useEffect, useState } from 'react';
import atlas from './data/atlas-p3.json';
import {
  ACTS,
  AGES,
  GENESIS,
  type GenesisLegend,
  type Knobs,
  MAP_TYPES,
  NAMED_AT,
  PLANETS,
  STAGES,
} from './data/planets';
import { MapLabels } from './map-labels';
import css from './p3.module.css';

const CUSTOM = 'custom';
/** Tamaño con el que se ubicaron los nombres de la génesis (px). */
const GLOBE = { width: 928, height: 464 } as const;
const MINUS = '−';

const percent = (value: number) => `${Math.round(value)} %`;
/** Para seguir una oración: "como las de la Tierra". */
const lowerFirst = (text: string) => text.charAt(0).toLocaleLowerCase('es') + text.slice(1);
const signed = (value: number, unit: string) =>
  `${value > 0 ? '+' : value < 0 ? MINUS : ''}${Math.abs(value)} ${unit}`;

export const BIOMES = [
  ['ice', 'Hielo'],
  ['alpine', 'Alpino'],
  ['tundra', 'Tundra'],
  ['taiga', 'Taiga'],
  ['temperateForest', 'Bosque templado'],
  ['grassland', 'Pradera'],
  ['steppe', 'Estepa'],
  ['mediterranean', 'Mediterráneo'],
  ['coldDesert', 'Desierto frío'],
  ['hotDesert', 'Desierto cálido'],
  ['savanna', 'Sabana'],
  ['monsoonForest', 'Bosque monzónico'],
  ['tropicalForest', 'Selva tropical'],
  ['wetland', 'Humedal'],
] as const satisfies readonly (readonly [keyof typeof BIOME_COLOR, string])[];

export const biomeLegend = BIOMES.map(([key, label]) => ({
  key,
  label,
  swatch: <ColorSwatch colors={[BIOME_COLOR[key]]} />,
}));
export const heightLegend = (
  <RampLegend
    title="Altura sobre el mar (m)"
    colors={MAP.land.map(([, color]) => color)}
    ticks={['0', '4.500']}
  />
);
export const fertilityLegend = (
  <RampLegend title="Fertilidad del suelo (0 a 100)" colors={RAMP.value} ticks={['0', '100']} />
);

const LEGENDS: Record<NonNullable<GenesisLegend>, ReactNode> = {
  plates: (
    <Legend
      items={[
        { key: 'in', label: 'Chocan', swatch: <ColorSwatch colors={[RAMP.diverging[7]]} /> },
        { key: 'out', label: 'Se separan', swatch: <ColorSwatch colors={[RAMP.diverging[1]]} /> },
      ]}
    />
  ),
  height: heightLegend,
  rain: <RampLegend title="Lluvia por año (mm)" colors={RAMP.quantity} ticks={['0', '2.600']} />,
  biome: <Legend items={biomeLegend} />,
  fertility: fertilityLegend,
};

/** Tiempo de la génesis en curso (ms desde que empezó), o null si no se está generando. */
function useGenesis() {
  const [at, setAt] = useState<number | null>(null);
  const [runs, setRuns] = useState(0);
  useEffect(() => {
    if (runs === 0) return;
    const times = [...GENESIS.map((f) => f.at), ...STAGES.map((s) => s.end)];
    const timers = times.map((t) =>
      window.setTimeout(() => {
        setAt((now) => Math.max(now ?? 0, t));
      }, t),
    );
    return () => {
      for (const timer of timers) window.clearTimeout(timer);
    };
  }, [runs]);
  return {
    at,
    start: () => {
      setAt(0);
      setRuns((n) => n + 1);
    },
    reset: () => {
      setAt(null);
      setRuns(0);
    },
  };
}

const END = STAGES.at(-1)?.end ?? 0;

function Genesis({ at, onReset }: { readonly at: number; readonly onReset: () => void }) {
  const [still] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const frames = GENESIS.filter((f) => !still || f.still);
  const current = frames.findLast((f) => f.at <= at) ?? GENESIS[0];
  const act = ACTS[current?.act ?? 'plates'];
  const done = STAGES.filter((s) => s.end <= at).length;
  const stage = STAGES[Math.min(done, STAGES.length - 1)];
  return (
    <>
      <div className={css['globe']} role="img" aria-label={`El planeta en formación: ${act.title}`}>
        {frames.map((f) => (
          <img key={f.image} src={`maps/p3/g-${f.image}.webp`} alt="" data-on={f.at <= at} />
        ))}
        {at >= NAMED_AT && (
          <svg viewBox={`0 0 ${GLOBE.width} ${GLOBE.height}`}>
            <MapLabels labels={atlas.genesisLabels} />
          </svg>
        )}
      </div>
      {at < END ? (
        <Progress
          label={`Generando ${stage?.name ?? ''}`}
          value={done}
          max={STAGES.length}
          valueText={`Etapa ${done + 1} de ${STAGES.length}`}
        />
      ) : (
        <Notice tone="success" action={<Button onClick={onReset}>Volver a empezar</Button>}>
          En la app, acá se abre el mundo solo.
        </Notice>
      )}
      <div className={css['act']} data-wide={act.legend === 'biome' || undefined}>
        <div aria-live="polite">
          <h2>{act.title}</h2>
          <p>{act.text}</p>
        </div>
        <div className={css['legend']}>{act.legend && LEGENDS[act.legend]}</div>
      </div>
    </>
  );
}

function Example({ knobs, planetKey }: { readonly knobs: Knobs; readonly planetKey: string }) {
  const own = planetKey === CUSTOM;
  const planet =
    PLANETS.find((p) => (own ? p.mapType === knobs.mapType : p.key === planetKey)) ?? PLANETS[0];
  return (
    <>
      <div className={css['globe']}>
        <img
          key={planet?.image}
          src={`maps/p3/p-${planet?.image ?? ''}.webp`}
          alt={`Ejemplo de planeta: ${planet?.label ?? ''}`}
          data-on
        />
      </div>
      <div className={css['example']}>
        <p>
          {own
            ? 'Un ejemplo de este tipo de mapa, sin tus ajustes.'
            : 'Un ejemplo con la semilla 1. Con otra semilla, otro planeta.'}
        </p>
        <InlineList>
          {MAP_TYPES.find((m) => m.value === knobs.mapType)?.label}
          <>Tierra: {percent(knobs.land * 100)}</>
          <>Montañas: {lowerFirst(AGES[knobs.age] ?? '')}</>
          <>Temperatura: {signed(knobs.temperature, '°C')}</>
          <>Lluvia: {signed(knobs.rainfall, '%')}</>
        </InlineList>
      </div>
    </>
  );
}

const SAVED = [
  { title: 'Semilla 1', details: ['Mediano', 'Continentes'] },
  { title: 'Semilla 7', details: ['Chico', 'Pangea'] },
] as const;

export function CreateMock() {
  const [planetKey, setPlanetKey] = useState('earth');
  const [knobs, setKnobs] = useState<Knobs>(PLANETS[0] as Knobs);
  const [seed, setSeed] = useState('1');
  const [size, setSize] = useState<'small' | 'medium'>('medium');
  const genesis = useGenesis();
  const running = genesis.at !== null;

  const tune = (change: Partial<Knobs>) => {
    setKnobs((k) => ({ ...k, ...change }));
    setPlanetKey(CUSTOM);
  };
  const options = [
    ...PLANETS.map((p) => ({ value: p.key, label: p.label, note: p.note })),
    ...(planetKey === CUSTOM
      ? [{ value: CUSTOM, label: 'A medida', note: 'Con lo que ajustaste a mano.' }]
      : []),
  ];
  return (
    <PageShell
      topBar={<TopBar title={<WorldTitle name="worldSim2" details={['motor 0.8.0']} />} />}
    >
      <div className={css['intro']}>
        <h1>Crear un mundo</h1>
        <p>
          Elegí un planeta y mirá su historia desde 12.000 a.C. hasta 1900. Nadie la dirige: la
          escriben su clima, su gente y sus guerras.
        </p>
      </div>
      <div className={css['columns']}>
        <div className={css['stage']}>
          {genesis.at === null ? (
            <Example knobs={knobs} planetKey={planetKey} />
          ) : (
            <Genesis at={genesis.at} onReset={genesis.reset} />
          )}
        </div>
        <form
          className={css['form']}
          onSubmit={(e) => {
            e.preventDefault();
            if (!running) genesis.start();
          }}
        >
          <div className={css['planets']}>
            <RadioList
              label="Planeta"
              value={planetKey}
              disabled={running}
              options={options}
              onChange={(key) => {
                const planet = PLANETS.find((p) => p.key === key);
                setPlanetKey(key);
                if (planet) setKnobs(planet);
              }}
            />
          </div>
          <details className={css['disclosure']}>
            <summary>
              <Icon name="chevronRight" />
              Ajustar a mano
            </summary>
            <div className={css['knobs']}>
              <RadioList
                label="Tipo de mapa"
                value={knobs.mapType}
                disabled={running}
                options={MAP_TYPES}
                onChange={(mapType) => {
                  tune({
                    mapType,
                    land: MAP_TYPES.find((m) => m.value === mapType)?.land ?? knobs.land,
                  });
                }}
              />
              <Slider
                label="Tierra"
                hint="Parte del planeta que no es mar. La Tierra tiene 29 %."
                value={knobs.land}
                min={0.1}
                max={0.8}
                step={0.01}
                format={(v) => percent(v * 100)}
                disabled={running}
                onChange={(land) => {
                  tune({ land });
                }}
              />
              <Slider
                label="Edad de las montañas"
                hint="Las nuevas son altas y abruptas; las viejas, bajas y con suelos más gastados."
                value={knobs.age}
                min={0}
                max={AGES.length - 1}
                step={1}
                format={(v) => AGES[v] ?? ''}
                disabled={running}
                onChange={(age) => {
                  tune({ age });
                }}
              />
              <Slider
                label="Temperatura"
                hint="Diferencia con la Tierra. Con frío avanzan los hielos y llueve menos."
                value={knobs.temperature}
                min={-5}
                max={5}
                step={1}
                format={(v) => signed(v, '°C')}
                disabled={running}
                onChange={(temperature) => {
                  tune({ temperature });
                }}
              />
              <Slider
                label="Lluvia"
                hint="Diferencia con la que daría ese clima. Con menos crecen los desiertos."
                value={knobs.rainfall}
                min={-40}
                max={40}
                step={10}
                format={(v) => signed(v, '%')}
                disabled={running}
                onChange={(rainfall) => {
                  tune({ rainfall });
                }}
              />
            </div>
          </details>
          <TextField
            label="Semilla"
            hint="Un número o un texto. La misma semilla genera siempre el mismo mundo."
            value={seed}
            onChange={setSeed}
            disabled={running}
            action={
              <Button
                disabled={running}
                onClick={() => {
                  setSeed(String(crypto.getRandomValues(new Uint32Array(1))[0] ?? 1));
                }}
              >
                Otra al azar
              </Button>
            }
          />
          <RadioList
            label="Tamaño"
            value={size}
            disabled={running}
            onChange={setSize}
            options={[
              { value: 'small', label: 'Chico', note: '400 provincias' },
              { value: 'medium', label: 'Mediano', note: '1.500 provincias' },
            ]}
          />
          <div>
            <Button type="submit" variant="primary" size="large" busy={running}>
              Generar mundo
            </Button>
          </div>
        </form>
      </div>
      <Panel
        title="Mundos guardados"
        actions={
          <Button variant="quiet" icon="import">
            Importar .wsim
          </Button>
        }
      >
        <ul className={css['saves']}>
          {SAVED.map((s) => (
            <li key={s.title}>
              <div>
                <strong>{s.title}</strong>
                <InlineList>
                  {s.details.map((d) => (
                    <span key={d}>{d}</span>
                  ))}
                  <>hasta 1900 d.C.</>
                </InlineList>
              </div>
              <div className={css['saveActions']}>
                <Button>Cargar</Button>
                <Button variant="quiet">Exportar</Button>
                <Button variant="quiet">Borrar</Button>
              </div>
            </li>
          ))}
        </ul>
      </Panel>
    </PageShell>
  );
}
