import { WorldTitle } from '@ws/ui/layout';
import type { WorldParams } from '@ws/worldgen';
import { useTranslation } from 'react-i18next';
import { worldTitle } from '../ui/world-title';
import css from './world.module.css';

/** Izquierda de la barra: la app (vuelve a "Crear") y el mundo abierto. */
export function HomeTitle({
  params,
  heading = false,
}: {
  readonly params: WorldParams;
  readonly heading?: boolean;
}) {
  const { t, i18n } = useTranslation();
  return (
    <div className={css['titleRow']}>
      <a href="/" className={css['home']} title={t('ui.world.create')}>
        {t('app.name')}
      </a>
      <WorldTitle heading={heading} {...worldTitle(t, i18n, params)} />
    </div>
  );
}
