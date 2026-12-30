// Marco de las páginas de un mundo (resumen y fichas): barra superior y, mientras la simulación
// arranca, el lugar reservado del contenido.
import { Skeleton } from '@ws/ui/components';
import { PageShell, TopBar } from '@ws/ui/layout';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { LiveSession, LiveStatus } from '../live/live-session';
import { LanguageToggle } from '../ui/LanguageToggle';
import { WorldButton } from '../ui/links';
import { useUi } from '../ui/store';
import { usePageTitle } from '../ui/use-page-title';
import { HomeTitle } from './HomeTitle';
import { ProblemNotice } from './ProblemNotice';

export function WorldPage({
  title,
  children,
}: {
  /** Título de la pestaña. */
  readonly title: string;
  readonly children: (session: LiveSession, status: LiveStatus) => ReactNode;
}) {
  const { t } = useTranslation();
  const world = useUi((s) => s.world);
  const session = useUi((s) => s.session);
  const status = useUi((s) => s.status);
  const problem = useUi((s) => s.problem);
  usePageTitle(title);
  if (!world) return null;
  return (
    <PageShell
      topBar={
        <TopBar
          title={<HomeTitle params={world.params} />}
          actions={
            <>
              <WorldButton path="/mundo" variant="quiet" icon="back">
                {t('ui.world.back')}
              </WorldButton>
              <LanguageToggle />
            </>
          }
        />
      }
    >
      <ProblemNotice />
      {session && status
        ? children(session, status)
        : !problem && <Skeleton lines={8} label={t('live.status.starting')} />}
    </PageShell>
  );
}
