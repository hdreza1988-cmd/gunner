import { CAMPAIGN_REGIONS, LEVELS_PER_REGION, getRegionForStage } from '../data/campaign';
import { AbilityId, BuildingType, KeyType, LanguageCode } from '../types/game';
import { AR_BUNDLE } from './locales/ar';
import { EN_BUNDLE } from './locales/en';
import { ES_BUNDLE } from './locales/es';
import { FA_BUNDLE } from './locales/fa';
import { RU_BUNDLE } from './locales/ru';
import { TR_BUNDLE } from './locales/tr';
import { WORLD_LOCALES } from './locales/worldLocales';
import { TranslationBundle } from './types';

export const TRANSLATION_BUNDLES: Record<LanguageCode, TranslationBundle> = {
  en: EN_BUNDLE,
  fa: FA_BUNDLE,
  ar: AR_BUNDLE,
  tr: TR_BUNDLE,
  es: ES_BUNDLE,
  ru: RU_BUNDLE,
  ...WORLD_LOCALES,
};

export const SUPPORTED_LANGUAGES: Array<{ code: LanguageCode; nativeName: string; englishName: string; dir: 'ltr' | 'rtl' }> = [
  { code: 'en', nativeName: EN_BUNDLE.meta.nativeName, englishName: 'English', dir: EN_BUNDLE.meta.dir },
  { code: 'fa', nativeName: FA_BUNDLE.meta.nativeName, englishName: 'Persian', dir: FA_BUNDLE.meta.dir },
  { code: 'ar', nativeName: AR_BUNDLE.meta.nativeName, englishName: 'Arabic', dir: AR_BUNDLE.meta.dir },
  { code: 'es', nativeName: ES_BUNDLE.meta.nativeName, englishName: 'Spanish', dir: ES_BUNDLE.meta.dir },
  { code: 'fr', nativeName: WORLD_LOCALES.fr.meta.nativeName, englishName: 'French', dir: WORLD_LOCALES.fr.meta.dir },
  { code: 'de', nativeName: WORLD_LOCALES.de.meta.nativeName, englishName: 'German', dir: WORLD_LOCALES.de.meta.dir },
  { code: 'pt', nativeName: WORLD_LOCALES.pt.meta.nativeName, englishName: 'Portuguese', dir: WORLD_LOCALES.pt.meta.dir },
  { code: 'it', nativeName: WORLD_LOCALES.it.meta.nativeName, englishName: 'Italian', dir: WORLD_LOCALES.it.meta.dir },
  { code: 'ru', nativeName: RU_BUNDLE.meta.nativeName, englishName: 'Russian', dir: RU_BUNDLE.meta.dir },
  { code: 'tr', nativeName: TR_BUNDLE.meta.nativeName, englishName: 'Turkish', dir: TR_BUNDLE.meta.dir },
  { code: 'zh', nativeName: WORLD_LOCALES.zh.meta.nativeName, englishName: 'Chinese', dir: WORLD_LOCALES.zh.meta.dir },
  { code: 'ja', nativeName: WORLD_LOCALES.ja.meta.nativeName, englishName: 'Japanese', dir: WORLD_LOCALES.ja.meta.dir },
  { code: 'ko', nativeName: WORLD_LOCALES.ko.meta.nativeName, englishName: 'Korean', dir: WORLD_LOCALES.ko.meta.dir },
  { code: 'hi', nativeName: WORLD_LOCALES.hi.meta.nativeName, englishName: 'Hindi', dir: WORLD_LOCALES.hi.meta.dir },
  { code: 'ur', nativeName: WORLD_LOCALES.ur.meta.nativeName, englishName: 'Urdu', dir: WORLD_LOCALES.ur.meta.dir },
  { code: 'id', nativeName: WORLD_LOCALES.id.meta.nativeName, englishName: 'Indonesian', dir: WORLD_LOCALES.id.meta.dir },
  { code: 'vi', nativeName: WORLD_LOCALES.vi.meta.nativeName, englishName: 'Vietnamese', dir: WORLD_LOCALES.vi.meta.dir },
  { code: 'th', nativeName: WORLD_LOCALES.th.meta.nativeName, englishName: 'Thai', dir: WORLD_LOCALES.th.meta.dir },
  { code: 'pl', nativeName: WORLD_LOCALES.pl.meta.nativeName, englishName: 'Polish', dir: WORLD_LOCALES.pl.meta.dir },
  { code: 'nl', nativeName: WORLD_LOCALES.nl.meta.nativeName, englishName: 'Dutch', dir: WORLD_LOCALES.nl.meta.dir },
  { code: 'uk', nativeName: WORLD_LOCALES.uk.meta.nativeName, englishName: 'Ukrainian', dir: WORLD_LOCALES.uk.meta.dir },
  { code: 'he', nativeName: WORLD_LOCALES.he.meta.nativeName, englishName: 'Hebrew', dir: WORLD_LOCALES.he.meta.dir },
  { code: 'sv', nativeName: WORLD_LOCALES.sv.meta.nativeName, englishName: 'Swedish', dir: WORLD_LOCALES.sv.meta.dir },
  { code: 'bn', nativeName: WORLD_LOCALES.bn.meta.nativeName, englishName: 'Bengali', dir: WORLD_LOCALES.bn.meta.dir },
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
  const safeStage = Math.max(1, Math.floor(stageNumber));
  const region = getRegionForStage(safeStage);
  const levelInRegion = ((safeStage - 1) % LEVELS_PER_REGION) + 1;
  const cycle = Math.floor((safeStage - 1) / (CAMPAIGN_REGIONS.length * LEVELS_PER_REGION));
  const regionName = b.campaign.regionNames[region.index] ?? EN_BUNDLE.campaign.regionNames[region.index];
  return cycle > 0 ? `${regionName} · ${levelInRegion} (+${cycle})` : `${regionName} · ${levelInRegion}`;
}

export function getLocalizedRuinName(lang: LanguageCode, ruinType: KeyType, variantIdx: number): string {
  const b = getTranslations(lang);
  const list = b.catalog.ruinNames[ruinType] ?? EN_BUNDLE.catalog.ruinNames[ruinType];
  return list[Math.abs(variantIdx) % list.length];
}

export function getLocalizedBuildingName(lang: LanguageCode, buildingType: BuildingType, nameIndex = 0): string {
  const b = getTranslations(lang);
  const list = b.catalog.buildingNames[buildingType] ?? EN_BUNDLE.catalog.buildingNames[buildingType];
  return list[Math.abs(nameIndex) % list.length];
}

export function getLocalizedAbility(lang: LanguageCode, id: AbilityId) {
  const b = getTranslations(lang);
  return b.catalog.abilities[id] ?? EN_BUNDLE.catalog.abilities[id];
}
