import {
  ChevronLeft,
  ChevronRight,
  Clock,
  CloudFog,
  CloudRain,
  Crosshair,
  Flower2,
  Globe,
  Leaf,
  Map as MapIcon,
  Play,
  Settings,
  Shield,
  ShoppingCart,
  Skull,
  Snowflake,
  Sun,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { getAvatarOption } from '../data/avatars';
import { AutoMergeGroup } from '../data/equipment';
import { StorePackage } from '../data/packages';
import { getStageConfig } from '../data/stages';
import { WEAPONS_CATALOG } from '../data/weapons';
import { getTranslations } from '../i18n';
import { audioSystem } from '../systems/audioSystem';
import { normalizeSeasonEnvironment } from '../systems/environmentSystem';
import { isMobileLikeViewport, tryLockLandscape } from '../systems/orientation';
import { computePlayerStats } from '../systems/statCalculator';
import {
  AbilityId,
  CharacterUpgradeKey,
  EquipmentItem,
  GameSettings,
  KeyType,
  SaveData,
  SeasonEnvironmentType,
  WeaponUpgradeKey,
} from '../types/game';
import { ArmoryModal } from './ArmoryModal';
import { MissionsModal } from './MissionsModal';
import { OnlineModal } from './OnlineModal';
import {
  SciFiBiomeIcon,
  SciFiCoinIcon,
  SciFiCrestIcon,
  SciFiEmblem,
  SciFiGemIcon,
  SciFiObjectiveIcon,
  SciFiWeaponArt,
} from './SciFiIcons';
import { SettingsModal } from './SettingsModal';
import { StoreModal } from './StoreModal';

type MainTab = 'armory' | 'store' | 'missions' | 'online' | 'settings';

export interface TitleArmoryActions {
  onEquipItem: (item: EquipmentItem) => void;
  onToggleLock: (instanceId: string) => void;
  onSalvageItem: (instanceId: string) => void;
  onFuseItems: (instanceIds: [string, string, string]) => void;
  onAutoFuseBatches: (batches: AutoMergeGroup[]) => void;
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

function SeasonGlyph({ env, className }: { env: SeasonEnvironmentType; className?: string }) {
  if (env === 'winter_snow') return <Snowflake className={className} />;
  if (env === 'heavy_rain') return <CloudRain className={className} />;
  if (env === 'dense_fog') return <CloudFog className={className} />;
  if (env === 'autumn') return <Leaf className={className} />;
  if (env === 'spring') return <Flower2 className={className} />;
  return <Sun className={className} />;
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
  const stageEnv = normalizeSeasonEnvironment(stageCfg.weather);
  const weaponCfg = WEAPONS_CATALOG[save.equippedWeaponId] ?? WEAPONS_CATALOG.m9_service;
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
      accentClass: 'text-sky-400',
      activeClass: 'bg-amber-400 text-slate-950 border-amber-200 shadow-[0_3px_0_#451a03]',
    },
    {
      id: 'store',
      label: t.title.navStore,
      icon: ShoppingCart,
      accentClass: 'text-amber-400',
      activeClass: 'bg-amber-400 text-slate-950 border-amber-200 shadow-[0_3px_0_#451a03]',
    },
    {
      id: 'missions',
      label: t.title.navMissions,
      icon: Target,
      accentClass: 'text-emerald-400',
      activeClass: 'bg-emerald-400 text-slate-950 border-emerald-200 shadow-[0_3px_0_#064e3b]',
      badge: unclaimedMissions > 0 ? unclaimedMissions : undefined,
    },
    {
      id: 'online',
      label: t.title.navRecords,
      icon: Globe,
      accentClass: 'text-sky-300',
      activeClass: 'bg-sky-400 text-slate-950 border-sky-200 shadow-[0_3px_0_#0c4a6e]',
    },
    {
      id: 'settings',
      label: t.title.navSettings,
      icon: Settings,
      accentClass: 'text-slate-300',
      activeClass: 'bg-slate-200 text-slate-950 border-white shadow-[0_3px_0_#1e293b]',
    },
  ];

  return (
    <div
      dir={t.meta.dir}
      className="relative w-full h-full overflow-hidden bg-[#06080c] scifi-grid-bg flex flex-col justify-between safe-area-overlay"
    >
      {/* Sci-Fi Key Art Backdrop */}
      <img
        src="/assets/scifi/vfx/title_backdrop.jpg"
        alt=""
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-right opacity-80 pointer-events-none"
      />
      <div
        className={`absolute inset-0 pointer-events-none ${
          isRtl
            ? 'bg-gradient-to-l from-[#06080c] via-[#06080c]/86 to-[#06080c]/40'
            : 'bg-gradient-to-r from-[#06080c] via-[#06080c]/86 to-[#06080c]/40'
        }`}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#06080c]/95 via-transparent to-[#06080c]/75 pointer-events-none" />

      {/* Top Resource & Clickable Commander Avatar Strip (Icon + Numeric Only) */}
      <header className="relative z-10 flex items-center justify-between gap-2 px-2 sm:px-6 pt-1 sm:pt-2.5 pb-1 shrink-0">
        <button
          type="button"
          onClick={() => onOpenPanel('profile')}
          aria-label={t.profile.title}
          className="group flex items-center gap-2 min-w-0 rounded-xl px-2 py-1 -ms-1 scifi-hud-plate border-2 border-slate-600/60 hover:border-amber-400/75 transition-colors cursor-pointer"
        >
          <div className="relative shrink-0">
            <img
              src={avatar.src}
              alt=""
              referrerPolicy="no-referrer"
              className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg object-cover border-2 border-slate-400/80 group-hover:border-amber-400 shadow-md bg-[#0b0e14]"
            />
            <span className="absolute -bottom-1 -end-1 w-3 h-3 rounded-full bg-emerald-400 border-2 border-[#06080c]" />
          </div>
          <div className="flex items-center gap-2.5 pe-1 text-xs sm:text-sm font-mono-num">
            <span className="flex items-center gap-1 text-sky-300 font-bold tabular-nums" dir="ltr">
              <Zap className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              {stats.totalPower}
            </span>
            <span className="flex items-center gap-1 text-amber-300 font-bold tabular-nums" dir="ltr">
              <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              {save.highestCompletedStage}
            </span>
          </div>
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2.5 text-xs sm:text-sm font-mono-num text-slate-200 shrink-0" dir="ltr">
          <div className="scifi-hud-plate border border-amber-500/45 rounded-xl px-2 py-1 sm:px-3 sm:py-1.5 flex items-center gap-1.5">
            <SciFiCoinIcon className="w-4 h-4 shrink-0" />
            <span className="text-amber-300 font-bold">{save.coins.toLocaleString()}</span>
          </div>
          <div className="scifi-hud-plate border border-sky-400/45 rounded-xl px-2 py-1 sm:px-3 sm:py-1.5 flex items-center gap-1.5">
            <SciFiGemIcon className="w-4 h-4 shrink-0" />
            <span className="text-sky-300 font-bold">{save.gems.toLocaleString()}</span>
          </div>
          <div className="hidden sm:flex scifi-hud-plate border border-slate-500/45 rounded-xl px-2.5 py-1 sm:px-3 sm:py-1.5 items-center gap-1.5">
            <SciFiCrestIcon className="w-4 h-4 shrink-0" />
            <span className="text-emerald-300 font-bold">{save.competitiveScore.toLocaleString()}</span>
          </div>
        </div>
      </header>

      {/* Main Content: Left Vertically Stacked Icon Tabs + Compact Deploy, Right Contextual Pane */}
      <main className="relative z-10 flex-1 min-h-0 flex gap-2 sm:gap-4 px-2 sm:px-6 py-1 sm:py-2 overflow-hidden">
        <aside className="w-20 sm:w-24 shrink-0 h-full min-h-0 flex flex-col justify-between gap-1.5 overflow-hidden">
          <div
            role="tablist"
            aria-orientation="vertical"
            className="flex-1 min-h-0 flex flex-col items-center justify-start gap-1 sm:gap-1.5"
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
                  aria-label={tab.label}
                  onClick={() => handleSelectTab(tab.id)}
                  className={`relative w-12 sm:w-14 flex-1 max-h-[44px] min-h-[30px] rounded-xl border-2 flex items-center justify-center transition-colors cursor-pointer ${
                    isSelected
                      ? tab.activeClass
                      : 'bg-[#10151e]/92 hover:bg-[#1a2230] border-slate-600/55 text-slate-100'
                  }`}
                >
                  <Icon className={`w-4 h-4 sm:w-5 sm:h-5 shrink-0 ${isSelected ? 'text-slate-950' : tab.accentClass}`} />
                  {tab.badge !== undefined && (
                    <span
                      className={`absolute -top-1 -end-1 px-1.5 py-0.5 rounded-md text-[10px] font-mono-num font-bold leading-none ${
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

          {/* Compact Icon-Only Sector Switcher & Mission Launch */}
          <div className="scifi-panel border-2 border-slate-600/60 rounded-xl p-1 sm:p-1.5 space-y-1 sm:space-y-1.5 shrink-0">
            <div className="flex items-center justify-between gap-0.5">
              <button
                type="button"
                onClick={() => onSelectStage(Math.max(1, selectedStage - 1))}
                disabled={selectedStage <= 1}
                className="min-w-[22px] sm:min-w-[26px] min-h-[26px] sm:min-h-[30px] p-0.5 rounded-lg bg-[#0b0e14] border border-slate-600/55 text-slate-100 hover:border-amber-400 disabled:opacity-35 cursor-pointer flex items-center justify-center shrink-0"
                aria-label={`${t.title.stageLabel} -`}
              >
                <PrevIcon className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={onOpenCampaignMap}
                className="min-w-0 flex-1 flex items-center justify-center gap-0.5 text-amber-300 font-mono-num text-[11px] sm:text-xs font-bold cursor-pointer hover:opacity-90"
                aria-label={t.campaign.worldMapBtn}
              >
                <MapIcon className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-400 shrink-0" />
                <span>{stageCfg.stageNumber}</span>
              </button>

              <button
                type="button"
                onClick={() => onSelectStage(Math.min(save.highestCompletedStage + 1, selectedStage + 1))}
                disabled={selectedStage > save.highestCompletedStage}
                className="min-w-[22px] sm:min-w-[26px] min-h-[26px] sm:min-h-[30px] p-0.5 rounded-lg bg-[#0b0e14] border border-slate-600/55 text-slate-100 hover:border-amber-400 disabled:opacity-35 cursor-pointer flex items-center justify-center shrink-0"
                aria-label={`${t.title.stageLabel} +`}
              >
                <NextIcon className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleDeploy}
              aria-label={t.title.deployBtn}
              className="w-full min-h-[36px] sm:min-h-[42px] rounded-xl bg-amber-400 hover:bg-amber-300 active:translate-y-0.5 text-slate-950 transition-all flex items-center justify-center gap-1.5 border-2 border-slate-950 shadow-[0_3px_0_#451a03] cursor-pointer"
            >
              <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-slate-950 shrink-0" />
              <Crosshair className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            </button>
          </div>
        </aside>

        {/* Right Content Pane: Active Tab Info or Icon-Only Commander Showcase */}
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
            <div className="w-full h-full flex flex-col items-start justify-center overflow-y-auto tactical-scroll px-2 sm:px-6 pb-2">
              <div className="max-w-md space-y-2 sm:space-y-4">
                <SciFiEmblem className="w-32 h-22 sm:w-40 sm:h-26 lg:w-52 lg:h-34 drop-shadow-[0_10px_24px_rgba(0,0,0,0.85)]" />

                <div className="scifi-panel border-2 border-slate-600/60 rounded-xl p-2.5 sm:p-3.5 space-y-2.5">
                  {/* Stage Biome / Number / Season / Objective / Timer */}
                  <div className="flex items-center justify-between gap-3 text-xs sm:text-sm font-mono-num">
                    <div className="flex items-center gap-2 text-sky-300">
                      <SciFiBiomeIcon biome={stageCfg.biome} className="w-4 h-4 text-sky-400 shrink-0" />
                      <span className="font-bold">#{stageCfg.stageNumber}</span>
                      <SeasonGlyph env={stageEnv} className="w-4 h-4 text-slate-300 shrink-0" />
                      <SciFiObjectiveIcon objectiveType={stageCfg.objectiveType} className="w-4 h-4 text-amber-400 shrink-0" />
                    </div>
                    <span className="flex items-center gap-1 text-slate-200 tabular-nums shrink-0" dir="ltr">
                      <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      {String(Math.floor(stageCfg.timeLimitSeconds / 60)).padStart(2, '0')}:
                      {String(stageCfg.timeLimitSeconds % 60).padStart(2, '0')}
                    </span>
                  </div>

                  {/* Equipped Weapon Artwork / Boss / Recommended Power / Campaign Map */}
                  <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-700/55">
                    <div className="flex items-center gap-3">
                      <SciFiWeaponArt weaponId={weaponCfg.id} className="w-14 h-7 shrink-0" />
                      <span className="flex items-center gap-1 text-rose-400">
                        <Skull className="w-4 h-4 shrink-0" />
                      </span>
                      <span className="flex items-center gap-1 text-emerald-300 font-mono-num text-xs sm:text-sm font-bold" dir="ltr">
                        <Zap className="w-3.5 h-3.5 shrink-0" />
                        {stageCfg.recommendedPower}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={onOpenCampaignMap}
                      aria-label={t.campaign.worldMapBtn}
                      className="min-w-[40px] min-h-[36px] px-2.5 py-1 rounded-lg bg-[#0b0e14] hover:bg-[#1a2230] border border-slate-500/60 text-amber-300 flex items-center justify-center cursor-pointer shrink-0"
                    >
                      <MapIcon className="w-4 h-4 shrink-0" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
