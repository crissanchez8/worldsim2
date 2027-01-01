// Un mundo que no se puede abrir y por qué (P3.11): el motor lo rechazó, o es de otra versión.
import { ENGINE_VERSION } from '@ws/core';
import { useNavigate } from '@tanstack/react-router';
import { Button, EmptyState } from '@ws/ui/components';
import type { WorldProblem } from '@ws/worldgen';
import { useTranslation } from 'react-i18next';
import { downloadSaved } from '../storage/files';
import type { SavedWorld, WorldStore } from '../storage/world-store';
import { rejectionText } from '../ui/rejection-text';
import css from './world.module.css';

export function RejectedWorld({ problem }: { readonly problem: WorldProblem }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <EmptyState
      tone="error"
      title={t('ui.rejected.title')}
      action={
        <Button
          variant="primary"
          onClick={() => {
            void navigate({ href: '/' });
          }}
        >
          {t('ui.rejected.change')}
        </Button>
      }
    >
      {rejectionText(t, problem)}
    </EmptyState>
  );
}

/** Se puede exportar acá; borrar, en la lista de "Crear", que pide confirmación. */
export function OutdatedWorld({
  saved,
  store,
}: {
  readonly saved: SavedWorld;
  readonly store: WorldStore;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <EmptyState
      tone="error"
      title={t('ui.world.outdated')}
      action={
        <div className={css['choices']}>
          <Button
            variant="primary"
            onClick={() => {
              void downloadSaved(store, saved);
            }}
          >
            {t('ui.world.outdatedExport')}
          </Button>
          <Button
            onClick={() => {
              void navigate({ href: '/' });
            }}
          >
            {t('ui.world.savedWorlds')}
          </Button>
        </div>
      }
    >
      {t('ui.world.outdatedText', { saved: saved.engineVersion, version: ENGINE_VERSION })}
    </EmptyState>
  );
}
