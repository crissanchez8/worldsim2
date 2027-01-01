// Crear mundo (P1.6, D101): planetas listos, ajuste fino y la génesis mientras se genera. Es la primera
// pantalla: no baja three.js, el motor ni Base UI.
import { MapTypes, Planets, WorldSizes } from '@ws/content';
import { ENGINE_VERSION } from '@ws/core';
import { formatNumber } from '@ws/i18n';
import { useNavigate } from '@tanstack/react-router';
import {
  Button,
  Disclosure,
  InlineList,
  Notice,
  Progress,
  RadioList,
  Slider,
  TextField,
} from '@ws/ui/components';
import { PageShell, TopBar, WorldTitle } from '@ws/ui/layout';
import {
  DEFAULT_PARAMS,
  PARAM_RANGES,
  type WorldgenStage,
  type WorldParams,
  type WorldProblem,
  WorldRejected,
} from '@ws/worldgen';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  EMPTY_SCENE,
  GenesisCaption,
  GenesisPictures,
  type GenesisScene,
} from '../genesis/Genesis';
import { createPainter } from '../genesis/painter';
import { parseSeed } from '../map/params';
import { LanguageToggle } from '../ui/LanguageToggle';
import {
  AGE_STEP,
  ageText,
  RAINFALL_STEP,
  rainfallText,
  TEMPERATURE_STEP,
  temperatureText,
} from '../ui/param-text';
import { rejectionText } from '../ui/rejection-text';
import { useUi } from '../ui/store';
import { worldKey, worldSearch } from '../ui/world-url';
import { createWorldgenClient } from '../worker/worldgen-client';
import css from './create.module.css';
import { SavedWorlds } from './SavedWorlds';

type Generation =
  | { readonly kind: 'idle' }
  | {
      readonly kind: 'running';
      readonly stage: WorldgenStage;
      readonly index: number;
      readonly total: number;
    }
  | { readonly kind: 'rejected'; readonly problem: WorldProblem }
  | { readonly kind: 'error'; readonly message: string };

/** Lo que define un planeta, sin la semilla ni el tamaño. */
type PlanetKnobs = Omit<WorldParams, 'seed' | 'size'>;
type PlanetRow = (typeof Planets.rows)[number];

/** Paso del control de tierra (fraction). */
const LAND_STEP = 0.01;
const CUSTOM = 'custom';
/** Cuadros que quedan montados: el que se ve y el de abajo, mientras se funden (count). */
const LAYERS = 2;

/** Semilla al azar (UI: no pasa por el RNG del motor). */
function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? 1;
}

const knobsOf = ({ key: _, ...knobs }: PlanetRow): PlanetKnobs => knobs;

/** El planeta listo que coincide con los controles, si hay uno. */
function matching(knobs: PlanetKnobs): PlanetRow | undefined {
  return Planets.rows.find((row) =>
    (Object.keys(knobsOf(row)) as (keyof PlanetKnobs)[]).every((k) => row[k] === knobs[k]),
  );
}

/** Un planeta ya generado con los mismos ajustes, o con el mismo tipo de mapa si es a medida. */
function PlanetExample({ knobs }: { readonly knobs: PlanetKnobs }) {
  const { t } = useTranslation();
  const row = matching(knobs) ?? Planets.rows.find((r) => r.mapType === knobs.mapType);
  if (!row) return null;
  return (
    <img
      key={row.key}
      src={`/planets/${row.key}.webp`}
      alt={t('ui.create.example', {
        planet: t(`content.planet.${row.key}` as 'content.planet.earth'),
      })}
    />
  );
}

function PlanetSummary({ knobs }: { readonly knobs: PlanetKnobs }) {
  const { t, i18n } = useTranslation();
  const lowerFirst = (text: string) =>
    text.charAt(0).toLocaleLowerCase(i18n.language) + text.slice(1);
  return (
    <div className={css['example']}>
      <p>{t(matching(knobs) ? 'ui.create.exampleNote' : 'ui.create.exampleCustom')}</p>
      <InlineList>
        {t(`content.mapType.${knobs.mapType}` as 'content.mapType.continents')}
        {t('ui.create.summary.land', {
          value: formatNumber(i18n, Math.round(knobs.landFraction * 100)),
        })}
        {t('ui.create.summary.age', { value: lowerFirst(ageText(t, knobs.worldAge)) })}
        {t('ui.create.summary.temperature', { value: temperatureText(t, i18n, knobs.temperature) })}
        {t('ui.create.summary.rainfall', { value: rainfallText(t, i18n, knobs.rainfall) })}
      </InlineList>
    </div>
  );
}

