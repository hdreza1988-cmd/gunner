import { ChevronLeft, ChevronRight, Crosshair, Globe, Map as MapIcon, Package, Settings, Shield, Target } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getAvatarOption } from '../data/avatars';
import { StorePackage } from '../data/packages';
import { getStageConfig } from '../data/stages';
import { WEAPONS_CATALOG } from '../data/weapons';
import { getLocalizedStageTitle, getTranslations } from '../i18n';
import { audioSystem } from '../systems/audioSystem';
import { isMobileLikeViewport, tryLockLandscape } from '../systems/orientation';
import { computePlayerStats } from '../systems/statCalculator';
import {
  AbilityId,
  CharacterUpgradeKey,
  EquipmentItem,
  GameSettings,
  KeyType,
  SaveData,
  WeaponUpgradeKey,
} from '../types/game';
import { ArmoryModal } from './ArmoryModal';
import { MissionsModal } from './MissionsModal';
import { OnlineModal } from './OnlineModal';
import { SettingsModal } from './SettingsModal';
import { StoreModal } from './StoreModal';

type MainTab = 'armory' | 'store' | 'missions' | 'online' | 'settings';

export interface TitleArmoryActions {
  onEquipItem: (item: EquipmentItem) => void;
  onToggleLock: (instanceId: string) => void;
  onSalvageItem: (instanceId: string) => void;
  onFuseItems: (instanceIds: [string, string, string]) => void;
  onEquipWeapon: (weaponId: string) => void;
  onUpgradeWeapon: (weaponId: string, key: WeaponUpgradeKey) => void;
  onUpgradeCharacter: (key: CharacterUpgradeKey) => void;
  onUnlockAbility: (id: AbilityId) => void;
  onUpgradeAbility: (id: AbilityId) => void;
  onEquipAbility: (slot: 0 | 1, id: AbilityId) => void;
}

export interface TitleStoreActions {
  onBuyWeapon: (weaponId: string) => void;
  onBuyEquipment: (templateId: string) => void;
  onBuyPackage: (pkg: StorePackage) => { summary: string; items: EquipmentItem[] } | null;
  onBuyKey: (keyType: KeyType, gemCost: number) => void;
}

export interface TitleSettingsActions {
  onUpdateSettings: (next: GameSettings) => void;
  onResetSave: () => void;
}

interface TitleScreenProps {
  save: SaveData;
  currentUid: string | null;
  selectedStage: number;
  onSelectStage: (stage: number) => void;
  onStartMission: () => void;
  onOpenCampaignMap: () => void;
  onOpenPanel: (panel: 'profile' | 'armory' | 'store' | 'missions' | 'online' | 'settings') => void;
  armoryActions: TitleArmoryActions;
  storeActions: TitleStoreActions;
  onClaimMission: (missionId: string) => void;
  settingsActions: TitleSettingsActions;
}

