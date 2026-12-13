import {
  CalendarDays,
  CalendarRange,
  Check,
  CheckCircle2,
  Clock,
  Gift,
  Sun,
  Target,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { getCycleTimeRemainingMs } from '../data/missions';
import { getTranslations } from '../i18n';
import { MissionPeriod, SaveData } from '../types/game';
import {
  SciFiCoinIcon,
  SciFiCrestIcon,
  SciFiGemIcon,
  SciFiMaterialsIcon,
  SciFiMissionMetricIcon,
} from './SciFiIcons';

interface MissionsModalProps {
  save: SaveData;
  onClose?: () => void;
  embedded?: boolean;
  onClaimMission: (missionId: string) => void;
}

function formatRemainingNumeric(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const hh = String(hours).padStart(2, '0');
  const mm = String(mins).padStart(2, '0');
  if (days > 0) return `${days} · ${hh}:${mm}`;
  return `${hh}:${mm}`;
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

  const periodTabs: Array<{ id: MissionPeriod; label: string; icon: typeof Sun; num: string }> = [
    { id: 'daily', label: t.missions.daily, icon: Sun, num: '1' },
    { id: 'weekly', label: t.missions.weekly, icon: CalendarRange, num: '7' },
    { id: 'monthly', label: t.missions.monthly, icon: CalendarDays, num: '30' },
  ];

  const panelContent = (
    <div
      dir={t.meta.dir}
      className={
        embedded
          ? 'w-full h-full scifi-panel border-2 border-slate-600/60 rounded-xl flex flex-col overflow-hidden'
          : 'w-full max-w-4xl max-h-[94dvh] scifi-panel border-2 border-slate-600/65 rounded-xl flex flex-col overflow-hidden'
      }
    >
      {/* Header: Target Icon + Numeric Countdown */}
      <div className="px-3 sm:px-5 py-2 sm:py-3 border-b border-slate-700/60 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#0b0e14] border border-emerald-500/45 flex items-center justify-center text-emerald-400">
            <Target className="w-5 h-5" />
          </div>
          <div className="flex items-center gap-2 text-xs sm:text-sm font-mono-num text-slate-200" dir="ltr">
            <Clock className="w-4 h-4 text-sky-400 shrink-0" />
            <span className="font-bold">{formatRemainingNumeric(resetMs)}</span>
          </div>
        </div>
        {onClose && !embedded && (
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] p-2 rounded-lg bg-[#0b0e14] hover:bg-[#1a2230] border border-slate-600/55 text-slate-100 flex items-center justify-center cursor-pointer shrink-0"
            aria-label={t.common.close}
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Period Icon Tabs */}
      <div className="px-3 sm:px-5 py-1.5 sm:py-2 bg-[#0a0d13] border-b border-slate-700/60 flex items-center gap-2 overflow-x-auto shrink-0">
        {periodTabs.map((pt) => {
          const Icon = pt.icon;
          const countReady = save.missions.filter((m) => m.period === pt.id && m.progress >= m.target && !m.claimed).length;
          const active = period === pt.id;
          return (
            <button
              key={pt.id}
              type="button"
              onClick={() => setPeriod(pt.id)}
              aria-label={pt.label}
              className={`min-h-[42px] px-4 py-1.5 rounded-lg text-xs font-mono-num font-bold cursor-pointer flex items-center gap-2 whitespace-nowrap ${
                active
                  ? 'bg-emerald-400 text-slate-950 border-2 border-slate-950 shadow-[0_2px_0_#064e3b]'
                  : 'bg-[#121721] text-slate-200 border border-slate-600/50 hover:border-slate-400'
              }`}
              dir="ltr"
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{pt.num}</span>
              {countReady > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold leading-none ${
                    active ? 'bg-slate-950 text-emerald-300' : 'bg-emerald-400 text-slate-950'
                  }`}
                >
                  {countReady}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Missions List */}
      <div className="flex-1 overflow-y-auto tactical-scroll p-2.5 sm:p-5 space-y-2.5 sm:space-y-3">
        {filtered.map((m) => {
          const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
          const complete = m.progress >= m.target;
          const mLoc = t.catalog.missions[m.id];
          return (
            <div
              key={m.id}
              aria-label={mLoc?.title ?? m.title}
              className="scifi-card border-2 border-slate-700/60 rounded-xl p-3.5 sm:p-4 flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3.5 flex-1 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-[#0b0e14] border border-slate-600/65 flex items-center justify-center shrink-0">
                  <SciFiMissionMetricIcon metric={m.metric} className="w-5 h-5" />
                </div>

                <div className="space-y-2 flex-1 min-w-0">
                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-2.5 bg-[#0b0e14] rounded-full overflow-hidden border border-slate-950">
                      <div
                        className={`h-full ${complete ? 'bg-emerald-400' : 'bg-sky-400'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-xs font-mono-num font-bold text-slate-100 shrink-0" dir="ltr">
                      {Math.min(m.progress, m.target)} / {m.target}
                    </span>
                  </div>

                  <div className="text-xs font-mono-num text-slate-200 flex flex-wrap items-center gap-3" dir="ltr">
                    <span className="flex items-center gap-1 text-amber-400 font-bold">
                      <SciFiCoinIcon className="w-3.5 h-3.5 shrink-0" />
                      +{m.rewardCoins}
                    </span>
                    <span className="flex items-center gap-1 text-sky-400 font-bold">
                      <SciFiGemIcon className="w-3.5 h-3.5 shrink-0" />
                      +{m.rewardGems}
                    </span>
                    <span className="flex items-center gap-1 text-emerald-400 font-bold">
                      <SciFiCrestIcon className="w-3.5 h-3.5 shrink-0" />
                      +{m.rewardScore}
                    </span>
                    <span className="flex items-center gap-1 text-slate-300 font-bold">
                      <SciFiMaterialsIcon className="w-3.5 h-3.5 shrink-0" />
                      +{m.rewardMaterials}
                    </span>
                  </div>
                </div>
              </div>

              <div className="shrink-0">
                {m.claimed ? (
                  <div
                    aria-label={t.missions.claimed}
                    className="min-w-[48px] min-h-[44px] rounded-xl bg-emerald-950/50 border border-emerald-500/45 text-emerald-400 flex items-center justify-center"
                  >
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={!complete}
                    onClick={() => onClaimMission(m.id)}
                    aria-label={t.missions.claimBtn}
                    className="min-w-[52px] min-h-[44px] px-3.5 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:bg-slate-800 disabled:text-slate-600 text-slate-950 font-bold flex items-center justify-center cursor-pointer"
                  >
                    {complete ? <Gift className="w-5 h-5" /> : <Check className="w-4 h-4 opacity-50" />}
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
    <div dir={t.meta.dir} className="fixed inset-0 z-50 bg-[#05070b]/86 flex items-center justify-center p-2 sm:p-6 safe-area-overlay">
      {panelContent}
    </div>
  );
}
