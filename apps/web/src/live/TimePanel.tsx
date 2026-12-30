// El tiempo (P1.5; con el Design System desde P2.11): velocidades, estado de la simulación
// adelantada y línea de tiempo. La cabeza se mueve en cada cuadro sin pasar por React.
import { Eras } from '@ws/content';
import { formatYear } from '@ws/i18n';
import { TimeControls, Timeline, type TimelineHandle } from '@ws/ui/components';
import { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { Speed } from './config';
import type { LiveSession, LiveStatus } from './live-session';
import { axisTicks, eraBands } from './timeline';

const SPEED_OPTIONS = [
  { value: 'pause', speed: 0 },
  { value: 'x1', speed: 1 },
  { value: 'x2', speed: 2 },
  { value: 'x4', speed: 4 },
  { value: 'max', speed: 'max' },
] as const satisfies readonly { readonly value: string; readonly speed: Speed }[];
type SpeedOption = (typeof SPEED_OPTIONS)[number]['value'];

export function TimePanel({
  session,
  status,
}: {
  readonly session: LiveSession;
  readonly status: LiveStatus;
}) {
  const { t, i18n } = useTranslation();
  const handle = useRef<TimelineHandle>(null);
  useEffect(
    () =>
      session.onDraw(() => {
        handle.current?.move(session.director?.playhead ?? 0);
      }),
    [session],
  );

  const { seen, history } = session;
  const { endK } = status;
  const year = (k: number) => formatYear(i18n, session.yearAt(k));
  const bands = useMemo(
    () =>
      eraBands(history?.data.aggregates.era ?? [], seen).map((b) => ({
        key: String(b.from),
        from: b.from,
        to: b.to,
        era: b.era,
        label: t(
          `content.era.${Eras.rows[b.era]?.key ?? 'prehistory'}` as 'content.era.prehistory',
        ),
      })),
    [history, seen, t],
  );
  const markers = useMemo(() => session.markers.visible(seen).map((m) => m.k), [session, seen]);

  const note = !status.canContinue
    ? t('live.status.viewOnly', { version: status.engineVersion })
    : status.finished
      ? t('live.status.finished')
      : status.waiting
        ? t('live.status.waiting')
        : t('live.status.ahead', { year: year(status.head) });
  return (
    <>
      <TimeControls<SpeedOption>
        label={t('live.speed.label')}
        speeds={SPEED_OPTIONS.map(({ value }) => ({
          value,
          label: t(`live.speed.${value}`),
          ...(value === 'pause' && { icon: 'pause' as const }),
          disabled: value === 'max' && !status.canContinue,
        }))}
        speed={SPEED_OPTIONS.find((o) => o.speed === status.speed)?.value ?? 'pause'}
        onSpeed={(value) => {
          session.setSpeed(SPEED_OPTIONS.find((o) => o.value === value)?.speed ?? 0);
        }}
        status={note}
      />
      <Timeline
        ref={handle}
        label={t('live.timeline.label')}
        end={endK}
        playhead={status.k}
        seen={seen}
        simulated={status.head}
        bands={bands}
        markers={markers}
        ticks={axisTicks(endK).map((k) => ({ k, label: year(k) }))}
        formatYear={year}
        onScrub={(k) => {
          session.scrub(k);
        }}
      />
    </>
  );
}
