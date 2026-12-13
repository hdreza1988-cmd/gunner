import { Check, Compass, Crosshair, Lock, Map as MapIcon, Shield, Skull, X } from 'lucide-react';
import { useState } from 'react';
import { CAMPAIGN_REGIONS, LEVELS_PER_REGION, buildCampaignStageConfig, getRegionForStage, isRegionUnlocked, isStageUnlocked } from '../data/campaign';
import { formatTemplate, getLocalizedStageTitle, getTranslations } from '../i18n';
import { SaveData } from '../types/game';

interface CampaignMapModalProps {
  save: SaveData;
  selectedStage: number;
  onSelectStage: (stage: number) => void;
  onLaunchStage?: (stage: number) => void;
  onClose: () => void;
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
  const selectedStageTitle = getLocalizedStageTitle(save.settings.language, selectedStage);

  const stageNumbers = Array.from(
    { length: LEVELS_PER_REGION },
    (_, i) => inspectedRegion.startStage + i
  );

  return (
    <div dir={t.meta.dir} className="fixed inset-0 z-50 bg-[#050a14]/88 flex items-center justify-center p-2 sm:p-4 safe-area-overlay">
      <div className="w-full max-w-5xl h-[94dvh] scifi-panel border-2 border-cyan-400/55 rounded-xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-3 sm:px-5 py-2 sm:py-3 border-b-2 border-cyan-500/25 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <MapIcon className="w-5 h-5 text-cyan-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-xl font-bold tracking-wide text-cyan-300 truncate">
                {t.campaign.worldMapTitle}
              </h2>
              <p className="text-[11px] text-slate-300 truncate">
                {t.campaign.regionsTitle} <span aria-hidden="true">·</span> {t.title.bestStageLabel}: {save.highestCompletedStage}/72
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] p-2 rounded-lg bg-[#091326] hover:bg-[#182c52] border border-cyan-500/40 text-slate-100 flex items-center justify-center cursor-pointer shrink-0"
            aria-label={t.common.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Horizontal 6-Region Progression Strip */}
        <div className="px-2.5 sm:px-5 py-2 bg-[#070f20] border-b border-cyan-500/25 flex items-center gap-2 overflow-x-auto tactical-scroll shrink-0">
          {CAMPAIGN_REGIONS.map((region) => {
            const unlocked = isRegionUnlocked(region, save.highestCompletedStage);
            const selected = inspectedRegionIdx === region.index;
            const regionTitle = t.campaign.regionNames[region.index] ?? region.id;
            const completedCount = Math.max(
              0,
              Math.min(LEVELS_PER_REGION, save.highestCompletedStage - region.startStage + 1)
            );
            return (
              <button
                key={region.id}
                type="button"
                onClick={() => setInspectedRegionIdx(region.index)}
                className={`min-h-[44px] px-3 py-1.5 rounded-xl border-2 text-start shrink-0 transition-colors cursor-pointer flex items-center gap-2 ${
                  selected
                    ? 'bg-cyan-400/18 border-cyan-300 text-slate-50 shadow-md shadow-cyan-950/50'
                    : unlocked
                      ? 'scifi-card border-cyan-500/30 hover:border-cyan-400/70 text-slate-200'
                      : 'bg-[#091122] border-slate-700/70 text-slate-400 hover:border-slate-500'
                }`}
              >
                <span
                  className="w-2.5 h-7 rounded-sm shrink-0"
                  style={{ backgroundColor: unlocked ? region.accentColor : '#475569' }}
                />
                <div className="min-w-0">
                  <div className="text-[10px] font-mono-num flex items-center gap-1.5">
                    <span className="text-cyan-300 font-bold">
                      {t.campaign.regionLabel} {region.index + 1}
                    </span>
                    <span className="text-slate-400" dir="ltr">
                      {completedCount}/{LEVELS_PER_REGION}
                    </span>
                    {!unlocked && <Lock className="w-3 h-3 text-amber-400 shrink-0" />}
                  </div>
                  <div className="text-xs font-bold truncate max-w-[135px]">{regionTitle}</div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Region Summary + 12-Sector Linear Progression Grid */}
        <div className="flex-1 min-h-0 overflow-y-auto tactical-scroll p-2.5 sm:p-4 space-y-3">
          <div className="relative overflow-hidden scifi-card border-2 border-cyan-500/35 rounded-xl px-3 sm:px-4 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <img
              src="/assets/scifi/vfx/campaign_sector_banner.jpg"
              alt="Planetary campaign sectors"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-30 pointer-events-none"
            />
            <div className="relative z-10 flex items-center gap-2 min-w-0">
              <Compass className="w-4 h-4 text-cyan-300 shrink-0" />
              <span className="font-bold text-slate-50 truncate drop-shadow">
                {t.campaign.regionNames[inspectedRegion.index]} ({t.enums.biomes[inspectedRegion.biome]})
              </span>
            </div>
            <div className="relative z-10 text-[11px] font-semibold">
              {inspectedRegionUnlocked ? (
                <span className="text-emerald-300">{t.campaign.unlockedLabel}</span>
              ) : (
                <span className="text-amber-300 flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  {formatTemplate(t.campaign.unlockAtStage, { n: inspectedRegion.unlockRequirementStage })}
                </span>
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
              const weatherLabel = t.enums.weather[cfg.weather] ?? cfg.weather;
              const objLabel = t.campaign.objectives[cfg.objectiveType];

              return (
                <button
                  key={stageNum}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => onSelectStage(stageNum)}
                  className={`relative min-h-[76px] sm:min-h-[86px] rounded-xl border-2 p-2 sm:p-2.5 text-start flex flex-col justify-between transition-colors ${
                    !unlocked
                      ? 'bg-[#091326]/70 border-slate-800 text-slate-500 cursor-not-allowed'
                      : isSelected
                        ? 'bg-cyan-950/80 border-cyan-400 text-slate-50 cursor-pointer shadow-lg shadow-cyan-500/20'
                        : completed
                          ? 'bg-[#091326] border-emerald-500/45 hover:border-cyan-400 text-slate-100 cursor-pointer'
                          : 'bg-[#091326] border-cyan-500/40 hover:border-cyan-300 text-slate-100 cursor-pointer'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono-num text-xs sm:text-sm font-bold text-cyan-300" dir="ltr">
                      #{stageNum}
                    </span>
                    {!unlocked ? (
                      <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    ) : completed ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : isBossLevel ? (
                      <Skull className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    ) : (
                      <Shield className="w-3.5 h-3.5 text-cyan-400/70 shrink-0" />
                    )}
                  </div>

                  <div className="space-y-0.5 mt-1">
                    <div className="text-[11px] font-bold truncate">
                      {unlocked ? objLabel : formatTemplate(t.campaign.unlockAtPrevStage, { n: stageNum - 1 })}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate flex items-center justify-between gap-1">
                      <span className="truncate">{weatherLabel}</span>
                      <span className="font-mono-num shrink-0">{cfg.recommendedPower}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer Selected Sector Bar */}
        <div className="px-3 sm:px-5 py-2 sm:py-2.5 bg-[#091326] border-t-2 border-cyan-500/25 flex flex-wrap items-center justify-between gap-2 shrink-0 text-xs">
          <div className="min-w-0">
            <div className="font-bold text-cyan-300 truncate">
              {t.title.stageLabel} {selectedStage}: {selectedStageTitle}
            </div>
            <div className="text-[11px] text-slate-300 truncate">
              {t.campaign.objectiveLabel}: {t.campaign.objectives[selectedStageCfg.objectiveType]} ·{' '}
              {t.title.recPowerLabel} <span className="font-mono-num text-emerald-300">{selectedStageCfg.recommendedPower}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#101d36] hover:bg-[#182c52] border border-cyan-500/40 text-slate-100 font-bold cursor-pointer"
            >
              {t.campaign.selectSector}
            </button>
            {onLaunchStage && (
              <button
                type="button"
                onClick={() => onLaunchStage(selectedStage)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 border-2 border-slate-950 shadow-[0_3px_0_#083344] font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Crosshair className="w-4 h-4 shrink-0" />
                <span>{t.campaign.launchSector}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
