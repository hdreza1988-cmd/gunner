import { ChevronLeft, ChevronRight, Crosshair, Globe, Languages, Package, Settings, Shield, Target } from 'lucide-react';
import { useEffect } from 'react';
import { getStageConfig } from '../data/stages';
import { WEAPONS_CATALOG } from '../data/weapons';
import { SUPPORTED_LANGUAGES, getLocalizedStageTitle, getTranslations } from '../i18n';
import { isMobileLikeViewport, tryLockLandscape } from '../systems/orientation';
import { computePlayerStats } from '../systems/statCalculator';
import { LanguageCode, SaveData } from '../types/game';

interface TitleScreenProps {
  save: SaveData;
  selectedStage: number;
  onSelectStage: (stage: number) => void;
  onStartMission: () => void;
  onOpenPanel: (panel: 'armory' | 'store' | 'missions' | 'online' | 'settings') => void;
  onChangeLanguage: (lang: LanguageCode) => void;
}

export function TitleScreen({
  save,
  selectedStage,
  onSelectStage,
  onStartMission,
  onOpenPanel,
  onChangeLanguage,
}: TitleScreenProps) {
  const lang = save.settings.language;
  const t = getTranslations(lang);
  const isRtl = t.meta.dir === 'rtl';

  const stats = computePlayerStats(save);
  const stageCfg = getStageConfig(selectedStage);
  const stageTitle = getLocalizedStageTitle(lang, selectedStage);
  const biomeLabel = t.enums.biomes[stageCfg.biome] ?? stageCfg.biome;
  const bossName = t.catalog.enemies[stageCfg.bossId] ?? stageCfg.bossName;
  const weaponCfg = WEAPONS_CATALOG[save.equippedWeaponId] ?? WEAPONS_CATALOG.m9_service;
  const weaponName = t.catalog.weapons[weaponCfg.id]?.name ?? weaponCfg.name;
  const unclaimedMissions = save.missions.filter((m) => m.progress >= m.target && !m.claimed).length;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON' || tag === 'SELECT') return;
        e.preventDefault();
        onStartMission();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStartMission]);

  const handleDeploy = () => {
    if (isMobileLikeViewport()) {
      tryLockLandscape().catch(() => {});
    }
    onStartMission();
  };

  const PrevIcon = isRtl ? ChevronRight : ChevronLeft;
  const NextIcon = isRtl ? ChevronLeft : ChevronRight;

  return (
    <div
      dir={t.meta.dir}
      className="relative w-full h-full overflow-hidden bg-[#0B0E11] flex flex-col justify-between safe-area-overlay"
    >
      {/* Cinematic Key Art Backdrop */}
      <img
        src="/src/assets/images/military_title_backdrop_1796998172269.jpg"
        alt="Abandoned military perimeter at dusk"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-right opacity-85 pointer-events-none"
      />
      <div
        className={`absolute inset-0 pointer-events-none ${
          isRtl
            ? 'bg-gradient-to-l from-[#0B0E11] via-[#0B0E11]/88 to-transparent'
            : 'bg-gradient-to-r from-[#0B0E11] via-[#0B0E11]/88 to-transparent'
        }`}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#0B0E11]/92 via-transparent to-[#0B0E11]/60 pointer-events-none" />

      {/* Top Resource & Operator Strip */}
      <header className="relative z-10 flex items-center justify-between gap-2 px-2 sm:px-6 pt-1 sm:pt-3 pb-1 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/src/assets/images/operator_portrait_1796998171525.jpg"
            alt="Operator portrait"
            referrerPolicy="no-referrer"
            className="w-8 h-8 sm:w-10 sm:h-10 rounded object-cover border border-stone-700/70 shrink-0"
          />
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-semibold text-stone-100 tracking-wide truncate">{save.callsign}</div>
            <div className="text-[11px] sm:text-xs text-stone-400 tabular-nums truncate">
              {t.common.power} {stats.totalPower} <span aria-hidden="true">·</span> {t.title.bestStageLabel} {save.highestCompletedStage}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-4 text-xs sm:text-sm font-mono-num text-stone-200 shrink-0">
          <div>
            <span className="text-stone-400 text-[10px] sm:text-xs me-1 font-sans">{t.common.coins}</span>
            <span className="text-amber-400 font-semibold">{save.coins.toLocaleString()}</span>
          </div>
          <div>
            <span className="text-stone-400 text-[10px] sm:text-xs me-1 font-sans">{t.common.gems}</span>
            <span className="text-sky-400 font-semibold">{save.gems.toLocaleString()}</span>
          </div>
          <div className="hidden md:block">
            <span className="text-stone-400 text-xs me-1 font-sans">{t.common.score}</span>
            <span className="text-emerald-400 font-semibold">{save.competitiveScore.toLocaleString()}</span>
          </div>

          <label className="flex items-center gap-1 bg-[#14191F]/90 border border-stone-700/80 rounded px-2 py-1 text-[11px] font-sans text-stone-200">
            <Languages className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <select
              value={lang}
              onChange={(e) => onChangeLanguage(e.target.value as LanguageCode)}
              aria-label={t.settings.languageTitle}
              className="bg-transparent text-stone-100 focus:outline-none cursor-pointer"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code} className="bg-[#14191F] text-stone-100">
                  {l.nativeName}
                </option>
              ))}
            </select>
          </label>
        </div>
      </header>

      {/* Main Content: Adaptive Split on Mobile Landscape (no clipping under 460px height) + Classic Left Framing on Tall Desktop */}
      <main className="relative z-10 flex-1 min-h-0 flex items-center px-2 sm:px-6 overflow-y-auto tactical-scroll">
        <div className="w-full max-w-6xl mx-auto grid grid-cols-1 sm:grid-cols-12 [@media(min-height:660px)]:grid-cols-1 gap-3 sm:gap-5 items-center py-1">
          {/* Brand Title & Tagline Column */}
          <div className="sm:col-span-6 [@media(min-height:660px)]:max-w-lg space-y-1.5 sm:space-y-3">
            {lang === 'en' ? (
              <svg viewBox="0 0 460 112" className="w-full max-w-[230px] sm:max-w-[360px] h-auto" aria-label={t.common.appTitle}>
                <g fill="none" stroke="#D97706" strokeWidth="1.5" opacity="0.85">
                  <path d="M2 16 L2 2 L16 2" />
                  <path d="M444 2 L458 2 L458 16" />
                  <line x1="2" y1="102" x2="170" y2="102" stroke="#6B7A58" strokeWidth="2" />
                </g>
                <text x="6" y="52" fill="#F5F5F4" fontFamily="Oswald, sans-serif" fontWeight="700" fontSize="48" letterSpacing="4">
                  MILITARY
                </text>
                <text x="6" y="96" fill="#D97706" fontFamily="Oswald, sans-serif" fontWeight="700" fontSize="42" letterSpacing="6">
                  SURVIVAL
                </text>
              </svg>
            ) : (
              <div className="space-y-1.5">
                <h1 className="font-display text-2xl sm:text-4xl lg:text-5xl font-bold text-amber-400 leading-tight">
                  {t.common.appTitle}
                </h1>
                <div className="w-28 h-0.5 bg-[#6B7A58]" />
              </div>
            )}
            <p className="text-[11px] sm:text-sm text-stone-300 leading-snug sm:leading-relaxed max-w-md line-clamp-2 sm:line-clamp-none">
              {t.title.tagline}
            </p>
          </div>

          {/* Stage Selector + Primary Deploy + 5-Action Navigation Column */}
          <div className="sm:col-span-6 [@media(min-height:660px)]:max-w-md w-full space-y-2 sm:space-y-3">
            <div className="bg-[#14191F]/92 border border-stone-800 rounded-md p-2.5 sm:p-4 space-y-2 sm:space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onSelectStage(Math.max(1, selectedStage - 1))}
                  disabled={selectedStage <= 1}
                  className="p-1.5 sm:p-2 rounded bg-stone-900/90 border border-stone-700/70 text-stone-200 hover:border-amber-500/70 disabled:opacity-35 transition-colors cursor-pointer shrink-0"
                  aria-label={`${t.title.stageLabel} -`}
                >
                  <PrevIcon className="w-4 h-4" />
                </button>

                <div className="text-center px-2 min-w-0 flex-1">
                  <div className="text-[10px] sm:text-xs text-amber-400 font-medium tracking-wider truncate">
                    {t.title.stageLabel} {stageCfg.stageNumber} <span aria-hidden="true">·</span> {biomeLabel}
                  </div>
                  <div className="text-xs sm:text-base font-semibold text-stone-100 truncate">{stageTitle}</div>
                  <div className="text-[10px] sm:text-xs text-stone-400 tabular-nums mt-0.5 truncate">
                    {t.title.limitLabel}{' '}
                    <span dir="ltr">
                      {String(Math.floor(stageCfg.timeLimitSeconds / 60)).padStart(2, '0')}:
                      {String(stageCfg.timeLimitSeconds % 60).padStart(2, '0')}
                    </span>{' '}
                    <span aria-hidden="true">·</span> {t.title.bossLabel}: {bossName}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectStage(Math.min(save.highestCompletedStage + 1, selectedStage + 1))}
                  disabled={selectedStage > save.highestCompletedStage}
                  className="p-1.5 sm:p-2 rounded bg-stone-900/90 border border-stone-700/70 text-stone-200 hover:border-amber-500/70 disabled:opacity-35 transition-colors cursor-pointer shrink-0"
                  aria-label={`${t.title.stageLabel} +`}
                >
                  <NextIcon className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center justify-between text-[11px] sm:text-xs text-stone-400 pt-1.5 border-t border-stone-800/80 gap-2">
                <span className="truncate">
                  {t.title.weaponLabel}: {weaponName}
                </span>
                <span className="tabular-nums shrink-0">
                  {t.title.recPowerLabel} {stageCfg.recommendedPower}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDeploy}
              className="w-full py-2.5 sm:py-3.5 px-5 rounded-md bg-amber-600 hover:bg-amber-500 active:scale-[0.99] text-stone-950 font-display text-base sm:text-xl font-bold tracking-wider uppercase transition-all flex items-center justify-center gap-2 shadow-lg shadow-amber-950/40 cursor-pointer"
            >
              <Crosshair className="w-4 h-4 sm:w-5 sm:h-5" />
              <span>{t.title.deployBtn}</span>
            </button>

            <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => onOpenPanel('armory')}
                className="py-1.5 sm:py-2.5 px-1 sm:px-2 rounded bg-[#14191F]/92 hover:bg-stone-800 border border-stone-700/70 text-stone-200 text-[10px] sm:text-xs font-medium flex flex-col items-center gap-0.5 sm:gap-1 transition-colors cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400" />
                <span className="truncate max-w-full">{t.title.navArmory}</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenPanel('store')}
                className="py-1.5 sm:py-2.5 px-1 sm:px-2 rounded bg-[#14191F]/92 hover:bg-stone-800 border border-stone-700/70 text-stone-200 text-[10px] sm:text-xs font-medium flex flex-col items-center gap-0.5 sm:gap-1 transition-colors cursor-pointer"
              >
                <Package className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-400" />
                <span className="truncate max-w-full">{t.title.navStore}</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenPanel('missions')}
                className="relative py-1.5 sm:py-2.5 px-1 sm:px-2 rounded bg-[#14191F]/92 hover:bg-stone-800 border border-stone-700/70 text-stone-200 text-[10px] sm:text-xs font-medium flex flex-col items-center gap-0.5 sm:gap-1 transition-colors cursor-pointer"
              >
                <Target className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400" />
                <span className="truncate max-w-full">{t.title.navMissions}</span>
                {unclaimedMissions > 0 && (
                  <span className="absolute -top-1.5 -end-1 w-4 h-4 rounded-full bg-amber-500 text-stone-950 text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unclaimedMissions}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => onOpenPanel('online')}
                className="py-1.5 sm:py-2.5 px-1 sm:px-2 rounded bg-[#14191F]/92 hover:bg-stone-800 border border-stone-700/70 text-stone-200 text-[10px] sm:text-xs font-medium flex flex-col items-center gap-0.5 sm:gap-1 transition-colors cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-stone-300" />
                <span className="truncate max-w-full">{t.title.navRecords}</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenPanel('settings')}
                className="py-1.5 sm:py-2.5 px-1 sm:px-2 rounded bg-[#14191F]/92 hover:bg-stone-800 border border-stone-700/70 text-stone-200 text-[10px] sm:text-xs font-medium flex flex-col items-center gap-0.5 sm:gap-1 transition-colors cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-stone-300" />
                <span className="truncate max-w-full">{t.title.navSettings}</span>
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Single flat control-hint line */}
      <footer className="relative z-10 px-2 sm:px-6 py-1 sm:py-2 text-[10px] sm:text-xs text-stone-400 flex items-center justify-between gap-3 shrink-0">
        <span className="truncate">{t.title.controlsHint}</span>
        <span className="hidden md:inline tabular-nums shrink-0">ID {save.playerId}</span>
      </footer>
    </div>
  );
}
