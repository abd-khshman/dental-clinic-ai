import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import { translations } from './translations.js';

const STORAGE_KEY = 'clinic-language';

function getSavedLanguage() {
  return localStorage.getItem(STORAGE_KEY) === 'en' ? 'en' : 'ar'; // Arabic is the default
}

// React only controls what is inside <div id="root">, so <html> and the tab title are updated here.
function applyLanguage(language) {
  document.documentElement.lang = language;
  document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  document.title = i18next.t('clinicName');
  localStorage.setItem(STORAGE_KEY, language);
}

// Runs once at the start, and again each time the language changes.
// It must come before init, or the first run would be missed.
i18next.on('languageChanged', applyLanguage);

i18next.use(initReactI18next).init({
  resources: translations,
  lng: getSavedLanguage(),
  fallbackLng: 'ar', // used when a text is missing in the current language
  interpolation: { escapeValue: false }, // React already protects against HTML inside texts
});
