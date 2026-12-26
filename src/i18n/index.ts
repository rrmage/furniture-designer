import { create } from 'zustand';
import { en, type TranslationDict, type TranslationKey } from './locales/en';
import { ru } from './locales/ru';
import { uk } from './locales/uk';
import { es } from './locales/es';
import { zh } from './locales/zh';
import { de } from './locales/de';
import { fr } from './locales/fr';
import { pt } from './locales/pt';
import { ja } from './locales/ja';
import { it } from './locales/it';
import { LOCALE_LIST, type LocaleCode, type TranslationParams } from './types';
import { translateCatalogItemName } from './catalogTranslations';

export { LOCALE_LIST, translateCatalogItemName };
export type { LocaleCode, TranslationKey, TranslationParams };

const STORAGE_KEY = 'furniture-designer-locale';

const DICTIONARIES: Record<LocaleCode, TranslationDict> = {
  en,
  ru,
  uk,
  es,
  zh,
  de,
  fr,
  pt,
  ja,
  it,
};

const VALID_LOCALES = new Set<LocaleCode>(LOCALE_LIST.map((l) => l.code));

function isLocaleCode(value: string | null | undefined): value is LocaleCode {
  return typeof value === 'string' && VALID_LOCALES.has(value as LocaleCode);
}

function detectInitialLocale(): LocaleCode {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (isLocaleCode(saved)) return saved;
  } catch {
    // Ignore storage errors
  }

  if (typeof navigator !== 'undefined') {
    const candidates = navigator.languages && navigator.languages.length > 0
      ? navigator.languages
      : [navigator.language];
    for (const raw of candidates) {
      if (!raw) continue;
      const base = raw.toLowerCase().split(/[-_]/)[0];
      if (isLocaleCode(base)) return base;
    }
  }
  return 'en';
}

function applyDocumentMeta(locale: LocaleCode): void {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = locale;
  const title = DICTIONARIES[locale]['app.title'];
  if (title) document.title = title;
}

function interpolate(template: string, params?: TranslationParams): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, key: string) => {
    const value = params[key];
    return value === undefined ? match : String(value);
  });
}

export function translate(
  locale: LocaleCode,
  key: TranslationKey,
  params?: TranslationParams
): string {
  const dict = DICTIONARIES[locale] || en;
  const raw = dict[key] ?? en[key] ?? key;
  return interpolate(raw, params);
}

export function translateCategory(locale: LocaleCode, category: string): string {
  const candidate = `cat.${category}` as TranslationKey;
  if (candidate in en) {
    return translate(locale, candidate);
  }
  return category;
}

interface I18nState {
  locale: LocaleCode;
  setLocale: (locale: LocaleCode) => void;
  t: (key: TranslationKey, params?: TranslationParams) => string;
}

const initialLocale = detectInitialLocale();
applyDocumentMeta(initialLocale);

export const useI18n = create<I18nState>((set, get) => ({
  locale: initialLocale,
  setLocale: (locale: LocaleCode) => {
    if (!isLocaleCode(locale)) return;
    try {
      localStorage.setItem(STORAGE_KEY, locale);
    } catch {
      // Ignore storage errors
    }
    applyDocumentMeta(locale);
    set({ locale });
  },
  t: (key: TranslationKey, params?: TranslationParams) => translate(get().locale, key, params),
}));
