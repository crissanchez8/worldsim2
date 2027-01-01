// Crear mundo (P1.6; con el Design System desde P2.11): parámetros del worldgen y generación con
// progreso por etapa en su Worker. Es la primera pantalla: no baja three.js, el motor ni Base UI.
import { MapTypes, WorldSizes } from '@ws/content';
import { ENGINE_VERSION } from '@ws/core';
import { formatNumber } from '@ws/i18n';
import { useNavigate } from '@tanstack/react-router';
import { Button, Notice, Panel, Progress, RadioList, Slider, TextField } from '@ws/ui/components';
import { PageShell, TopBar, WorldTitle } from '@ws/ui/layout';
import {
  DEFAULT_PARAMS,
  PARAM_RANGES,
  type WorldgenStage,
  type WorldParams,
  type WorldProblem,
  WorldRejected,
} from '@ws/worldgen';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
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

/** Paso del control de tierra (fraction). */
const LAND_STEP = 0.01;

/** Semilla al azar (UI: no pasa por el RNG del motor). */
function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? 1;
}

export function CreateScreen() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const patch = useUi((s) => s.patch);
  const [seedText, setSeedText] = useState('1');
  const [size, setSize] = useState<string>(DEFAULT_PARAMS.size);
  const [mapType, setMapType] = useState<string>(DEFAULT_PARAMS.mapType);
  const [land, setLand] = useState(MapTypes.byKey(DEFAULT_PARAMS.mapType).defaultLandFraction);
  const [worldAge, setWorldAge] = useState<number>(DEFAULT_PARAMS.worldAge);
  const [temperature, setTemperature] = useState<number>(DEFAULT_PARAMS.temperature);
  const [rainfall, setRainfall] = useState<number>(DEFAULT_PARAMS.rainfall);
  const [generation, setGeneration] = useState<Generation>({ kind: 'idle' });

  useEffect(() => {
    document.title = t('app.name');
  }, [t]);

  const generate = () => {
    const params: WorldParams = {
      seed: parseSeed(seedText),
      size,
      mapType,
      landFraction: land,
      worldAge,
      temperature,
      rainfall,
    };
    const client = createWorldgenClient();
    setGeneration({ kind: 'running', stage: 'plates', index: 0, total: 1 });
    client
      .generate(params, (stage, index, total) => {
        setGeneration({ kind: 'running', stage, index, total });
      })
      .then(
        (result) => {
          client.dispose();
          patch({ pending: { key: worldKey(params, null), world: result.world } });
          void navigate({ href: `/mundo${worldSearch(params)}` });
        },
        (error: unknown) => {
          client.dispose();
          setGeneration(
            error instanceof WorldRejected
              ? { kind: 'rejected', problem: error.problem }
              : { kind: 'error', message: error instanceof Error ? error.message : String(error) },
          );
        },
      );
  };

  const running = generation.kind === 'running';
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
        <Panel title={t('ui.create.params')}>
          <form
            className={css['form']}
            onSubmit={(e) => {
              e.preventDefault();
              if (!running) generate();
            }}
          >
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
                note: t('ui.create.sizeHint', {
                  provinces: formatNumber(i18n, row.provinceTarget),
                }),
              }))}
            />
            <RadioList
              label={t('ui.create.mapType')}
              value={mapType}
              onChange={(key) => {
                setMapType(key);
                setLand(MapTypes.byKey(key).defaultLandFraction);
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
              value={land}
              min={PARAM_RANGES.landFraction[0]}
              max={PARAM_RANGES.landFraction[1]}
              step={LAND_STEP}
              format={(value) =>
                t('ui.inspector.percent', { value: formatNumber(i18n, Math.round(value * 100)) })
              }
              onChange={setLand}
              disabled={running}
            />
            <Slider
              label={t('ui.create.age')}
              hint={t('ui.create.ageHint')}
              value={worldAge}
              min={PARAM_RANGES.worldAge[0]}
              max={PARAM_RANGES.worldAge[1]}
              step={AGE_STEP}
              format={(value) => ageText(t, value)}
              onChange={setWorldAge}
              disabled={running}
            />
            <Slider
              label={t('ui.create.temperature')}
              hint={t('ui.create.temperatureHint')}
              value={temperature}
              min={PARAM_RANGES.temperature[0]}
              max={PARAM_RANGES.temperature[1]}
              step={TEMPERATURE_STEP}
              format={(value) => temperatureText(t, i18n, value)}
              onChange={setTemperature}
              disabled={running}
            />
            <Slider
              label={t('ui.create.rainfall')}
              hint={t('ui.create.rainfallHint')}
              value={rainfall}
              min={PARAM_RANGES.rainfall[0]}
              max={PARAM_RANGES.rainfall[1]}
              step={RAINFALL_STEP}
              format={(value) => rainfallText(t, i18n, value)}
              onChange={setRainfall}
              disabled={running}
            />
            <div>
              <Button type="submit" variant="primary" size="large" busy={running}>
                {t('ui.create.generate')}
              </Button>
            </div>
            {generation.kind === 'running' && (
              <Progress
                label={t('ui.create.generating', { stage: t(`map.stage.${generation.stage}`) })}
                value={generation.index}
                max={generation.total}
                valueText={t('ui.world.step', {
                  index: generation.index + 1,
                  total: generation.total,
                })}
              />
            )}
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
        </Panel>
        <SavedWorlds />
      </div>
    </PageShell>
  );
}
