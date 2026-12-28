import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

/** Título de la pestaña: primero la pantalla, después la app (WCAG 2.4.2). */
export function usePageTitle(title: string): void {
  const { t } = useTranslation();
  const app = t('app.name');
  useEffect(() => {
    document.title = title ? `${title} · ${app}` : app;
  }, [title, app]);
}
