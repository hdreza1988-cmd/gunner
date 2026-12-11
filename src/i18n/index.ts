import { AbilityId, KeyType, LanguageCode } from '../types/game';
import { AR_BUNDLE } from './locales/ar';
import { EN_BUNDLE } from './locales/en';
import { ES_BUNDLE } from './locales/es';
import { FA_BUNDLE } from './locales/fa';
import { RU_BUNDLE } from './locales/ru';
import { TR_BUNDLE } from './locales/tr';
import { TranslationBundle } from './types';

export const TRANSLATION_BUNDLES: Record<LanguageCode, TranslationBundle> = {
  en: EN_BUNDLE,
  fa: FA_BUNDLE,
  ar: AR_BUNDLE,
  tr: TR_BUNDLE,
  es: ES_BUNDLE,
  ru: RU_BUNDLE,
};

export const SUPPORTED_LANGUAGES: Array<{ code: LanguageCode; nativeName: string; dir: 'ltr' | 'rtl' }> = [
  { code: 'en', nativeName: EN_BUNDLE.meta.nativeName, dir: EN_BUNDLE.meta.dir },
  { code: 'fa', nativeName: FA_BUNDLE.meta.nativeName, dir: FA_BUNDLE.meta.dir },
  { code: 'ar', nativeName: AR_BUNDLE.meta.nativeName, dir: AR_BUNDLE.meta.dir },
  { code: 'tr', nativeName: TR_BUNDLE.meta.nativeName, dir: TR_BUNDLE.meta.dir },
  { code: 'es', nativeName: ES_BUNDLE.meta.nativeName, dir: ES_BUNDLE.meta.dir },
  { code: 'ru', nativeName: RU_BUNDLE.meta.nativeName, dir: RU_BUNDLE.meta.dir },
];

export function detectDeviceLanguage(): LanguageCode {
  if (typeof navigator === 'undefined') return 'en';
  const candidates = navigator.languages && navigator.languages.length > 0 ? navigator.languages : [navigator.language];
  for (const raw of candidates) {
    if (!raw) continue;
    const base = raw.toLowerCase().split(/[-_]/)[0] as LanguageCode;
    if (base in TRANSLATION_BUNDLES) {
      return base;
    }
  }
  return 'en';
}

export function getTranslations(lang: LanguageCode): TranslationBundle {
  return TRANSLATION_BUNDLES[lang] ?? EN_BUNDLE;
}

export function applyDocumentLocale(lang: LanguageCode) {
  if (typeof document === 'undefined') return;
  const bundle = getTranslations(lang);
  document.documentElement.lang = bundle.meta.code;
  document.documentElement.dir = bundle.meta.dir;
}

export function formatTemplate(tpl: string, vars: Record<string, string | number>): string {
  return tpl.replace(/\{(\w+)\}/g, (_, key) => String(vars[key] ?? ''));
}

export function getLocalizedStageTitle(lang: LanguageCode, stageNumber: number): string {
  const b = getTranslations(lang);
  const idx = (stageNumber - 1) % b.catalog.stages.length;
  const tier = Math.floor((stageNumber - 1) / b.catalog.stages.length);
  const base = b.catalog.stages[idx] ?? EN_BUNDLE.catalog.stages[idx];
  return tier > 0 ? `${base} · ${tier + 1}` : base;
}

export function getLocalizedRuinName(lang: LanguageCode, ruinType: KeyType, variantIdx: number): string {
  const b = getTranslations(lang);
  const list = b.catalog.ruinNames[ruinType] ?? EN_BUNDLE.catalog.ruinNames[ruinType];
  return list[Math.abs(variantIdx) % list.length];
}

export function getLocalizedAbility(lang: LanguageCode, id: AbilityId) {
  const b = getTranslations(lang);
  return b.catalog.abilities[id] ?? EN_BUNDLE.catalog.abilities[id];
}
