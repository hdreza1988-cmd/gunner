import { ArrowLeft, ArrowRight, RotateCcw, Shield } from 'lucide-react';
import { RARITY_COLORS } from '../data/equipment';
import { getLocalizedStageTitle, getTranslations } from '../i18n';
import { LanguageCode, StageResult } from '../types/game';

interface StageResultsModalProps {
  language: LanguageCode;
  result: StageResult;
  onContinueNext: () => void;
  onRetryStage: () => void;
  onReturnBase: () => void;
}

export function StageResultsModal({
  language,
  result,
  onContinueNext,
  onRetryStage,
  onReturnBase,
}: StageResultsModalProps) {
  const t = getTranslations(language);
  const isRtl = t.meta.dir === 'rtl';
  const stageTitle = getLocalizedStageTitle(language, result.stageNumber);
  const fmtTime = (sec: number) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
  const NextArrow = isRtl ? ArrowLeft : ArrowRight;

  return (
    <div dir={t.meta.dir} className="fixed inset-0 z-40 bg-[#050a14]/86 flex items-center justify-center p-2 sm:p-4 safe-area-overlay">
      <div className="w-full max-w-2xl bg-[#101d36] border-2 border-cyan-500/55 rounded-xl p-3 sm:p-6 space-y-3 sm:space-y-5 max-h-[94dvh] overflow-y-auto tactical-scroll shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b-2 border-cyan-500/25 pb-2.5 sm:pb-4 gap-2 sm:gap-3">
          <div>
            <div className={`text-xs font-bold tracking-wider ${result.victory ? 'text-emerald-400' : 'text-rose-400'}`}>
              {t.hud.stage} {result.stageNumber} · {result.victory ? t.results.accomplished : t.results.failed}
            </div>
            <h2 className="font-display text-xl sm:text-3xl font-bold text-slate-100 mt-0.5 sm:mt-1">{stageTitle}</h2>
          </div>
          {(result.newBestStage || result.newBestScore) && (
            <span className="text-xs font-bold text-cyan-300 shrink-0">{t.results.newRecord}</span>
          )}
        </div>

        {/* Combat Breakdown Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 text-xs">
          <div className="bg-[#091326] border border-cyan-500/30 rounded-lg p-3">
            <div className="text-slate-400">{t.results.completionTime}</div>
            <div className="text-base font-mono-num font-bold text-slate-100 mt-1" dir="ltr">
              {fmtTime(result.completionTimeSec)}
            </div>
          </div>
          <div className="bg-[#091326] border border-cyan-500/30 rounded-lg p-3">
            <div className="text-slate-400">{t.results.timeRemaining}</div>
            <div className="text-base font-mono-num font-bold text-slate-100 mt-1" dir="ltr">
              {fmtTime(result.remainingTimeSec)}
            </div>
          </div>
          <div className="bg-[#091326] border border-cyan-500/30 rounded-lg p-3">
            <div className="text-slate-400">{t.results.hostilesKilled}</div>
            <div className="text-base font-mono-num font-bold text-slate-100 mt-1">
              {result.enemiesKilled} ({result.elitesKilled} {t.results.eliteUnit})
            </div>
          </div>
          <div className="bg-[#091326] border border-cyan-500/30 rounded-lg p-3">
            <div className="text-slate-400">{t.results.bossStatus}</div>
            <div className={`text-base font-bold mt-1 ${result.bossDefeated ? 'text-emerald-400' : 'text-rose-400'}`}>
              {result.bossDefeated ? t.results.defeated : t.results.active}
            </div>
          </div>
          <div className="bg-[#091326] border border-cyan-500/30 rounded-lg p-3">
            <div className="text-slate-400">{t.results.damageDealt}</div>
            <div className="text-base font-mono-num font-bold text-slate-100 mt-1">{result.damageDealt.toLocaleString()}</div>
          </div>
          <div className="bg-[#091326] border border-cyan-500/30 rounded-lg p-3">
            <div className="text-slate-400">{t.results.damageTaken}</div>
            <div className="text-base font-mono-num font-bold text-rose-400 mt-1">{result.damageReceived.toLocaleString()}</div>
          </div>
          <div className="bg-[#091326] border border-cyan-500/30 rounded-lg p-3">
            <div className="text-slate-400">{t.results.speedBonus}</div>
            <div className="text-base font-mono-num font-bold text-cyan-300 mt-1" dir="ltr">
              +{result.speedBonusCoins} · +{result.speedBonusScore}
            </div>
          </div>
          <div className="bg-[#091326] border border-cyan-500/30 rounded-lg p-3">
            <div className="text-slate-400">{t.common.materials}</div>
            <div className="text-base font-mono-num font-bold text-violet-300 mt-1">+{result.materialsEarned}</div>
          </div>
        </div>

        {/* Rewards Earned */}
        <div className="bg-[#091326] border-2 border-cyan-500/35 rounded-xl p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-4 text-sm">
          <div>
            <span className="text-slate-400 me-2">{t.results.coinsEarned}</span>
            <span className="font-mono-num font-bold text-amber-400">+{result.coinsEarned.toLocaleString()}</span>
          </div>
          <div>
            <span className="text-slate-400 me-2">{t.results.gemsEarned}</span>
            <span className="font-mono-num font-bold text-cyan-400">+{result.gemsEarned}</span>
          </div>
          <div>
            <span className="text-slate-400 me-2">{t.results.scoreEarned}</span>
            <span className="font-mono-num font-bold text-emerald-400">+{result.scoreEarned.toLocaleString()}</span>
          </div>
        </div>

        {/* Equipment Loot Recovered */}
        {result.lootFound.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-200">{t.results.recoveredLoot}</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {result.lootFound.map((item) => (
                <div
                  key={item.instanceId}
                  className="bg-[#091326] border border-cyan-500/30 rounded-lg p-2.5 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-bold" style={{ color: RARITY_COLORS[item.rarity] }}>
                      [{t.enums.rarities[item.rarity]}] {t.catalog.equipment[item.templateId]?.name ?? item.name}
                    </div>
                    <div className="text-slate-400">
                      {t.enums.slots[item.slot]} · {t.common.power} {item.powerRating}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3 pt-2 border-t border-cyan-500/20">
          <button
            type="button"
            onClick={onReturnBase}
            className="min-h-[44px] px-3.5 sm:px-4 py-2 rounded-xl bg-[#091326] hover:bg-[#182c52] border border-cyan-500/35 text-slate-100 text-xs sm:text-sm font-semibold flex items-center gap-2 cursor-pointer"
          >
            <Shield className="w-4 h-4" />
            <span>{t.results.baseBtn}</span>
          </button>
          <button
            type="button"
            onClick={onRetryStage}
            className="min-h-[44px] px-3.5 sm:px-4 py-2 rounded-xl bg-[#091326] hover:bg-[#182c52] border border-cyan-500/35 text-slate-100 text-xs sm:text-sm font-semibold flex items-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{t.results.replayBtn}</span>
          </button>
          {result.victory && (
            <button
              type="button"
              onClick={onContinueNext}
              className="min-h-[44px] px-4 sm:px-5 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 border-2 border-slate-950 shadow-[0_3px_0_#083344] text-xs sm:text-sm font-bold flex items-center gap-2 cursor-pointer"
            >
              <span>
                {t.results.nextStageBtn} ({result.stageNumber + 1})
              </span>
              <NextArrow className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
