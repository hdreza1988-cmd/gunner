import { CheckCircle2, Clock, Target, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getCycleTimeRemainingMs } from '../data/missions';
import { MissionPeriod, SaveData } from '../types/game';

interface MissionsModalProps {
  save: SaveData;
  onClose: () => void;
  onClaimMission: (missionId: string) => void;
}

function formatRemaining(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  return `${hours}h ${mins}m`;
}

export function MissionsModal({ save, onClose, onClaimMission }: MissionsModalProps) {
  const [period, setPeriod] = useState<MissionPeriod>('daily');
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(t);
  }, []);

  const filtered = save.missions.filter((m) => m.period === period);
  const resetMs = getCycleTimeRemainingMs(period, now);
  const localTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-4xl max-h-[88vh] bg-[#14191F] border border-stone-700 rounded-md flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-stone-800 flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-wide text-stone-100">OPERATIONAL MISSIONS</h2>
            <div className="text-xs text-stone-400 flex items-center gap-2 mt-0.5">
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              <span>
                Cycle resets in <strong className="text-stone-200 font-mono-num">{formatRemaining(resetMs)}</strong> ({localTimezone})
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded bg-stone-800 hover:bg-stone-700 text-stone-200 cursor-pointer"
            aria-label="Close Missions"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-2.5 bg-[#0B0E11] border-b border-stone-800 flex items-center gap-2">
          {(['daily', 'weekly', 'monthly'] as MissionPeriod[]).map((p) => {
            const countReady = save.missions.filter((m) => m.period === p && m.progress >= m.target && !m.claimed).length;
            return (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`px-4 py-1.5 rounded text-xs font-semibold capitalize cursor-pointer flex items-center gap-2 ${
                  period === p ? 'bg-amber-600 text-stone-950' : 'bg-stone-900 text-stone-300 hover:bg-stone-800'
                }`}
              >
                <span>{p} Missions</span>
                {countReady > 0 && <span className="font-mono-num">({countReady})</span>}
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto tactical-scroll p-5 space-y-3">
          {filtered.map((m) => {
            const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
            const complete = m.progress >= m.target;
            return (
              <div key={m.id} className="bg-[#0B0E11] border border-stone-800 rounded p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-2 flex-1">
                  <div className="flex items-center gap-2">
                    <Target className="w-4 h-4 text-amber-400" />
                    <span className="text-sm font-bold text-stone-100">{m.title}</span>
                  </div>
                  <p className="text-xs text-stone-400">{m.description}</p>
                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-2 bg-stone-900 rounded overflow-hidden">
                      <div
                        className={`h-full ${complete ? 'bg-emerald-500' : 'bg-amber-500'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-xs font-mono-num text-stone-300">
                      {Math.min(m.progress, m.target)} / {m.target}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono-num text-stone-300 flex flex-wrap gap-3">
                    <span className="text-amber-400">+{m.rewardCoins} Coins</span>
                    <span className="text-sky-400">+{m.rewardGems} Gems</span>
                    <span className="text-emerald-400">+{m.rewardScore} Score</span>
                    <span className="text-stone-400">+{m.rewardMaterials} Materials</span>
                  </div>
                </div>

                <div className="shrink-0">
                  {m.claimed ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                      <CheckCircle2 className="w-4 h-4" />
                      Claimed
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!complete}
                      onClick={() => onClaimMission(m.id)}
                      className="px-4 py-2 rounded bg-amber-600 hover:bg-amber-500 disabled:bg-stone-800 disabled:text-stone-500 text-stone-950 font-bold text-xs cursor-pointer"
                    >
                      Claim Reward
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
