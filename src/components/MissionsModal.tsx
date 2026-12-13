import { CheckCircle2, Clock, Target, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getCycleTimeRemainingMs } from '../data/missions';
import { formatTemplate, getTranslations } from '../i18n';
import { MissionPeriod, SaveData } from '../types/game';

interface MissionsModalProps {
  save: SaveData;
  onClose?: () => void;
  embedded?: boolean;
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

export function MissionsModal({ save, onClose, embedded = false, onClaimMission }: MissionsModalProps) {
  const [period, setPeriod] = useState<MissionPeriod>('daily');
  const [now, setNow] = useState(() => new Date());

  const t = getTranslations(save.settings.language);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const filtered = save.missions.filter((m) => m.period === period);
  const resetMs = getCycleTimeRemainingMs(period, now);
  const localTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  const panelContent = (
    <div
      dir={t.meta.dir}
      className={
        embedded
          ? 'w-full h-full bg-[#101d36]/94 border-2 border-emerald-400/45 rounded-xl flex flex-col overflow-hidden shadow-xl'
          : 'w-full max-w-4xl max-h-[94dvh] bg-[#101d36] border-2 border-emerald-400/50 rounded-xl flex flex-col overflow-hidden shadow-2xl'
      }
    >
      <div className="px-3 sm:px-5 py-2 sm:py-3 border-b-2 border-cyan-500/25 flex items-center justify-between shrink-0">
        <div>
          <h2 className="font-display text-base sm:text-xl font-bold tracking-wide text-emerald-300">{t.missions.title}</h2>
          <div className="text-[11px] sm:text-xs text-slate-300 flex items-center gap-2 mt-0.5">
            <Clock className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span>
              {t.missions.resetsIn}{' '}
              <strong className="text-slate-100 font-mono-num" dir="ltr">
                {formatRemaining(resetMs)}
              </strong>{' '}
              ({localTimezone})
            </span>
          </div>
        </div>
        {onClose && !embedded && (
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] p-2 rounded-lg bg-[#091326] hover:bg-[#182c52] border border-cyan-500/40 text-slate-100 flex items-center justify-center cursor-pointer shrink-0"
            aria-label={t.common.close}
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

        <div className="px-3 sm:px-5 py-1.5 sm:py-2 bg-[#091326] border-b border-cyan-500/25 flex items-center gap-2 overflow-x-auto shrink-0">
          {(['daily', 'weekly', 'monthly'] as MissionPeriod[]).map((p) => {
            const countReady = save.missions.filter((m) => m.period === p && m.progress >= m.target && !m.claimed).length;
            const periodLabel = p === 'daily' ? t.missions.daily : p === 'weekly' ? t.missions.weekly : t.missions.monthly;
            return (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer flex items-center gap-2 whitespace-nowrap ${
                  period === p
                    ? 'bg-emerald-400 text-slate-950 border-2 border-slate-950 shadow-[0_2px_0_#064e3b]'
                    : 'bg-[#101d36] text-slate-200 border border-cyan-500/25 hover:bg-[#182c52]'
                }`}
              >
                <span>{periodLabel}</span>
                {countReady > 0 && <span className="font-mono-num">({countReady})</span>}
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto tactical-scroll p-2.5 sm:p-5 space-y-2.5 sm:space-y-3">
          {filtered.map((m) => {
            const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
            const complete = m.progress >= m.target;
            const mLoc = t.catalog.missions[m.id];
            const title = mLoc?.title ?? m.title;
            const desc = mLoc ? formatTemplate(mLoc.desc, { target: m.target }) : m.description;
            return (
              <div key={m.id} className="bg-[#091326] border-2 border-cyan-500/30 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-2 flex-1">
                  <div className="flex items-center gap-2">
                    <Target className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="text-sm font-bold text-slate-100">{title}</span>
                  </div>
                  <p className="text-xs text-slate-300">{desc}</p>
                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-2.5 bg-[#101d36] rounded-full overflow-hidden border border-slate-950">
                      <div
                        className={`h-full ${complete ? 'bg-emerald-400' : 'bg-cyan-400'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-xs font-mono-num text-slate-200 shrink-0" dir="ltr">
                      {Math.min(m.progress, m.target)} / {m.target}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono-num text-slate-200 flex flex-wrap gap-3">
                    <span className="text-amber-400">
                      +{m.rewardCoins} {t.common.coins}
                    </span>
                    <span className="text-cyan-400">
                      +{m.rewardGems} {t.common.gems}
                    </span>
                    <span className="text-emerald-400">
                      +{m.rewardScore} {t.common.score}
                    </span>
                    <span className="text-violet-300">
                      +{m.rewardMaterials} {t.common.materials}
                    </span>
                  </div>
                </div>

                <div className="shrink-0">
                  {m.claimed ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                      <CheckCircle2 className="w-4 h-4" />
                      {t.missions.claimed}
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!complete}
                      onClick={() => onClaimMission(m.id)}
                      className="px-4 py-2 rounded-lg bg-emerald-400 hover:bg-emerald-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-xs cursor-pointer"
                    >
                      {t.missions.claimBtn}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
      </div>
    </div>
  );

  if (embedded) return panelContent;

  return (
    <div dir={t.meta.dir} className="fixed inset-0 z-50 bg-[#050a14]/82 flex items-center justify-center p-2 sm:p-6 safe-area-overlay">
      {panelContent}
    </div>
  );
}
