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
    <div dir={t.meta.dir} className="fixed inset-0 z-40 bg-black/85 flex items-center justify-center p-2 sm:p-4 safe-area-overlay">
      <div className="w-full max-w-2xl bg-[#14191F] border border-stone-700 rounded-md p-4 sm:p-6 space-y-4 sm:space-y-5 max-h-[92dvh] overflow-y-auto tactical-scroll">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-stone-800 pb-3 sm:pb-4 gap-3">
          <div>
            <div className={`text-xs font-semibold tracking-wider ${result.victory ? 'text-emerald-400' : 'text-red-400'}`}>
              {t.hud.stage} {result.stageNumber} · {result.victory ? t.results.accomplished : t.results.failed}
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-stone-100 mt-1">{stageTitle}</h2>
          </div>
          {(result.newBestStage || result.newBestScore) && (
            <span className="text-xs font-semibold text-amber-400 shrink-0">{t.results.newRecord}</span>
          )}
        </div>

        {/* Combat Breakdown Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 text-xs">
          <div className="bg-[#0B0E11] border border-stone-800 rounded p-3">
            <div className="text-stone-400">{t.results.completionTime}</div>
            <div className="text-base font-mono-num font-bold text-stone-100 mt-1" dir="ltr">
              {fmtTime(result.completionTimeSec)}
            </div>
          </div>
          <div className="bg-[#0B0E11] border border-stone-800 rounded p-3">
            <div className="text-stone-400">{t.results.timeRemaining}</div>
            <div className="text-base font-mono-num font-bold text-stone-100 mt-1" dir="ltr">
              {fmtTime(result.remainingTimeSec)}
            </div>
          </div>
          <div className="bg-[#0B0E11] border border-stone-800 rounded p-3">
            <div className="text-stone-400">{t.results.hostilesKilled}</div>
            <div className="text-base font-mono-num font-bold text-stone-100 mt-1">
              {result.enemiesKilled} ({result.elitesKilled} {t.results.eliteUnit})
            </div>
          </div>
          <div className="bg-[#0B0E11] border border-stone-800 rounded p-3">
            <div className="text-stone-400">{t.results.bossStatus}</div>
            <div className={`text-base font-semibold mt-1 ${result.bossDefeated ? 'text-emerald-400' : 'text-red-400'}`}>
              {result.bossDefeated ? t.results.defeated : t.results.active}
            </div>
          </div>
          <div className="bg-[#0B0E11] border border-stone-800 rounded p-3">
            <div className="text-stone-400">{t.results.damageDealt}</div>
            <div className="text-base font-mono-num font-bold text-stone-100 mt-1">{result.damageDealt.toLocaleString()}</div>
          </div>
          <div className="bg-[#0B0E11] border border-stone-800 rounded p-3">
            <div className="text-stone-400">{t.results.damageTaken}</div>
            <div className="text-base font-mono-num font-bold text-red-400 mt-1">{result.damageReceived.toLocaleString()}</div>
          </div>
          <div className="bg-[#0B0E11] border border-stone-800 rounded p-3">
            <div className="text-stone-400">{t.results.speedBonus}</div>
            <div className="text-base font-mono-num font-bold text-amber-400 mt-1" dir="ltr">
              +{result.speedBonusCoins} · +{result.speedBonusScore}
            </div>
          </div>
          <div className="bg-[#0B0E11] border border-stone-800 rounded p-3">
            <div className="text-stone-400">{t.common.materials}</div>
            <div className="text-base font-mono-num font-bold text-stone-200 mt-1">+{result.materialsEarned}</div>
          </div>
        </div>

        {/* Rewards Earned */}
        <div className="bg-[#0B0E11] border border-stone-800 rounded p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-4 text-sm">
          <div>
            <span className="text-stone-400 me-2">{t.results.coinsEarned}</span>
            <span className="font-mono-num font-bold text-amber-400">+{result.coinsEarned.toLocaleString()}</span>
          </div>
          <div>
            <span className="text-stone-400 me-2">{t.results.gemsEarned}</span>
            <span className="font-mono-num font-bold text-sky-400">+{result.gemsEarned}</span>
          </div>
          <div>
            <span className="text-stone-400 me-2">{t.results.scoreEarned}</span>
            <span className="font-mono-num font-bold text-emerald-400">+{result.scoreEarned.toLocaleString()}</span>
          </div>
        </div>

        {/* Equipment Loot Recovered */}
        {result.lootFound.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-semibold text-stone-300">{t.results.recoveredLoot}</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {result.lootFound.map((item) => (
                <div
                  key={item.instanceId}
                  className="bg-[#0B0E11] border border-stone-800 rounded p-2.5 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-semibold" style={{ color: RARITY_COLORS[item.rarity] }}>
                      [{t.enums.rarities[item.rarity]}] {t.catalog.equipment[item.templateId]?.name ?? item.name}
                    </div>
                    <div className="text-stone-400">
                      {t.enums.slots[item.slot]} · {t.common.power} {item.powerRating}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 sm:gap-3 pt-2 border-t border-stone-800">
          <button
            type="button"
            onClick={onReturnBase}
            className="px-4 py-2 rounded bg-stone-800 hover:bg-stone-700 text-stone-100 text-xs sm:text-sm font-medium flex items-center gap-2 cursor-pointer"
          >
            <Shield className="w-4 h-4" />
            <span>{t.results.baseBtn}</span>
          </button>
          <button
            type="button"
            onClick={onRetryStage}
            className="px-4 py-2 rounded bg-stone-800 hover:bg-stone-700 text-stone-100 text-xs sm:text-sm font-medium flex items-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{t.results.replayBtn}</span>
          </button>
          {result.victory && (
            <button
              type="button"
              onClick={onContinueNext}
              className="px-5 py-2 rounded bg-amber-600 hover:bg-amber-500 text-stone-950 text-xs sm:text-sm font-bold flex items-center gap-2 cursor-pointer"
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
