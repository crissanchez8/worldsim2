// Vista en vivo (P1.6, wireframe 2; con el Design System desde P2.11): una capa sobre el mapa con la
// barra superior, el riel de modos, el inspector de lo seleccionado y el tiempo abajo.
import { Eras } from '@ws/content';
import { formatYear } from '@ws/i18n';
import { Button, IconButton, Notice, Progress, useToast } from '@ws/ui/components';
import { DateReadout, LiveShell, TopBar } from '@ws/ui/layout';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { EntityScopeProvider } from '../entity/context';
import { EntityFactList, EntityHead } from '../entity/EntityParts';
import { HAS_WHY, WhyPanel } from '../entity/WhyPanel';
import type { LiveSession, LiveStatus } from '../live/live-session';
import { saveLive } from '../live/save';
import { SharedBanner } from '../live/SharedBanner';
import { Ticker } from '../live/Ticker';
import { TimePanel } from '../live/TimePanel';
import { createWorldStore } from '../storage/world-store';
import { entityPath, WorldButton } from '../ui/links';
import { useUi } from '../ui/store';
import { usePageTitle } from '../ui/use-page-title';
import { worldTitle } from '../ui/world-title';
import type { EntityRef } from '../worker/sim-protocol';
import { HelpDialog } from './HelpDialog';
import { HomeTitle } from './HomeTitle';
import { MapRail } from './MapRail';
import { ProblemNotice } from './ProblemNotice';
import { ShareButton } from './ShareButton';
import css from './world.module.css';

export function LiveHud() {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const session = useUi((s) => s.session);
  const status = useUi((s) => s.status);
  const world = useUi((s) => s.world);
  const selected = useUi((s) => s.selected);
  const mapReady = useUi((s) => s.mapReady);
  const mapError = useUi((s) => s.mapError);
  const railOpen = useUi((s) => s.railOpen);
  const patch = useUi((s) => s.patch);
  const problem = useUi((s) => s.problem);
  const [store] = useState(createWorldStore);
  const [saving, setSaving] = useState(false);
  usePageTitle(world ? worldTitle(t, i18n, world.params).name : '');
  if (!world) return null;

  const onSave = () => {
    if (!session) return;
    setSaving(true);
    saveLive(session, store)
      .then(
        (r) => {
          toast(t('live.saves.saved', { year: formatYear(i18n, r.year) }));
        },
        (error: unknown) => {
          const message = error instanceof Error ? error.message : String(error);
          patch({ problem: { key: 'live.saves.error', message } });
        },
      )
      .finally(() => {
        setSaving(false);
      });
  };

  return (
    <LiveShell
      topBar={
        <TopBar
          title={<HomeTitle heading params={world.params} />}
          center={
            status && (
              <DateReadout
                year={formatYear(i18n, status.year)}
                era={t(
                  `content.era.${Eras.rows[status.era]?.key ?? 'prehistory'}` as 'content.era.prehistory',
                )}
              />
            )
          }
          actions={
            <>
              <WorldButton path="/mundo/resumen" variant="quiet" icon="summary">
                {t('ui.world.summary')}
              </WorldButton>
              <Button
                variant="quiet"
                icon="save"
                busy={saving}
                disabled={!session || !status?.canContinue}
                onClick={onSave}
              >
                {t('live.saves.save')}
              </Button>
              <ShareButton />
              <HelpDialog />
            </>
          }
        />
      }
      rail={{
        label: t('ui.rail.mapMode'),
        open: railOpen,
        onToggle: () => {
          patch({ railOpen: !railOpen });
        },
        toggleLabel: railOpen ? t('ui.rail.collapse') : t('ui.rail.expand'),
        children: <MapRail />,
      }}
      banners={
        <>
          <ProblemNotice />
          {mapError !== null ? (
            <Notice tone="warning">{t('ui.world.mapError', { message: mapError })}</Notice>
          ) : (
            !mapReady && (
              <div className={css['banner']}>
                <Progress label={t('ui.world.preparingMap')} value={null} max={1} />
              </div>
            )
          )}
          <SharedBanner />
        </>
      }
      inspector={
        selected && session && status
          ? {
              label: t('ui.inspector.title'),
              children: <Inspector session={session} status={status} entity={selected} />,
            }
          : null
      }
      bottomLabel={t('live.timeline.panel')}
      bottom={
        session && status ? (
          <>
            <TimePanel session={session} status={status} />
            <div className={css['ticker']}>
              <Ticker session={session} k={status.k} />
            </div>
          </>
        ) : (
          !problem && <Progress label={t('live.status.starting')} value={null} max={1} />
        )
      }
    />
  );
}

/** La ficha corta de lo seleccionado, a la fecha mostrada (D50, D57). */
function Inspector({
  session,
  status,
  entity,
}: {
  readonly session: LiveSession;
  readonly status: LiveStatus;
  readonly entity: EntityRef;
}) {
  const { t } = useTranslation();
  const trail = useUi((s) => s.trail);
  const { select, back } = useUi.getState();
  return (
    <EntityScopeProvider value={{ session, k: status.k, density: 'panel' }}>
      <div className={css['inspectorHead']}>
        <EntityHead entity={entity} />
        <div className={css['inspectorActions']}>
          {trail.length > 0 && (
            <IconButton icon="back" label={t('ui.inspector.back')} onClick={back} />
          )}
          <IconButton
            icon="close"
            label={t('ui.inspector.close')}
            onClick={() => {
              select(null);
            }}
          />
        </div>
      </div>
      <EntityFactList entity={entity} />
      <div>
        <WorldButton path={entityPath(entity)} icon="open">
          {t('ui.inspector.open')}
        </WorldButton>
      </div>
      {HAS_WHY.has(entity.kind) && (
        <WhyPanel
          key={`${entity.kind}:${entity.id}`}
          entity={entity}
          canContinue={status.canContinue}
        />
      )}
    </EntityScopeProvider>
  );
}
