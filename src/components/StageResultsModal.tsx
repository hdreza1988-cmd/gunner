import {
  ArrowLeft,
  ArrowRight,
  Award,
  Clock,
  Crown,
  Flag,
  Home,
  Hourglass,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  Skull,
  Sword,
  Trophy,
  Zap,
} from 'lucide-react';
import { RARITY_COLORS } from '../data/equipment';
import { getTranslations } from '../i18n';
import { LanguageCode, StageResult } from '../types/game';
import {
  SciFiCoinIcon,
  SciFiCrestIcon,
  SciFiGemIcon,
  SciFiMaterialsIcon,
  SciFiSetBadgeIcon,
  SciFiSlotIcon,
} from './SciFiIcons';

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
  const fmtTime = (sec: number) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
  const NextArrow = isRtl ? ArrowLeft : ArrowRight;

  return (
    <div dir={t.meta.dir} className="fixed inset-0 z-40 bg-[#05070b]/88 flex items-center justify-center p-2 sm:p-4 safe-area-overlay">
      <div className="w-full max-w-2xl scifi-panel border-2 border-slate-600/65 rounded-xl p-3 sm:p-6 space-y-3 sm:space-y-4 max-h-[94dvh] overflow-y-auto tactical-scroll">
        {/* Header: Victory/Defeat Emblem + Stage Number + Record Badge */}
        <div className="flex items-center justify-between border-b border-slate-700/60 pb-3 gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-12 h-12 rounded-xl border-2 flex items-center justify-center ${
                result.victory
                  ? 'bg-emerald-950/60 border-emerald-400/80 text-emerald-300'
                  : 'bg-rose-950/60 border-rose-500/80 text-rose-300'
              }`}
            >
              {result.victory ? <Trophy className="w-6 h-6" /> : <Skull className="w-6 h-6" />}
            </div>
            <div className="flex items-center gap-2 font-mono-num text-xl sm:text-2xl font-bold text-slate-100" dir="ltr">
              <Flag className={`w-5 h-5 ${result.victory ? 'text-emerald-400' : 'text-rose-400'}`} />
              <span>#{result.stageNumber}</span>
            </div>
          </div>

          {(result.newBestStage || result.newBestScore) && (
            <div className="w-10 h-10 rounded-xl bg-amber-950/60 border border-amber-400/80 text-amber-300 flex items-center justify-center shrink-0">
              <Award className="w-5 h-5" />
            </div>
          )}
        </div>

        {/* Combat Breakdown Icon + Numeric Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5 text-xs">
          <div className="bg-[#0b0e14] border border-slate-700/60 rounded-lg p-3 flex items-center justify-between">
            <Clock className="w-4 h-4 text-sky-400 shrink-0" />
            <span className="text-sm sm:text-base font-mono-num font-bold text-slate-100" dir="ltr">
              {fmtTime(result.completionTimeSec)}
            </span>
          </div>

          <div className="bg-[#0b0e14] border border-slate-700/60 rounded-lg p-3 flex items-center justify-between">
            <Hourglass className="w-4 h-4 text-slate-300 shrink-0" />
            <span className="text-sm sm:text-base font-mono-num font-bold text-slate-100" dir="ltr">
              {fmtTime(result.remainingTimeSec)}
            </span>
          </div>

          <div className="bg-[#0b0e14] border border-slate-700/60 rounded-lg p-3 flex items-center justify-between gap-2">
            <Skull className="w-4 h-4 text-rose-400 shrink-0" />
            <div className="flex items-center gap-1.5 font-mono-num font-bold text-slate-100" dir="ltr">
              <span className="text-sm sm:text-base">{result.enemiesKilled}</span>
              <span className="flex items-center gap-0.5 text-xs text-amber-300">
                <Crown className="w-3 h-3" />
                {result.elitesKilled}
              </span>
            </div>
          </div>

          <div className="bg-[#0b0e14] border border-slate-700/60 rounded-lg p-3 flex items-center justify-between">
            <Skull className="w-4 h-4 text-amber-400 shrink-0" />
            {result.bossDefeated ? (
              <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
            ) : (
              <ShieldX className="w-5 h-5 text-rose-400 shrink-0" />
            )}
          </div>

          <div className="bg-[#0b0e14] border border-slate-700/60 rounded-lg p-3 flex items-center justify-between">
            <Sword className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="text-sm sm:text-base font-mono-num font-bold text-slate-100">
              {result.damageDealt.toLocaleString()}
            </span>
          </div>

          <div className="bg-[#0b0e14] border border-slate-700/60 rounded-lg p-3 flex items-center justify-between">
            <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
            <span className="text-sm sm:text-base font-mono-num font-bold text-rose-400">
              {result.damageReceived.toLocaleString()}
            </span>
          </div>

          <div className="bg-[#0b0e14] border border-slate-700/60 rounded-lg p-3 flex items-center justify-between gap-1">
            <Zap className="w-4 h-4 text-sky-400 shrink-0" />
            <span className="text-xs sm:text-sm font-mono-num font-bold text-sky-300" dir="ltr">
              +{result.speedBonusCoins} / +{result.speedBonusScore}
            </span>
          </div>

          <div className="bg-[#0b0e14] border border-slate-700/60 rounded-lg p-3 flex items-center justify-between">
            <SciFiMaterialsIcon className="w-4 h-4 shrink-0" />
            <span className="text-sm sm:text-base font-mono-num font-bold text-slate-200" dir="ltr">
              +{result.materialsEarned}
            </span>
          </div>
        </div>

        {/* Rewards Earned Strip */}
        <div className="scifi-card border-2 border-slate-600/60 rounded-xl p-3.5 flex flex-wrap items-center justify-around gap-4 text-sm font-mono-num" dir="ltr">
          <div className="flex items-center gap-2">
            <SciFiCoinIcon className="w-5 h-5 shrink-0" />
            <span className="font-bold text-amber-400">+{result.coinsEarned.toLocaleString()}</span>
          </div>
          <div className="flex items-center gap-2">
            <SciFiGemIcon className="w-5 h-5 shrink-0" />
            <span className="font-bold text-sky-400">+{result.gemsEarned}</span>
          </div>
          <div className="flex items-center gap-2">
            <SciFiCrestIcon className="w-5 h-5 shrink-0" />
            <span className="font-bold text-emerald-400">+{result.scoreEarned.toLocaleString()}</span>
          </div>
        </div>

        {/* Equipment Loot Recovered (Icon + Rarity + Set + Power) */}
        {result.lootFound.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {result.lootFound.map((item) => (
              <div
                key={item.instanceId}
                className="bg-[#0b0e14] border-2 rounded-lg p-2.5 flex items-center justify-between text-xs"
                style={{ borderColor: RARITY_COLORS[item.rarity] }}
              >
                <div className="flex items-center gap-2">
                  <SciFiSlotIcon slot={item.slot} className="w-5 h-5" color={RARITY_COLORS[item.rarity]} />
                  <SciFiSetBadgeIcon setId={item.setId} className="w-4 h-4 shrink-0" />
                </div>
                <span className="flex items-center gap-1 font-mono-num font-bold text-slate-100" dir="ltr">
                  <Zap className="w-3.5 h-3.5 text-sky-400" />
                  {item.powerRating}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Icon Actions */}
        <div className="flex items-center justify-end gap-2 sm:gap-3 pt-2 border-t border-slate-700/60">
          <button
            type="button"
            onClick={onReturnBase}
            aria-label={t.results.baseBtn}
            className="min-h-[46px] min-w-[56px] px-4 py-2 rounded-xl bg-[#0e131b] hover:bg-[#1a2230] border border-slate-500/55 text-slate-100 flex items-center justify-center cursor-pointer"
          >
            <Home className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={onRetryStage}
            aria-label={t.results.replayBtn}
            className="min-h-[46px] min-w-[56px] px-4 py-2 rounded-xl bg-[#0e131b] hover:bg-[#1a2230] border border-slate-500/55 text-slate-100 flex items-center justify-center cursor-pointer"
          >
            <RotateCcw className="w-5 h-5" />
          </button>
          {result.victory && (
            <button
              type="button"
              onClick={onContinueNext}
              aria-label={t.results.nextStageBtn}
              className="min-h-[46px] px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 border-2 border-slate-950 shadow-[0_3px_0_#451a03] font-mono-num text-sm font-bold flex items-center gap-2 cursor-pointer"
              dir="ltr"
            >
              <Play className="w-4 h-4 fill-slate-950" />
              <span>#{result.stageNumber + 1}</span>
              <NextArrow className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
