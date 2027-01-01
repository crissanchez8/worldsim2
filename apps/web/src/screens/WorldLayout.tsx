// Un mundo abierto (P1.6): el mapa y las sesiones (mapa + simulación) viven acá mientras se navega
// entre la vista en vivo, el resumen y las fichas (las rutas hijas se dibujan encima del mapa).
// Los parámetros del mundo vienen en la URL; si cambian, se regenera todo.
import { Biomes } from '@ws/content';
import { formatNumber } from '@ws/i18n';
import { Outlet, useRouterState } from '@tanstack/react-router';
import '@ws/ui/reading.css';
import { Button, EmptyState, Progress, ToastProvider } from '@ws/ui/components';
import { Water, type WorldStatic } from '@ws/worldgen';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { recentBattles } from '../live/battles';
import { liveDebug } from '../live/debug';
import { LiveSession } from '../live/live-session';
import { MapSession } from '../map/map-session';
import { mapNames, placeName } from '../map/place-name';
import type { MapPick } from '../map/map-view';
import { readMapParams } from '../map/params';
import { createWorldStore, isOutdated } from '../storage/world-store';
import { OutdatedWorld, RejectedWorld } from './UnplayableWorld';
import { useUi } from '../ui/store';
import { useShortcuts } from '../ui/use-shortcuts';
import { worldKey } from '../ui/world-url';
import css from './world.module.css';

interface Hover {
  readonly pick: MapPick;
  readonly x: number;
  readonly y: number;
}

/** Separación del rótulo respecto del puntero (px). */
const TOOLTIP_OFFSET_PX = 14;
export function WorldLayout() {
  const { t } = useTranslation();
  const searchStr = useRouterState({ select: (s) => s.location.searchStr });
  // El mapa se ve solo en la vista en vivo; el resumen y las fichas lo tapan (P1.9: no dibuja).
  const mapVisible = useRouterState({
    select: (s) => s.location.pathname.replace(/\/$/, '') === '/mundo',
  });
  const map = useUi((s) => s.map);
  useEffect(() => {
    map?.setVisible(mapVisible);
  }, [map, mapVisible]);
  const params = useMemo(() => readMapParams(searchStr), [searchStr]);
  const key = worldKey(params.world, params.load);
  const containerRef = useRef<HTMLDivElement>(null);
  const store = useMemo(() => createWorldStore(), []);
  const boot = useUi((s) => s.boot);
  const world = useUi((s) => s.world);
  const session = useUi((s) => s.session);
  const [hover, setHover] = useState<Hover | null>(null);

  // Los nombres del mapa cambian con el idioma; el mundo no se vuelve a generar.
  useEffect(() => {
    map?.setNames(world && mapNames(t, world, session));
  }, [map, world, session, t]);

  // Mapa + simulación del mundo de la URL (o del que dejó generado "Crear").
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    // Se lee de la URL actual: el efecto corre solo cuando cambia el mundo (`key`).
    const p = readMapParams(window.location.search);
    const ui = useUi.getState();
    const pending = ui.pending?.key === key ? ui.pending.world : undefined;
    ui.patch({
      boot: pending ? { kind: 'map' } : { kind: 'generating', stage: 'plates', index: 0, total: 1 },
      pending: null,
      world: null,
      session: null,
      status: null,
      problem: null,
      mapReady: false,
      mapError: null,
      linkVersion: p.version,
      selected: null,
      trail: [],
      colorMode: p.colors,
    });
    const run = { cancelled: false };
    const saved = p.load === null ? null : store.load(p.load).catch(() => null);
    let live: LiveSession | null = null;
    const map = new MapSession(
      container,
      p,
      {
        onProgress: (stage, index, total) => {
          useUi.getState().patch({ boot: { kind: 'generating', stage, index, total } });
        },
        // La simulación arranca con el mundo, sin esperar al mapa (sin WebGL igual hay historia).
        onWorld: (world) => {
          if (run.cancelled) return;
          useUi.getState().patch({ boot: { kind: 'ready' }, world });
          void (async () => {
            let file: Uint8Array | undefined;
            if (p.load !== null) {
              const found = await saved;
              if (!found) {
                useUi.getState().patch({ problem: { key: 'live.saves.notFound', id: p.load } });
                return;
              }
              file = found.file;
            }
            if (run.cancelled) return;
            live = new LiveSession(
              world,
              {
                onFrame: (frame, k, political) => {
                  const log = live?.history?.data.events ?? [];
                  map.showFrame(frame, live?.yearAt(k) ?? 0, political, recentBattles(log, k));
                },
                onStatus: (status) => {
                  useUi.getState().patch({ status });
                },
                onError: (message) => {
                  useUi.getState().patch({ problem: { key: 'live.status.error', message } });
                },
              },
              // Un link compartido (con `?v=`) simula todo a máx. antes de reproducir (P1.7).
              { ...(file ? { file } : {}), fastForward: p.version !== null && !file },
            );
            window.__live = liveDebug(live, store, () => useUi.getState().status);
            useUi.getState().patch({ session: live });
          })();
        },
        onReady: () => {
          useUi.getState().patch({ mapReady: true });
        },
        onError: (message, rejected) => {
          if (rejected) {
            useUi.getState().patch({ boot: { kind: 'rejected', problem: rejected } });
            return;
          }
          // Con el mundo ya generado, lo que falló es el mapa: la simulación y la UI siguen.
          if (useUi.getState().world) useUi.getState().patch({ mapError: message });
          else useUi.getState().patch({ boot: { kind: 'error', message } });
        },
        onHover: (pick, x, y) => {
          setHover(pick ? { pick, x, y } : null);
        },
        onSelect: (province) => {
          useUi.getState().select(province === 0 ? null : { kind: 'province', id: province });
        },
      },
      pending,
    );
    useUi.getState().patch({ map });
    // Un mundo de otra versión no se genera: saldría otro planeta, no el de esa historia.
    void saved?.then((found) => {
      if (run.cancelled || !found || !isOutdated(found.meta)) return;
      run.cancelled = true;
      map.dispose();
      useUi.getState().patch({ map: null, boot: { kind: 'outdated', saved: found.meta } });
    });
    return () => {
      run.cancelled = true;
      live?.dispose();
      map.dispose();
      delete window.__live;
      useUi.getState().patch({ map: null, session: null, status: null, world: null });
    };
    // Sin `t` ni `i18n` de useTranslation: cambian con el idioma y regenerarían el mundo.
  }, [key, store]);

  useShortcuts(mapVisible);

  return (
    <ToastProvider closeLabel={t('ui.close')}>
      {/* El mapa vive detrás de todas las pantallas del mundo; una página lo oculta sin soltarlo. */}
      <div
        ref={containerRef}
        className={css['map']}
        hidden={!mapVisible}
        role="main"
        aria-label={t('ui.world.map')}
      />
      {hover && world && mapVisible && <HoverLabel hover={hover} world={world} />}
      {!world && (
        <div className={css['boot']}>
          {boot.kind === 'rejected' ? (
            <RejectedWorld problem={boot.problem} />
          ) : boot.kind === 'outdated' ? (
            <OutdatedWorld saved={boot.saved} store={store} />
          ) : boot.kind === 'error' ? (
            <EmptyState
              tone="error"
              title={t('ui.world.error')}
              action={
                <Button
                  onClick={() => {
                    window.location.reload();
                  }}
                >
                  {t('ui.world.retry')}
                </Button>
              }
            >
              {boot.message}
            </EmptyState>
          ) : (
            <Progress
              label={
                boot.kind === 'generating'
                  ? t('ui.world.generating', { stage: t(`map.stage.${boot.stage}`) })
                  : t('ui.world.preparingMap')
              }
              value={boot.kind === 'generating' ? boot.index : null}
              max={boot.kind === 'generating' ? boot.total : 1}
              {...(boot.kind === 'generating' && {
                valueText: t('ui.world.step', { index: boot.index + 1, total: boot.total }),
              })}
            />
          )}
        </div>
      )}
      {world && <Outlet />}
    </ToastProvider>
  );
}

