// Ayuda de la vista en vivo: idioma y atajos, con el interruptor de los de una sola tecla.
import { Dialog, IconButton, Kbd, Segmented } from '@ws/ui/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { singleKeys } from '../ui/keys';
import { LanguageToggle } from '../ui/LanguageToggle';
import { useUi } from '../ui/store';
import css from './world.module.css';

export function HelpDialog() {
  const { t } = useTranslation();
  const open = useUi((s) => s.helpOpen);
  const patch = useUi((s) => s.patch);
  const [on, setOn] = useState(singleKeys.enabled);
  const shortcuts = [
    { keys: [t('ui.help.keys.space')], does: t('ui.help.pause') },
    { keys: ['1', '2', '3', '4'], does: t('ui.help.speed') },
    { keys: ['←', '→'], does: t('ui.help.years') },
    { keys: ['⇧', '←', '→'], does: t('ui.help.manyYears') },
    { keys: ['M'], does: t('ui.help.mode') },
    { keys: ['['], does: t('ui.help.rail') },
    { keys: [t('ui.help.keys.drag'), 'W', 'A', 'S', 'D'], does: t('ui.help.move') },
    { keys: ['Q', 'E'], does: t('ui.help.turn') },
    { keys: [t('ui.help.keys.wheel'), '+', '−'], does: t('ui.help.zoom') },
    { keys: [t('ui.help.keys.esc')], does: t('ui.help.closeCard') },
    { keys: ['?'], does: t('ui.help.help') },
  ];
  return (
    <Dialog
      title={t('ui.help.button')}
      closeLabel={t('ui.close')}
      open={open}
      onOpenChange={(helpOpen) => {
        patch({ helpOpen });
      }}
      trigger={<IconButton icon="help" label={t('ui.help.button')} />}
    >
      <table className={css['help']}>
        <tbody>
          {shortcuts.map((s) => (
            <tr key={s.does}>
              <th scope="row">{s.does}</th>
              <td>
                <span className={css['keys']}>
                  {s.keys.map((key) => (
                    <Kbd key={key}>{key}</Kbd>
                  ))}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className={css['stack']}>
        <div>
          <p>{t('ui.help.singleKey')}</p>
          <p className={css['muted']}>{t('ui.help.singleKeyHint')}</p>
        </div>
        {/* En fila: así el selector mide lo que sus opciones. */}
        <div className={css['keys']}>
          <Segmented
            label={t('ui.help.singleKey')}
            value={on ? 'on' : 'off'}
            onChange={(value) => {
              singleKeys.set(value === 'on');
              setOn(value === 'on');
            }}
            options={[
              { value: 'on', label: t('ui.help.on') },
              { value: 'off', label: t('ui.help.off') },
            ]}
          />
        </div>
        <div className={css['keys']}>
          <LanguageToggle />
        </div>
      </div>
    </Dialog>
  );
}
