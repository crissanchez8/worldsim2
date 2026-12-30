// Compartir (P1.7): el link con los parámetros del mundo y la versión del motor, las huellas (hash
// del mundo y del estado final) para comparar el mismo link en otro navegador, y el archivo `.wsim`.
import { ENGINE_VERSION } from '@ws/core';
import { formatYear } from '@ws/i18n';
import { Button, Fact, Facts, Notice, Popover, TextField, useToast } from '@ws/ui/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { downloadFile, wsimName } from '../storage/files';
import { useUi } from '../ui/store';
import { shareUrl } from '../ui/world-url';
import css from './world.module.css';

export function ShareButton() {
  const { t } = useTranslation();
  const ready = useUi((s) => s.session !== null && s.status !== null);
  return (
    <Popover
      title={t('ui.share.title')}
      closeLabel={t('ui.close')}
      trigger={
        <Button variant="quiet" icon="share" disabled={!ready}>
          {t('ui.share.button')}
        </Button>
      }
    >
      <ShareBody />
    </Popover>
  );
}

function ShareBody() {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const world = useUi((s) => s.world);
  const session = useUi((s) => s.session);
  const status = useUi((s) => s.status);
  const [failed, setFailed] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [computing, setComputing] = useState(false);
  const [finalHash, setFinalHash] = useState<string | null>(null);
  if (!world || !session || !status) return null;
  const url = shareUrl(window.location.origin, world.params);
  const finished = status.head >= status.endK;

  const copy = () => {
    setFailed(false);
    navigator.clipboard.writeText(url).then(
      () => {
        toast(t('ui.share.copied'));
      },
      () => {
        setFailed(true);
      },
    );
  };
  const onExport = () => {
    setExporting(true);
    session
      .save()
      .then(
        (saved) => {
          downloadFile(saved.bytes, wsimName(world.params.seed, world.params.size, saved.year));
        },
        (error: unknown) => {
          const message = error instanceof Error ? error.message : String(error);
          toast(t('live.saves.error', { message }), 'error');
        },
      )
      .finally(() => {
        setExporting(false);
      });
  };
  return (
    <div className={css['stack']}>
      <TextField
        label={t('ui.share.link')}
        hint={t('ui.share.hint', { version: ENGINE_VERSION })}
        value={url}
        readOnly
        action={
          <Button icon="copy" onClick={copy}>
            {t('ui.share.copy')}
          </Button>
        }
      />
      {failed && <Notice tone="warning">{t('ui.share.copyFailed')}</Notice>}
      <Facts>
        <Fact label={t('ui.share.worldHash')}>
          <code className={css['code']}>{world.hash}</code>
        </Fact>
        <Fact label={t('ui.share.finalHash')}>
          {!finished ? (
            t('ui.share.notFinished', { year: formatYear(i18n, session.yearAt(status.endK)) })
          ) : finalHash ? (
            <code className={css['code']}>{finalHash}</code>
          ) : (
            <Button
              size="compact"
              busy={computing}
              onClick={() => {
                setComputing(true);
                void session
                  .fullState(status.endK)
                  .then((r) => {
                    setFinalHash(r.hash);
                  })
                  .finally(() => {
                    setComputing(false);
                  });
              }}
            >
              {t('ui.share.computeFinal')}
            </Button>
          )}
        </Fact>
      </Facts>
      {status.canContinue && (
        <div>
          <Button icon="export" busy={exporting} onClick={onExport}>
            {t('ui.share.export')}
          </Button>
        </div>
      )}
    </div>
  );
}