export function TitleScreen({
  save,
  currentUid,
  selectedStage,
  onSelectStage,
  onStartMission,
  onOpenCampaignMap,
  onOpenPanel,
  armoryActions,
  storeActions,
  onClaimMission,
  settingsActions,
}: TitleScreenProps) {
  const [activeTab, setActiveTab] = useState<MainTab | null>(null);

  const lang = save.settings.language;
  const t = getTranslations(lang);
  const isRtl = t.meta.dir === 'rtl';

  const stats = computePlayerStats(save);
  const avatar = getAvatarOption(save.avatarId);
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

  const handleSelectTab = (tabId: MainTab) => {
    audioSystem.playUiClick();
    setActiveTab((prev) => (prev === tabId ? null : tabId));
  };

  const PrevIcon = isRtl ? ChevronRight : ChevronLeft;
  const NextIcon = isRtl ? ChevronLeft : ChevronRight;

  const verticalTabs: Array<{
    id: MainTab;
    label: string;
    icon: typeof Shield;
    accentClass: string;
    activeClass: string;
    badge?: number;
  }> = [
    {
      id: 'armory',
      label: t.title.navArmory,
      icon: Shield,
      accentClass: 'text-cyan-400',
      activeClass: 'bg-cyan-400 text-slate-950 border-cyan-300 shadow-[0_2px_0_#083344]',
    },
    {
      id: 'store',
      label: t.title.navStore,
      icon: Package,
      accentClass: 'text-violet-400',
      activeClass: 'bg-violet-400 text-slate-950 border-violet-200 shadow-[0_2px_0_#2e1065]',
    },
    {
      id: 'missions',
      label: t.title.navMissions,
      icon: Target,
      accentClass: 'text-emerald-400',
      activeClass: 'bg-emerald-400 text-slate-950 border-emerald-200 shadow-[0_2px_0_#064e3b]',
      badge: unclaimedMissions > 0 ? unclaimedMissions : undefined,
    },
    {
      id: 'online',
      label: t.title.navRecords,
      icon: Globe,
      accentClass: 'text-sky-300',
      activeClass: 'bg-sky-400 text-slate-950 border-sky-200 shadow-[0_2px_0_#0c4a6e]',
    },
    {
      id: 'settings',
      label: t.title.navSettings,
      icon: Settings,
      accentClass: 'text-slate-300',
      activeClass: 'bg-slate-200 text-slate-950 border-white shadow-[0_2px_0_#1e293b]',
    },
  ];

  return (
    <div
      dir={t.meta.dir}
      className="relative w-full h-full overflow-hidden bg-[#091326] flex flex-col justify-between safe-area-overlay"
    >
      {/* Cartoon Sci-Fi Key Art Backdrop */}
      <img
        src="/assets/scifi/vfx/title_backdrop.jpg"
        alt="Alien world perimeter with neon outpost and glowing spores"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-right opacity-80 pointer-events-none"
      />
      <div
        className={`absolute inset-0 pointer-events-none ${
          isRtl
            ? 'bg-gradient-to-l from-[#091326] via-[#091326]/90 to-[#091326]/45'
            : 'bg-gradient-to-r from-[#091326] via-[#091326]/90 to-[#091326]/45'
        }`}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#091326]/95 via-transparent to-[#091326]/70 pointer-events-none" />

      {/* Top Resource & Clickable Commander Avatar Strip */}
      <header className="relative z-10 flex items-center justify-between gap-2 px-2 sm:px-6 pt-1 sm:pt-2.5 pb-1 shrink-0">
        <button
          type="button"
          onClick={() => onOpenPanel('profile')}
          aria-label={t.profile.title}
          className="group flex items-center gap-2.5 min-w-0 text-start rounded-xl px-1.5 py-1 -ms-1.5 bg-[#101d36]/75 hover:bg-[#16284a]/90 border border-cyan-500/30 hover:border-cyan-400/80 transition-colors cursor-pointer"
        >
          <img
            src={avatar.src}
            alt={save.callsign}
            referrerPolicy="no-referrer"
            className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg object-cover border-2 border-cyan-400/85 group-hover:border-cyan-300 shadow-md shadow-cyan-950/60 shrink-0 bg-[#101d36]"
          />
          <div className="min-w-0 pe-1">
            <div className="text-xs sm:text-sm font-bold text-slate-100 group-hover:text-cyan-200 tracking-wide truncate transition-colors">
              {save.callsign}
            </div>
            <div className="text-[11px] sm:text-xs text-cyan-300/85 tabular-nums truncate">
              {t.common.power} {stats.totalPower} <span aria-hidden="true">·</span> {t.title.bestStageLabel} {save.highestCompletedStage}
            </div>
          </div>
        </button>

        <div className="flex items-center gap-2 sm:gap-3.5 text-xs sm:text-sm font-mono-num text-slate-200 shrink-0">
          <div className="bg-[#101d36]/85 border border-cyan-500/35 rounded-lg px-2 py-0.5 sm:px-2.5 sm:py-1">
            <span className="text-slate-400 text-[10px] sm:text-xs me-1 font-sans">{t.common.coins}</span>
            <span className="text-amber-400 font-bold">{save.coins.toLocaleString()}</span>
          </div>
          <div className="bg-[#101d36]/85 border border-cyan-500/35 rounded-lg px-2 py-0.5 sm:px-2.5 sm:py-1">
            <span className="text-slate-400 text-[10px] sm:text-xs me-1 font-sans">{t.common.gems}</span>
            <span className="text-cyan-400 font-bold">{save.gems.toLocaleString()}</span>
          </div>
          <div className="hidden md:block bg-[#101d36]/85 border border-emerald-500/35 rounded-lg px-2.5 py-1">
            <span className="text-slate-400 text-xs me-1 font-sans">{t.common.score}</span>
            <span className="text-emerald-400 font-bold">{save.competitiveScore.toLocaleString()}</span>
          </div>
        </div>
      </header>

      {/* Main Content: Left Vertically Stacked Tabs + Compact Deploy, Right Contextual Pane */}
      <main className="relative z-10 flex-1 min-h-0 flex gap-2 sm:gap-4 px-2 sm:px-6 py-1 sm:py-2 overflow-hidden">
        {/* Left Navigation Column: Vertically Stacked Tabs + Compact Sector Deploy */}
        <aside className="w-36 sm:w-52 md:w-60 shrink-0 h-full min-h-0 flex flex-col justify-between gap-1.5 sm:gap-2 overflow-y-auto tactical-scroll pe-0.5">
          <div
            role="tablist"
            aria-orientation="vertical"
            className="flex flex-col gap-1 sm:gap-1.5 shrink-0"
          >
            {verticalTabs.map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleSelectTab(tab.id)}
                  className={`relative w-full min-h-[36px] sm:min-h-[44px] px-2 sm:px-3.5 py-1 sm:py-2 rounded-xl border-2 text-[11px] sm:text-sm font-bold flex items-center justify-between gap-1.5 sm:gap-2 transition-colors cursor-pointer ${
                    isSelected
                      ? tab.activeClass
                      : 'bg-[#101d36]/92 hover:bg-[#16284a] border-cyan-500/35 text-slate-100'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${isSelected ? 'text-slate-950' : tab.accentClass}`} />
                    <span className="truncate">{tab.label}</span>
                  </span>
                  {tab.badge !== undefined && (
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono-num font-bold shrink-0 ${
                        isSelected ? 'bg-slate-950 text-emerald-300' : 'bg-emerald-400 text-slate-950'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Compact Sector Switcher & Mission Launch Always Accessible */}
          <div className="bg-[#101d36]/92 border-2 border-cyan-500/40 rounded-xl p-1.5 sm:p-2.5 space-y-1.5 shrink-0">
            <div className="flex items-center justify-between gap-1">
              <button
                type="button"
                onClick={() => onSelectStage(Math.max(1, selectedStage - 1))}
                disabled={selectedStage <= 1}
                className="min-w-[32px] min-h-[32px] sm:min-w-[36px] sm:min-h-[36px] p-1 rounded-lg bg-[#091326] border border-cyan-500/40 text-slate-100 hover:border-cyan-400 disabled:opacity-35 cursor-pointer flex items-center justify-center shrink-0"
                aria-label={`${t.title.stageLabel} -`}
              >
                <PrevIcon className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={onOpenCampaignMap}
                className="min-w-0 flex-1 text-center cursor-pointer hover:opacity-90"
                title={t.campaign.worldMapBtn}
              >
                <div className="text-[10px] text-cyan-400 font-bold truncate flex items-center justify-center gap-1">
                  <span>{t.title.stageLabel} {stageCfg.stageNumber}</span>
                  <MapIcon className="w-3 h-3 shrink-0" />
                </div>
                <div className="text-[10px] sm:text-xs font-bold text-slate-100 truncate">{stageTitle}</div>
              </button>

              <button
                type="button"
                onClick={() => onSelectStage(Math.min(save.highestCompletedStage + 1, selectedStage + 1))}
                disabled={selectedStage > save.highestCompletedStage}
                className="min-w-[32px] min-h-[32px] sm:min-w-[36px] sm:min-h-[36px] p-1 rounded-lg bg-[#091326] border border-cyan-500/40 text-slate-100 hover:border-cyan-400 disabled:opacity-35 cursor-pointer flex items-center justify-center shrink-0"
                aria-label={`${t.title.stageLabel} +`}
              >
                <NextIcon className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleDeploy}
              className="w-full min-h-[38px] sm:min-h-[44px] py-1.5 sm:py-2 px-2.5 sm:px-3 rounded-xl bg-cyan-400 hover:bg-cyan-300 active:translate-y-0.5 text-slate-950 font-display text-xs sm:text-base font-bold tracking-wider uppercase transition-all flex items-center justify-center gap-1.5 border-2 border-slate-950 shadow-[0_3px_0_#083344] cursor-pointer"
            >
              <Crosshair className="w-4 h-4 shrink-0" />
              <span className="truncate">{t.title.deployBtn}</span>
            </button>
          </div>
        </aside>

        {/* Right Content Pane: Active Tab Info or Default Mission Overview */}
        <section className="flex-1 min-w-0 h-full min-h-0 flex flex-col overflow-hidden">
          {activeTab === 'armory' && (
            <ArmoryModal
              embedded
              save={save}
              {...armoryActions}
            />
          )}

          {activeTab === 'store' && (
            <StoreModal
              embedded
              save={save}
              {...storeActions}
            />
          )}

          {activeTab === 'missions' && (
            <MissionsModal
              embedded
              save={save}
              onClaimMission={onClaimMission}
            />
          )}

          {activeTab === 'online' && (
            <OnlineModal
              embedded
              save={save}
              currentUid={currentUid}
              onOpenProfile={() => onOpenPanel('profile')}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsModal
              embedded
              save={save}
              {...settingsActions}
            />
          )}

          {activeTab === null && (
            <div className="w-full h-full flex flex-col justify-center overflow-y-auto tactical-scroll px-1 sm:px-4">
              <div className="max-w-2xl space-y-2.5 sm:space-y-4">
                {lang === 'en' ? (
                  <svg viewBox="0 0 460 116" className="w-full max-w-[230px] sm:max-w-[360px] h-auto drop-shadow-[0_4px_12px_rgba(34,211,238,0.28)]" aria-label={t.common.appTitle}>
                    <g fill="none" strokeWidth="2.5">
                      <path d="M4 18 L4 4 L22 4" stroke="#22D3EE" />
                      <path d="M438 4 L456 4 L456 18" stroke="#A78BFA" />
                      <line x1="4" y1="108" x2="210" y2="108" stroke="#34D399" strokeWidth="3" strokeLinecap="round" />
                      <circle cx="222" cy="108" r="4" fill="#22D3EE" stroke="#07101F" strokeWidth="2" />
                    </g>
                    <text
                      x="8"
                      y="54"
                      fill="#22D3EE"
                      stroke="#07101F"
                      strokeWidth="6"
                      paintOrder="stroke"
                      fontFamily="Oswald, sans-serif"
                      fontWeight="700"
                      fontSize="50"
                      letterSpacing="5"
                    >
                      XENO
                    </text>
                    <text
                      x="8"
                      y="98"
                      fill="#34D399"
                      stroke="#07101F"
                      strokeWidth="6"
                      paintOrder="stroke"
                      fontFamily="Oswald, sans-serif"
                      fontWeight="700"
                      fontSize="43"
                      letterSpacing="6"
                    >
                      SURVIVAL
                    </text>
                  </svg>
                ) : (
                  <div className="space-y-1.5">
                    <h1 className="font-display text-2xl sm:text-4xl lg:text-5xl font-bold text-cyan-400 drop-shadow-[0_3px_0_#07101f] leading-tight">
                      {t.common.appTitle}
                    </h1>
                    <div className="w-32 h-1 rounded-full bg-gradient-to-r from-cyan-400 via-emerald-400 to-violet-400" />
                  </div>
                )}

                <p className="text-xs sm:text-sm text-slate-200 leading-snug sm:leading-relaxed max-w-lg">
                  {t.title.tagline}
                </p>

                <div className="bg-[#101d36]/88 border-2 border-cyan-500/40 rounded-xl p-2.5 sm:p-4 max-w-lg space-y-2 shadow-xl shadow-slate-950/60">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-cyan-400 tracking-wide truncate">
                      {t.title.stageLabel} {stageCfg.stageNumber} <span aria-hidden="true">·</span> {biomeLabel} <span aria-hidden="true">·</span>{' '}
                      {t.campaign.objectives[stageCfg.objectiveType]}
                    </span>
                    <span className="text-xs font-mono-num text-slate-300 tabular-nums shrink-0" dir="ltr">
                      {String(Math.floor(stageCfg.timeLimitSeconds / 60)).padStart(2, '0')}:
                      {String(stageCfg.timeLimitSeconds % 60).padStart(2, '0')}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm sm:text-lg font-bold text-slate-100 truncate">{stageTitle}</div>
                    <button
                      type="button"
                      onClick={onOpenCampaignMap}
                      className="min-h-[36px] sm:min-h-[40px] px-2.5 py-1 rounded-lg bg-[#091326] hover:bg-[#16284a] border border-cyan-400/55 text-cyan-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <MapIcon className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                      <span>{t.campaign.worldMapBtn}</span>
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300 pt-1 border-t border-cyan-500/20">
                    <span>
                      {t.title.bossLabel}: <strong className="text-rose-300">{bossName}</strong>
                    </span>
                    <span>
                      {t.title.weaponLabel}: <strong className="text-cyan-200">{weaponName}</strong>
                    </span>
                    <span className="tabular-nums text-emerald-300 font-semibold">
                      {t.title.recPowerLabel} {stageCfg.recommendedPower}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      </main>

      {/* Single flat control-hint line */}
      <footer className="relative z-10 px-2 sm:px-6 py-1 sm:py-1.5 text-[10px] sm:text-xs text-slate-300 flex items-center justify-between gap-3 shrink-0">
        <span className="truncate">{t.title.controlsHint}</span>
      </footer>
    </div>
  );
}
