// Mundos guardados de este navegador (D57: viven en "Crear" hasta la galería de P13): cargar,
// exportar, borrar (con confirmación en la misma fila: no se puede deshacer) e importar `.wsim`.
import { ENGINE_VERSION } from '@ws/core';
import { formatYear } from '@ws/i18n';
import { useNavigate } from '@tanstack/react-router';
import { Badge, Button, EmptyState, Notice, Panel } from '@ws/ui/components';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { downloadFile, wsimName } from '../storage/files';
import { createWorldStore, type SavedWorld } from '../storage/world-store';
import { worldTitle } from '../ui/world-title';
import { worldSearch } from '../ui/world-url';
import css from './create.module.css';

export function SavedWorlds() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const store = useMemo(() => createWorldStore(), []);
  const [saved, setSaved] = useState<readonly SavedWorld[]>([]);
  const [removing, setRemoving] = useState<number | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(() => {
    void store.list().then(setSaved, (error: unknown) => {
      console.error(error);
    });
  }, [store]);
  useEffect(refresh, [refresh]);

  const onImport = (file: File) => {
    setImportError(null);
    void file
      .arrayBuffer()
      .then(async (buffer) => {
        const bytes = new Uint8Array(buffer);
        // El lector de `.wsim` trae el motor: se carga solo al importar (P1.9).
        const { importedMeta } = await import('../storage/import');
        await store.save(importedMeta(bytes, Date.now()), bytes);
        refresh();
      })
      .catch((error: unknown) => {
        setImportError(error instanceof Error ? error.message : String(error));
      });
  };

  const onExport = (w: SavedWorld) => {
    void store.load(w.id).then((found) => {
      if (found) downloadFile(found.file, wsimName(w.params.seed, w.params.size, w.lastYear));
    });
  };

  const actions = (w: SavedWorld) =>
    removing === w.id ? (
      <>
        <p role="status">{t('ui.saves.removeConfirm')}</p>
        <Button
          autoFocus
          onClick={() => {
            setRemoving(null);
          }}
        >
          {t('ui.saves.removeNo')}
        </Button>
        <Button
          variant="primary"
          onClick={() => {
            setRemoving(null);
            void store.remove(w.id).then(refresh);
          }}
        >
          {t('ui.saves.removeYes')}
        </Button>
      </>
    ) : (
      <>
        <Button
          onClick={() => {
            void navigate({ href: `/mundo${worldSearch(w.params, w.id)}` });
          }}
        >
          {t('ui.saves.load')}
        </Button>
        <Button
          variant="quiet"
          onClick={() => {
            onExport(w);
          }}
        >
          {t('ui.saves.export')}
        </Button>
        <Button
          variant="quiet"
          onClick={() => {
            setRemoving(w.id);
          }}
        >
          {t('ui.saves.remove')}
        </Button>
      </>
    );

  return (
    <Panel
      title={t('ui.saves.title')}
      actions={
        <Button
          variant="quiet"
          icon="import"
          onClick={() => {
            fileRef.current?.click();
          }}
        >
          {t('ui.saves.import')}
        </Button>
      }
    >
      <input
        ref={fileRef}
        type="file"
        accept=".wsim"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onImport(file);
          e.target.value = '';
        }}
      />
      <div className={css['stack']}>
        {importError !== null && (
          <Notice tone="error">{t('ui.saves.importError', { message: importError })}</Notice>
        )}
        {saved.length === 0 ? (
          <EmptyState title={t('ui.saves.empty')}>{t('ui.saves.emptyHint')}</EmptyState>
        ) : (
          <>
            <ul className={css['saves']}>
              {saved.map((w) => {
                const { name, details } = worldTitle(t, w.params);
                return (
                  <li key={w.id}>
                    <div className={css['world']}>
                      <strong>{name}</strong>
                      <p className={css['meta']}>
                        {details.map((d) => (
                          <span key={d}>{d}</span>
                        ))}
                        <span>{t('ui.saves.until', { year: formatYear(i18n, w.lastYear) })}</span>
                        <span>
                          {t('ui.saves.savedAt', {
                            date: new Date(w.savedAt).toLocaleString(i18n.language, {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            }),
                          })}
                        </span>
                      </p>
                      {w.engineVersion !== ENGINE_VERSION && (
                        <div>
                          <Badge tone="warning">
                            {t('ui.saves.viewOnly', { version: w.engineVersion })}
                          </Badge>
                        </div>
                      )}
                    </div>
                    <div className={css['actions']}>{actions(w)}</div>
                  </li>
                );
              })}
            </ul>
            <p className={css['meta']}>{t('ui.saves.hint')}</p>
          </>
        )}
      </div>
    </Panel>
  );
}
