import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import vi from './locales/vi.json';

const STORAGE_KEY = 'tupleloom-settings';

function detectInitialLanguage(): 'vi' | 'en' {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { state?: { settings?: { general?: { language?: string } } } };
      const lang = parsed?.state?.settings?.general?.language;
      if (lang === 'vi' || lang === 'en') {
        return lang;
      }
    }
  } catch {
    // Fallback to default language if localStorage is unavailable
  }
  return 'en';
}

void i18n.use(initReactI18next).init({
  resources: {
    vi: { translation: vi },
    en: { translation: en },
  },
  lng: typeof window !== 'undefined' ? detectInitialLanguage() : 'en',
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
});

export default i18n;