/** Qué hay bajo el puntero. Es un atajo visual: todo está también en la ficha de la provincia. */
function HoverLabel({ hover, world }: { readonly hover: Hover; readonly world: WorldStatic }) {
  const { t, i18n } = useTranslation();
  const { pick, x, y } = hover;
  // Del lado con lugar: cerca de un borde se da vuelta.
  const left = x > window.innerWidth / 2;
  const above = y > window.innerHeight / 2;
  return (
    <div
      className={css['hover']}
      aria-hidden="true"
      style={{
        ...(left
          ? { right: window.innerWidth - x + TOOLTIP_OFFSET_PX }
          : { left: x + TOOLTIP_OFFSET_PX }),
        ...(above
          ? { bottom: window.innerHeight - y + TOOLTIP_OFFSET_PX }
          : { top: y + TOOLTIP_OFFSET_PX }),
      }}
    >
      {pick.water === Water.ocean ? (
        placeName(t, world, world.seaZones.sea[pick.seaZone] ?? 0)
      ) : pick.water === Water.lake ? (
        t('map.hover.lake')
      ) : pick.water === Water.salt ? (
        t('map.hover.saltLake')
      ) : (
        <>
          <strong>{world.provinces.name[pick.province]}</strong>
          <span>
            {t(`content.biome.${Biomes.at(pick.biome).key}` as 'content.biome.grassland')}
          </span>
          <span>
            {t('map.hover.area', {
              area: formatNumber(i18n, Math.round(world.provinces.area[pick.province] ?? 0)),
            })}
          </span>
        </>
      )}
    </div>
  );
}
