import {
  Check,
  CloudFog,
  CloudRain,
  Crosshair,
  Flower2,
  Leaf,
  Lock,
  Map as MapIcon,
  Play,
  Shield,
  Skull,
  Snowflake,
  Sun,
  Trophy,
  Unlock,
  X,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { CAMPAIGN_REGIONS, LEVELS_PER_REGION, buildCampaignStageConfig, getRegionForStage, isRegionUnlocked, isStageUnlocked } from '../data/campaign';
import { getTranslations } from '../i18n';
import { SaveData, SeasonEnvironmentType } from '../types/game';
import { SciFiBiomeIcon, SciFiObjectiveIcon } from './SciFiIcons';

interface CampaignMapModalProps {
  save: SaveData;
  selectedStage: number;
  onSelectStage: (stage: number) => void;
  onLaunchStage?: (stage: number) => void;
  onClose: () => void;
}

function WeatherGlyph({ env, className }: { env: SeasonEnvironmentType; className?: string }) {
  if (env === 'winter_snow') return <Snowflake className={className} />;
  if (env === 'heavy_rain') return <CloudRain className={className} />;
  if (env === 'dense_fog') return <CloudFog className={className} />;
  if (env === 'autumn') return <Leaf className={className} />;
  if (env === 'spring') return <Flower2 className={className} />;
  return <Sun className={className} />;
}

export function CampaignMapModal({
  save,
  selectedStage,
  onSelectStage,
  onLaunchStage,
  onClose,
}: CampaignMapModalProps) {
  const t = getTranslations(save.settings.language);
  const activeRegion = getRegionForStage(selectedStage);
  const [inspectedRegionIdx, setInspectedRegionIdx] = useState<number>(activeRegion.index);

  const inspectedRegion = CAMPAIGN_REGIONS[inspectedRegionIdx] ?? CAMPAIGN_REGIONS[0];
  const inspectedRegionUnlocked = isRegionUnlocked(inspectedRegion, save.highestCompletedStage);
  const selectedStageCfg = buildCampaignStageConfig(selectedStage);

  const stageNumbers = Array.from(
    { length: LEVELS_PER_REGION },
    (_, i) => inspectedRegion.startStage + i
  );

  return (
    <div dir={t.meta.dir} className="fixed inset-0 z-50 bg-[#05070b]/88 flex items-center justify-center p-2 sm:p-4 safe-area-overlay">
      <div className="w-full max-w-5xl h-[94dvh] scifi-panel border-2 border-slate-600/65 rounded-xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-3 sm:px-5 py-2 sm:py-3 border-b border-slate-700/60 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#0b0e14] border border-amber-400/50 flex items-center justify-center text-amber-400">
              <MapIcon className="w-5 h-5" />
            </div>
            <div className="flex items-center gap-2 font-mono-num text-sm font-bold text-slate-100" dir="ltr">
              <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
              <span>{save.highestCompletedStage}/72</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] p-2 rounded-lg bg-[#0b0e14] hover:bg-[#1a2230] border border-slate-600/55 text-slate-100 flex items-center justify-center cursor-pointer shrink-0"
            aria-label={t.common.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Horizontal 6-Region Progression Strip (Pure Icons + Numbers) */}
        <div className="px-2.5 sm:px-5 py-2 bg-[#090c11] border-b border-slate-700/60 flex items-center gap-2 overflow-x-auto tactical-scroll shrink-0">
          {CAMPAIGN_REGIONS.map((region) => {
            const unlocked = isRegionUnlocked(region, save.highestCompletedStage);
            const selected = inspectedRegionIdx === region.index;
            const completedCount = Math.max(
              0,
              Math.min(LEVELS_PER_REGION, save.highestCompletedStage - region.startStage + 1)
            );
            return (
              <button
                key={region.id}
                type="button"
                aria-label={t.campaign.regionNames[region.index] ?? region.id}
                onClick={() => setInspectedRegionIdx(region.index)}
                className={`min-h-[46px] px-3.5 py-1.5 rounded-xl border-2 shrink-0 transition-colors cursor-pointer flex items-center gap-2.5 ${
                  selected
                    ? 'bg-amber-400/15 border-amber-400 text-slate-50'
                    : unlocked
                      ? 'scifi-card border-slate-600/50 hover:border-slate-400 text-slate-200'
                      : 'bg-[#090c11] border-slate-800 text-slate-500 hover:border-slate-600'
                }`}
              >
                <span
                  className="w-2 h-7 rounded-sm shrink-0"
                  style={{ backgroundColor: unlocked ? region.accentColor : '#475569' }}
                />
                <SciFiBiomeIcon biome={region.biome} className="w-4 h-4 shrink-0" />
                <div className="flex items-center gap-2 font-mono-num text-xs font-bold" dir="ltr">
                  <span className="text-slate-100">#{region.index + 1}</span>
                  <span className="text-slate-400">
                    {completedCount}/{LEVELS_PER_REGION}
                  </span>
                  {!unlocked && <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                </div>
              </button>
            );
          })}
        </div>

        {/* Region Banner + 12-Sector Grid */}
        <div className="flex-1 min-h-0 overflow-y-auto tactical-scroll p-2.5 sm:p-4 space-y-3">
          <div className="relative overflow-hidden scifi-card border-2 border-slate-600/55 rounded-xl px-4 py-3 flex items-center justify-between gap-3 h-20">
            <img
              src="/assets/scifi/vfx/campaign_sector_banner.jpg"
              alt=""
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-45 pointer-events-none"
            />
            <div className="relative z-10 flex items-center gap-2.5 bg-[#070a0f]/80 border border-slate-600/60 rounded-lg px-3 py-1.5">
              <SciFiBiomeIcon biome={inspectedRegion.biome} className="w-5 h-5 text-sky-300 shrink-0" />
              <span className="font-mono-num text-sm font-bold text-slate-100" dir="ltr">
                #{inspectedRegion.startStage}–#{inspectedRegion.endStage}
              </span>
            </div>
            <div className="relative z-10 bg-[#070a0f]/80 border border-slate-600/60 rounded-lg px-3 py-1.5 flex items-center gap-1.5 font-mono-num text-xs font-bold" dir="ltr">
              {inspectedRegionUnlocked ? (
                <Unlock className="w-4 h-4 text-emerald-400" />
              ) : (
                <>
                  <Lock className="w-4 h-4 text-amber-400" />
                  <span className="text-amber-300">#{inspectedRegion.unlockRequirementStage}</span>
                </>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2 sm:gap-2.5">
            {stageNumbers.map((stageNum) => {
              const cfg = buildCampaignStageConfig(stageNum);
              const unlocked = isStageUnlocked(stageNum, save.highestCompletedStage);
              const completed = stageNum <= save.highestCompletedStage;
              const isSelected = stageNum === selectedStage;
              const isBossLevel = cfg.levelInRegion === 6 || cfg.levelInRegion === LEVELS_PER_REGION;

              return (
                <button
                  key={stageNum}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => onSelectStage(stageNum)}
                  aria-label={`#${stageNum}`}
                  className={`relative min-h-[78px] sm:min-h-[86px] rounded-xl border-2 p-2.5 flex flex-col justify-between transition-colors ${
                    !unlocked
                      ? 'bg-[#090c11]/75 border-slate-800 text-slate-600 cursor-not-allowed'
                      : isSelected
                        ? 'bg-amber-950/35 border-amber-400 text-slate-50 cursor-pointer shadow-lg'
                        : completed
                          ? 'bg-[#0d121a] border-emerald-500/45 hover:border-amber-400 text-slate-100 cursor-pointer'
                          : 'bg-[#0d121a] border-slate-600/55 hover:border-amber-300 text-slate-100 cursor-pointer'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 w-full">
                    <span className="font-mono-num text-xs sm:text-sm font-bold text-amber-300" dir="ltr">
                      #{stageNum}
                    </span>
                    {!unlocked ? (
                      <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    ) : completed ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : isBossLevel ? (
                      <Skull className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    ) : (
                      <Shield className="w-3.5 h-3.5 text-sky-400/80 shrink-0" />
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-1 w-full pt-2 border-t border-slate-800/70">
                    <div className="flex items-center gap-1.5">
                      <SciFiObjectiveIcon objectiveType={cfg.objectiveType} className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                      <WeatherGlyph env={cfg.weather} className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                    </div>
                    <span className="flex items-center gap-0.5 text-[10px] font-mono-num font-bold text-emerald-300" dir="ltr">
                      <Zap className="w-3 h-3 shrink-0" />
                      {cfg.recommendedPower}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer Selected Sector Bar */}
        <div className="px-3 sm:px-5 py-2 sm:py-2.5 bg-[#090c11] border-t border-slate-700/60 flex items-center justify-between gap-2 shrink-0 text-xs">
          <div className="flex items-center gap-3 font-mono-num" dir="ltr">
            <span className="font-bold text-sm text-amber-300">#{selectedStage}</span>
            <SciFiBiomeIcon biome={selectedStageCfg.biome} className="w-4 h-4 text-sky-400 shrink-0" />
            <SciFiObjectiveIcon objectiveType={selectedStageCfg.objectiveType} className="w-4 h-4 text-slate-300 shrink-0" />
            <WeatherGlyph env={selectedStageCfg.weather} className="w-4 h-4 text-slate-300 shrink-0" />
            <span className="flex items-center gap-1 text-emerald-300 font-bold">
              <Zap className="w-3.5 h-3.5 shrink-0" />
              {selectedStageCfg.recommendedPower}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              aria-label={t.campaign.selectSector}
              className="min-w-[48px] min-h-[44px] px-3.5 py-2 rounded-xl bg-[#121721] hover:bg-[#1a2230] border border-slate-500/55 text-slate-100 flex items-center justify-center cursor-pointer"
            >
              <Check className="w-4 h-4" />
            </button>
            {onLaunchStage && (
              <button
                type="button"
                onClick={() => onLaunchStage(selectedStage)}
                aria-label={t.campaign.launchSector}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 border-2 border-slate-950 shadow-[0_3px_0_#451a03] font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-slate-950 shrink-0" />
                <Crosshair className="w-4 h-4 shrink-0" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
