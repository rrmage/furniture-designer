export type LocaleCode =
  | 'en'
  | 'ru'
  | 'uk'
  | 'es'
  | 'zh'
  | 'de'
  | 'fr'
  | 'pt'
  | 'ja'
  | 'it';

export interface LocaleInfo {
  code: LocaleCode;
  shortLabel: string;
  nativeName: string;
  englishName: string;
  /** Short statistical context displayed in the selector tooltip */
  regionHint: string;
}

export const LOCALE_LIST: readonly LocaleInfo[] = [
  { code: 'en', shortLabel: 'EN', nativeName: 'English', englishName: 'English', regionHint: 'Global' },
  { code: 'zh', shortLabel: 'ZH', nativeName: '简体中文', englishName: 'Chinese (Simplified)', regionHint: 'China · Global' },
  { code: 'es', shortLabel: 'ES', nativeName: 'Español', englishName: 'Spanish', regionHint: 'Spain · LatAm' },
  { code: 'fr', shortLabel: 'FR', nativeName: 'Français', englishName: 'French', regionHint: 'France · Global' },
  { code: 'de', shortLabel: 'DE', nativeName: 'Deutsch', englishName: 'German', regionHint: 'DACH' },
  { code: 'pt', shortLabel: 'PT', nativeName: 'Português', englishName: 'Portuguese', regionHint: 'Brazil · Portugal' },
  { code: 'ru', shortLabel: 'RU', nativeName: 'Русский', englishName: 'Russian', regionHint: 'CIS · Global' },
  { code: 'uk', shortLabel: 'UK', nativeName: 'Українська', englishName: 'Ukrainian', regionHint: 'Ukraine' },
  { code: 'ja', shortLabel: 'JA', nativeName: '日本語', englishName: 'Japanese', regionHint: 'Japan' },
  { code: 'it', shortLabel: 'IT', nativeName: 'Italiano', englishName: 'Italian', regionHint: 'Italy' },
] as const;

export type TranslationParams = Record<string, string | number>;
