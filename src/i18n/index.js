import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from '@/locales/en.json'
import hi from '@/locales/hi.json'

const LANG_STORAGE_KEY = 'mediroute_lang'

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'EN', nativeName: 'English' },
  { code: 'hi', label: 'हिन्दी', nativeName: 'हिन्दी' },
]

function getSavedLanguage() {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY)
    if (saved && SUPPORTED_LANGUAGES.some((l) => l.code === saved)) {
      return saved
    }
  } catch {
    // Ignore storage errors
  }
  return 'en'
}

const initialLng = getSavedLanguage()

if (typeof document !== 'undefined') {
  document.documentElement.lang = initialLng
}

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    hi: { translation: hi },
  },
  lng: initialLng,
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
})

i18n.on('languageChanged', (lng) => {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lng
  }
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lng)
  } catch {
    // Ignore storage errors
  }
})

export default i18n
