import { useTranslation } from 'react-i18next';

// Switches between Arabic and English. Its text is the name of the other language.
export function LanguageButton() {
  const { t, i18n } = useTranslation();
  const otherLanguage = i18n.language === 'ar' ? 'en' : 'ar';

  return (
    <button
      className="btn btn--quiet"
      type="button"
      onClick={() => i18n.changeLanguage(otherLanguage)}
    >
      {t('otherLanguage')}
    </button>
  );
}
