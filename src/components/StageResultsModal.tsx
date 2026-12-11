import { ArrowRight, RotateCcw, Shield } from 'lucide-react';
import { RARITY_COLORS } from '../data/equipment';
import { StageResult } from '../types/game';

interface StageResultsModalProps {
  result: StageResult;
  onContinueNext: () => void;
  onRetryStage: () => void;
  onReturnBase: () => void;
}

export function StageResultsModal({
  result,
  onContinueNext,
  onRetryStage,
  onReturnBase,
}: StageResultsModalProps) {
  const fmtTime = (sec: number) => `${Math.floor(sec / 60)}m ${String(sec % 60).padStart(2, '0')}s`;

  return (
    <div className="fixed inset-0 z-40 bg-black/85 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-[#14191F] border border-stone-700 rounded-md p-6 space-y-5 max-h-[92vh] overflow-y-auto tactical-scroll">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-stone-800 pb-4">
          <div>
            <div className={`text-xs font-semibold tracking-wider ${result.victory ? 'text-emerald-400' : 'text-red-400'}`}>
              STAGE {result.stageNumber} {result.victory ? '· MISSION ACCOMPLISHED' : `· MISSION FAILED (${result.failureReason?.toUpperCase()})`}
            </div>
            <h2 className="font-display text-3xl font-bold text-stone-100 mt-1">{result.stageName}</h2>
          </div>
          {(result.newBestStage || result.newBestScore) && (
            <span className="text-xs font-semibold text-amber-400">NEW PERSONAL RECORD</span>
          )}
        </div>

        {/* Combat Breakdown Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="bg-[#0B0E11] border border-stone-800 rounded p-3">
            <div className="text-stone-400">Completion Time</div>
            <div className="text-base font-mono-num font-bold text-stone-100 mt-1">{fmtTime(result.completionTimeSec)}</div>
          </div>
          <div className="bg-[#0B0E11] border border-stone-800 rounded p-3">
            <div className="text-stone-400">Time Remaining</div>
            <div className="text-base font-mono-num font-bold text-stone-100 mt-1">{fmtTime(result.remainingTimeSec)}</div>
          </div>
          <div className="bg-[#0B0E11] border border-stone-800 rounded p-3">
            <div className="text-stone-400">Hostiles Killed</div>
            <div className="text-base font-mono-num font-bold text-stone-100 mt-1">
              {result.enemiesKilled} ({result.elitesKilled} Elite)
            </div>
          </div>
          <div className="bg-[#0B0E11] border border-stone-800 rounded p-3">
            <div className="text-stone-400">Boss Status</div>
            <div className={`text-base font-semibold mt-1 ${result.bossDefeated ? 'text-emerald-400' : 'text-red-400'}`}>
              {result.bossDefeated ? 'Defeated' : 'Active'}
            </div>
          </div>
          <div className="bg-[#0B0E11] border border-stone-800 rounded p-3">
            <div className="text-stone-400">Damage Dealt</div>
            <div className="text-base font-mono-num font-bold text-stone-100 mt-1">{result.damageDealt.toLocaleString()}</div>
          </div>
          <div className="bg-[#0B0E11] border border-stone-800 rounded p-3">
            <div className="text-stone-400">Damage Taken</div>
            <div className="text-base font-mono-num font-bold text-red-400 mt-1">{result.damageReceived.toLocaleString()}</div>
          </div>
          <div className="bg-[#0B0E11] border border-stone-800 rounded p-3">
            <div className="text-stone-400">Speed Bonus</div>
            <div className="text-base font-mono-num font-bold text-amber-400 mt-1">
              +{result.speedBonusCoins} C · +{result.speedBonusScore} PTS
            </div>
          </div>
          <div className="bg-[#0B0E11] border border-stone-800 rounded p-3">
            <div className="text-stone-400">Materials</div>
            <div className="text-base font-mono-num font-bold text-stone-200 mt-1">+{result.materialsEarned}</div>
          </div>
        </div>

        {/* Rewards Earned */}
        <div className="bg-[#0B0E11] border border-stone-800 rounded p-4 flex flex-wrap items-center justify-between gap-4 text-sm">
          <div>
            <span className="text-stone-400 mr-2">Coins Earned</span>
            <span className="font-mono-num font-bold text-amber-400">+{result.coinsEarned.toLocaleString()}</span>
          </div>
          <div>
            <span className="text-stone-400 mr-2">Gems Earned</span>
            <span className="font-mono-num font-bold text-sky-400">+{result.gemsEarned}</span>
          </div>
          <div>
            <span className="text-stone-400 mr-2">Competitive Score</span>
            <span className="font-mono-num font-bold text-emerald-400">+{result.scoreEarned.toLocaleString()}</span>
          </div>
        </div>

        {/* Equipment Loot Recovered */}
        {result.lootFound.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-semibold text-stone-300">Recovered Field Equipment</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {result.lootFound.map((item) => (
                <div
                  key={item.instanceId}
                  className="bg-[#0B0E11] border border-stone-800 rounded p-2.5 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-semibold" style={{ color: RARITY_COLORS[item.rarity] }}>
                      [{item.rarity}] {item.name}
                    </div>
                    <div className="text-stone-400 capitalize">
                      {item.slot} · Power {item.powerRating}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-stone-800">
          <button
            type="button"
            onClick={onReturnBase}
            className="px-4 py-2.5 rounded bg-stone-800 hover:bg-stone-700 text-stone-100 text-sm font-medium flex items-center gap-2 cursor-pointer"
          >
            <Shield className="w-4 h-4" />
            <span>Base & Armory</span>
          </button>
          <button
            type="button"
            onClick={onRetryStage}
            className="px-4 py-2.5 rounded bg-stone-800 hover:bg-stone-700 text-stone-100 text-sm font-medium flex items-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Replay Stage</span>
          </button>
          {result.victory && (
            <button
              type="button"
              onClick={onContinueNext}
              className="px-5 py-2.5 rounded bg-amber-600 hover:bg-amber-500 text-stone-950 text-sm font-bold flex items-center gap-2 cursor-pointer"
            >
              <span>Next Stage ({result.stageNumber + 1})</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