export function CreateScreen() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const patch = useUi((s) => s.patch);
  const [seedText, setSeedText] = useState('1');
  const [size, setSize] = useState<string>(DEFAULT_PARAMS.size);
  const [knobs, setKnobs] = useState<PlanetKnobs>(() => knobsOf(Planets.at(0)));
  const [generation, setGeneration] = useState<Generation>({ kind: 'idle' });
  const [scene, setScene] = useState<GenesisScene>(EMPTY_SCENE);
  const globe = useRef<HTMLDivElement>(null);
  /** Corta lo que se esté generando. */
  const stop = useRef<() => void>(() => undefined);

  useEffect(() => {
    document.title = t('app.name');
  }, [t]);
  useEffect(
    () => () => {
      stop.current();
    },
    [],
  );

  const tune = (change: Partial<PlanetKnobs>) => {
    setKnobs((k) => ({ ...k, ...change }));
  };

  const generate = () => {
    const params: WorldParams = { seed: parseSeed(seedText), size, ...knobs };
    const client = createWorldgenClient();
    const painter = createPainter(globe.current?.clientWidth ?? 0, (picture) => {
      setScene((s) => ({ ...s, pictures: [...s.pictures, picture].slice(-LAYERS) }));
    });
    let left = false;
    const finish = () => {
      client.dispose();
      painter.dispose();
      stop.current = () => undefined;
    };
    stop.current = () => {
      left = true;
      finish();
    };
    setScene(EMPTY_SCENE);
    setGeneration({ kind: 'running', stage: 'plates', index: 0, total: 1 });
    client
      .generate(
        params,
        (stage, index, total) => {
          setGeneration({ kind: 'running', stage, index, total });
        },
        (message) => {
          if (message.act === 'names') setScene((s) => ({ ...s, names: message }));
          else painter.paint(message);
        },
      )
      .then(
        (result) => {
          finish();
          patch({ pending: { key: worldKey(params, null), world: result.world } });
          void navigate({ href: `/mundo${worldSearch(params)}` });
        },
        (error: unknown) => {
          if (left) return;
          finish();
          setGeneration(
            error instanceof WorldRejected
              ? { kind: 'rejected', problem: error.problem }
              : { kind: 'error', message: error instanceof Error ? error.message : String(error) },
          );
        },
      );
  };

  const running = generation.kind === 'running';
  const planet = matching(knobs)?.key ?? CUSTOM;
  return (
    <PageShell
      topBar={
        <TopBar
          title={
            <WorldTitle
              name={t('app.name')}
              details={[t('engine.version', { version: ENGINE_VERSION })]}
            />
          }
          actions={<LanguageToggle />}
        />
      }
    >
      <div className={css['intro']}>
        <h1>{t('ui.create.title')}</h1>
        <p>{t('ui.create.lead')}</p>
      </div>
      <div className={css['columns']}>
        <div className={css['stage']}>
          <div ref={globe} className={css['globe']}>
            {running ? <GenesisPictures scene={scene} /> : <PlanetExample knobs={knobs} />}
          </div>
          {running ? (
            <>
              <Progress
                label={t('ui.create.generating', { stage: t(`map.stage.${generation.stage}`) })}
                value={generation.index}
                max={generation.total}
                valueText={t('ui.world.step', {
                  index: generation.index + 1,
                  total: generation.total,
                })}
              />
              <GenesisCaption scene={scene} />
            </>
          ) : (
            <PlanetSummary knobs={knobs} />
          )}
        </div>
        <form
          className={css['form']}
          onSubmit={(e) => {
            e.preventDefault();
            if (!running) generate();
          }}
        >
          <RadioList
            label={t('ui.create.planet')}
            value={planet}
            notes="below"
            disabled={running}
            onChange={(key) => {
              const row = Planets.rows.find((r) => r.key === key);
              if (row) setKnobs(knobsOf(row));
            }}
            options={[
              ...Planets.rows.map(({ key }) => ({
                value: key,
                label: t(`content.planet.${key}` as 'content.planet.earth'),
                note: t(`ui.create.planetNote.${key}` as 'ui.create.planetNote.earth'),
              })),
              ...(planet === CUSTOM
                ? [{ value: CUSTOM, label: t('ui.create.custom'), note: t('ui.create.customNote') }]
                : []),
            ]}
          />
          <Disclosure label={t('ui.create.adjust')}>
            <RadioList
              label={t('ui.create.mapType')}
              value={knobs.mapType}
              onChange={(mapType) => {
                tune({ mapType, landFraction: MapTypes.byKey(mapType).defaultLandFraction });
              }}
              disabled={running}
              options={MapTypes.rows.map((row) => ({
                value: row.key,
                label: t(`content.mapType.${row.key}` as 'content.mapType.continents'),
              }))}
            />
            <Slider
              label={t('ui.create.land')}
              hint={t('ui.create.landHint')}
              value={knobs.landFraction}
              min={PARAM_RANGES.landFraction[0]}
              max={PARAM_RANGES.landFraction[1]}
              step={LAND_STEP}
              format={(value) =>
                t('ui.inspector.percent', { value: formatNumber(i18n, Math.round(value * 100)) })
              }
              onChange={(landFraction) => {
                tune({ landFraction });
              }}
              disabled={running}
            />
            <Slider
              label={t('ui.create.age')}
              hint={t('ui.create.ageHint')}
              value={knobs.worldAge}
              min={PARAM_RANGES.worldAge[0]}
              max={PARAM_RANGES.worldAge[1]}
              step={AGE_STEP}
              format={(value) => ageText(t, value)}
              onChange={(worldAge) => {
                tune({ worldAge });
              }}
              disabled={running}
            />
            <Slider
              label={t('ui.create.temperature')}
              hint={t('ui.create.temperatureHint')}
              value={knobs.temperature}
              min={PARAM_RANGES.temperature[0]}
              max={PARAM_RANGES.temperature[1]}
              step={TEMPERATURE_STEP}
              format={(value) => temperatureText(t, i18n, value)}
              onChange={(temperature) => {
                tune({ temperature });
              }}
              disabled={running}
            />
            <Slider
              label={t('ui.create.rainfall')}
              hint={t('ui.create.rainfallHint')}
              value={knobs.rainfall}
              min={PARAM_RANGES.rainfall[0]}
              max={PARAM_RANGES.rainfall[1]}
              step={RAINFALL_STEP}
              format={(value) => rainfallText(t, i18n, value)}
              onChange={(rainfall) => {
                tune({ rainfall });
              }}
              disabled={running}
            />
          </Disclosure>
          <TextField
            label={t('ui.create.seed')}
            hint={t('ui.create.seedHint')}
            value={seedText}
            onChange={setSeedText}
            disabled={running}
            action={
              <Button
                disabled={running}
                onClick={() => {
                  setSeedText(String(randomSeed()));
                }}
              >
                {t('ui.create.random')}
              </Button>
            }
          />
          <RadioList
            label={t('ui.create.size')}
            value={size}
            onChange={setSize}
            disabled={running}
            options={WorldSizes.rows.map((row) => ({
              value: row.key,
              label: t(`content.worldSize.${row.key}` as 'content.worldSize.medium'),
              note: t('ui.create.sizeHint', { provinces: formatNumber(i18n, row.provinceTarget) }),
            }))}
          />
          <div>
            <Button type="submit" variant="primary" size="large" busy={running}>
              {t('ui.create.generate')}
            </Button>
          </div>
          {generation.kind === 'rejected' && (
            <Notice tone="error">
              <strong>{t('ui.rejected.title')}</strong>
              <p>{rejectionText(t, generation.problem)}</p>
            </Notice>
          )}
          {generation.kind === 'error' && (
            <Notice
              tone="error"
              action={<Button onClick={generate}>{t('ui.create.retry')}</Button>}
            >
              {t('ui.create.error', { message: generation.message })}
            </Notice>
          )}
        </form>
      </div>
      <SavedWorlds />
    </PageShell>
  );
}
