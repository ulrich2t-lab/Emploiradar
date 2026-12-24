import {createContext, useContext, useEffect, useState, type ReactNode} from 'react';
import {
  SUPPORTED_LANGUAGES,
  TRANSLATIONS,
  type AppLanguageCode,
  type UiStrings,
} from './translations.ts';

const STORAGE_KEY = 'capemploi_lang_v1';

interface LanguageContextValue {
  lang: AppLanguageCode;
  setLang: (code: AppLanguageCode) => void;
  t: UiStrings;
  dir: 'ltr' | 'rtl';
  translating: boolean;
  setTranslating: (value: boolean) => void;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'fr',
  setLang: () => {},
  t: TRANSLATIONS.fr,
  dir: 'ltr',
  translating: false,
  setTranslating: () => {},
});

function loadInitialLanguage(): AppLanguageCode {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) as AppLanguageCode | null;
    if (saved && saved in TRANSLATIONS) return saved;
  } catch {
    // ignore storage errors
  }
  return 'fr';
}

export function LanguageProvider({children}: {children: ReactNode}) {
  const [lang, setLangState] = useState<AppLanguageCode>(() => loadInitialLanguage());
  const [translating, setTranslating] = useState(false);

  const currentMeta =
    SUPPORTED_LANGUAGES.find((l) => l.code === lang) ?? SUPPORTED_LANGUAGES[0];

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // ignore storage errors
    }
    document.documentElement.lang = lang;
    document.documentElement.dir = currentMeta.dir;
  }, [lang, currentMeta.dir]);

  const setLang = (code: AppLanguageCode) => {
    if (code in TRANSLATIONS) {
      setLangState(code);
    }
  };

  return (
    <LanguageContext.Provider
      value={{
        lang,
        setLang,
        t: TRANSLATIONS[lang],
        dir: currentMeta.dir,
        translating,
        setTranslating,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
