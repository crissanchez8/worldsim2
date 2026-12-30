// Idioma de toda la app (P1.6): cambia la interfaz y los textos de los eventos al instante.
import { type Language, LANGUAGES } from '@ws/i18n';
import { Segmented } from '@ws/ui/components';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

export function LanguageToggle() {
  const { t, i18n } = useTranslation();
  const current = (i18n.resolvedLanguage ?? i18n.language) as Language;
  useEffect(() => {
    document.documentElement.lang = current;
  }, [current]);
  return (
    <Segmented
      label={t('language.label')}
      size="compact"
      value={current}
      onChange={(lng) => {
        void i18n.changeLanguage(lng);
      }}
      options={LANGUAGES.map((lng) => ({ value: lng, label: t(`language.${lng}`) }))}
    />
  );
}
