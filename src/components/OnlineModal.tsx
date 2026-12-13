import {
  AlertTriangle,
  Award,
  Compass,
  Flag,
  Hash,
  Inbox,
  LogIn,
  RefreshCw,
  Shield,
  Sword,
  Trophy,
  User,
  X,
  Zap,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { getAvatarOption } from '../data/avatars';
import { getTranslations } from '../i18n';
import { fetchGlobalLeaderboard } from '../systems/cloudSync';
import { computePlayerStats } from '../systems/statCalculator';
import { LeaderboardEntry, SaveData } from '../types/game';
import { SciFiStatIcon } from './SciFiIcons';

interface OnlineModalProps {
  save: SaveData;
  currentUid: string | null;
  onClose?: () => void;
  onOpenProfile: () => void;
  embedded?: boolean;
}

type LeaderboardTab = 'total_power' | 'stage_progress' | 'attack_power';

export function OnlineModal({
  save,
  currentUid,
  onClose,
  onOpenProfile,
  embedded = false,
}: OnlineModalProps) {
  const t = getTranslations(save.settings.language);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<LeaderboardTab>('total_power');
  const [selectedPlayer, setSelectedPlayer] = useState<LeaderboardEntry | null>(null);

  const playerStats = useMemo(() => computePlayerStats(save), [save]);

  const refresh = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const list = await fetchGlobalLeaderboard(100);
      setEntries(list);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : t.records.error);
    } finally {
      setLoading(false);
    }
  }, [t.records.error]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const sortedEntries = useMemo(() => {
    const copy = [...entries];
    if (activeTab === 'stage_progress') {
      copy.sort(
        (a, b) =>
          b.highestCompletedStage - a.highestCompletedStage ||
          b.overallPower - a.overallPower ||
          b.competitiveScore - a.competitiveScore
      );
    } else if (activeTab === 'attack_power') {
      copy.sort(
        (a, b) =>
          b.attackPower - a.attackPower ||
          b.overallPower - a.overallPower ||
          b.highestCompletedStage - a.highestCompletedStage
      );
    } else {
      copy.sort(
        (a, b) =>
          b.overallPower - a.overallPower ||
          b.highestCompletedStage - a.highestCompletedStage ||
          b.attackPower - a.attackPower
      );
    }
    return copy;
  }, [entries, activeTab]);

  const myRankIndex = useMemo(() => {
    if (!currentUid) return -1;
    return sortedEntries.findIndex((row) => row.uid === currentUid);
  }, [sortedEntries, currentUid]);

  const myOwnEntry: LeaderboardEntry | null = myRankIndex >= 0 ? sortedEntries[myRankIndex] : null;

  const myLiveMetric =
    activeTab === 'stage_progress'
      ? `#${save.highestCompletedStage}`
      : activeTab === 'attack_power'
        ? playerStats.attackPower.toLocaleString()
        : playerStats.totalPower.toLocaleString();

  const rankingTabs: Array<{ id: LeaderboardTab; label: string; icon: typeof Trophy }> = [
    { id: 'total_power', label: t.records.tabTotalPower, icon: Shield },
    { id: 'stage_progress', label: t.records.tabStageProgress, icon: Compass },
    { id: 'attack_power', label: t.records.tabAttackPower, icon: Sword },
  ];

  const ActiveMetricIcon = activeTab === 'stage_progress' ? Compass : activeTab === 'attack_power' ? Sword : Shield;

  const renderPrimaryMetricValue = (row: LeaderboardEntry) => {
    if (activeTab === 'stage_progress') {
      return <span className="text-sky-300 font-bold">#{row.highestCompletedStage}</span>;
    }
    if (activeTab === 'attack_power') {
      return <span className="text-amber-300 font-bold">{row.attackPower.toLocaleString()}</span>;
    }
    return <span className="text-emerald-300 font-bold">{row.overallPower.toLocaleString()}</span>;
  };

  const panelContent = (
    <div
      dir={t.meta.dir}
      className={
        embedded
          ? 'w-full h-full scifi-panel border-2 border-slate-600/60 rounded-xl flex flex-col overflow-hidden'
          : 'w-full max-w-4xl max-h-[94dvh] scifi-panel border-2 border-slate-600/65 rounded-xl flex flex-col overflow-hidden'
      }
    >
      {/* Header */}
      <div className="px-3 sm:px-5 py-2 sm:py-3 border-b border-slate-700/60 flex items-center justify-between gap-2 sm:gap-3 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-[#0b0e14] border border-amber-400/50 flex items-center justify-center text-amber-400">
            <Trophy className="w-5 h-5" />
          </div>
          <span className="font-mono-num text-xs font-bold text-slate-300" dir="ltr">
            {sortedEntries.length}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            aria-label={t.records.refreshBtn}
            className="min-w-[44px] min-h-[42px] px-3 py-1.5 rounded-lg bg-[#0b0e14] hover:bg-[#1a2230] border border-slate-600/55 text-sky-300 flex items-center justify-center cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          {onClose && !embedded && (
            <button
              type="button"
              onClick={onClose}
              className="min-w-[44px] min-h-[44px] p-2 rounded-lg bg-[#0b0e14] hover:bg-[#1a2230] border border-slate-600/55 text-slate-100 flex items-center justify-center cursor-pointer"
              aria-label={t.common.close}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* 3 Ranking Tabs */}
      <div className="px-3 sm:px-5 py-1.5 sm:py-2 bg-[#090c11] border-b border-slate-700/60 flex items-center justify-between gap-2 shrink-0 text-xs">
        <div role="tablist" className="flex items-center gap-1.5 overflow-x-auto tactical-scroll">
          {rankingTabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={active}
                aria-label={tab.label}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[40px] min-w-[52px] px-4 py-1.5 rounded-lg font-bold transition-colors flex items-center justify-center cursor-pointer ${
                  active
                    ? 'bg-amber-400 text-slate-950 border-2 border-slate-950'
                    : 'bg-[#121721] text-slate-300 border border-slate-600/50 hover:border-slate-400'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
              </button>
            );
          })}
        </div>

        {!currentUid && (
          <button
            type="button"
            onClick={onOpenProfile}
            aria-label={t.records.guestBanner}
            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-amber-950/60 hover:bg-amber-900/70 border border-amber-500/50 text-amber-300 flex items-center justify-center cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Ranking Table + Player's Own Rank Strip */}
      <div className="flex-1 min-h-0 overflow-y-auto tactical-scroll p-3 sm:p-4 text-xs space-y-3">
        <div
          aria-label={t.records.yourRankLabel}
          className="scifi-card border-2 border-amber-400/55 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={getAvatarOption(save.avatarId).src}
              alt=""
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-lg object-cover border border-amber-400 bg-[#0b0e14] shrink-0"
            />
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-bold text-slate-100 truncate">{save.callsign}</span>
              <span className="text-amber-300 font-mono-num font-bold shrink-0" dir="ltr">
                {myRankIndex >= 0 ? `#${myRankIndex + 1} / ${sortedEntries.length}` : '—'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 font-mono-num shrink-0" dir="ltr">
            <ActiveMetricIcon className="w-4 h-4 text-sky-400 shrink-0" />
            {myOwnEntry ? (
              <div className="text-sm">{renderPrimaryMetricValue(myOwnEntry)}</div>
            ) : (
              <span className="text-sm font-bold text-sky-300">{myLiveMetric}</span>
            )}
          </div>
        </div>

        {loading ? (
          <div className="py-10 flex items-center justify-center text-sky-400">
            <RefreshCw className="w-6 h-6 animate-spin" />
          </div>
        ) : loadError ? (
          <div className="bg-rose-950/60 border border-rose-500/45 rounded-xl p-5 flex flex-col items-center gap-3 text-rose-300">
            <AlertTriangle className="w-6 h-6" />
            <button
              type="button"
              onClick={refresh}
              aria-label={t.records.refreshBtn}
              className="px-4 py-2 rounded-lg bg-[#0b0e14] border border-rose-400/50 text-rose-200 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        ) : sortedEntries.length === 0 ? (
          <div className="bg-[#0b0e14] border-2 border-slate-700/60 rounded-xl p-6 flex items-center justify-center text-slate-400">
            <Inbox className="w-7 h-7" />
          </div>
        ) : (
          <div className="space-y-1.5">
            {/* Icon Column Header */}
            <div className="grid grid-cols-12 gap-2 px-3 py-1.5 text-slate-400 border-b border-slate-700/60">
              <div className="col-span-2 sm:col-span-1 flex items-center">
                <Hash className="w-3.5 h-3.5" />
              </div>
              <div className="col-span-6 sm:col-span-5 flex items-center">
                <User className="w-3.5 h-3.5" />
              </div>
              <div className="hidden sm:flex sm:col-span-2 items-center justify-center">
                <Flag className="w-3.5 h-3.5" />
              </div>
              <div className="hidden sm:flex sm:col-span-2 items-center justify-end">
                <Zap className="w-3.5 h-3.5" />
              </div>
              <div className="col-span-4 sm:col-span-2 flex items-center justify-end">
                <ActiveMetricIcon className="w-3.5 h-3.5 text-amber-400" />
              </div>
            </div>

            {sortedEntries.map((row, idx) => {
              const rank = idx + 1;
              const isSelf = Boolean(currentUid && row.uid === currentUid);
              const av = getAvatarOption(row.avatarId);
              const rankBadgeClass =
                rank === 1
                  ? 'bg-amber-400 text-slate-950 border-amber-200'
                  : rank === 2
                    ? 'bg-slate-200 text-slate-950 border-white'
                    : rank === 3
                      ? 'bg-amber-700 text-amber-100 border-amber-500'
                      : 'bg-[#121721] text-slate-300 border-slate-600/50';

              return (
                <button
                  key={row.uid}
                  type="button"
                  onClick={() => setSelectedPlayer(row)}
                  className={`w-full text-start grid grid-cols-12 gap-2 items-center px-3 py-2 rounded-xl border-2 transition-colors cursor-pointer ${
                    isSelf
                      ? 'bg-amber-950/35 border-amber-400 hover:bg-amber-900/35'
                      : 'bg-[#0b0e14] border-slate-700/50 hover:border-slate-500 hover:bg-[#121721]'
                  }`}
                >
                  <div className="col-span-2 sm:col-span-1">
                    <span
                      className={`inline-flex items-center justify-center w-7 h-7 rounded-lg border text-xs font-mono-num font-bold ${rankBadgeClass}`}
                      dir="ltr"
                    >
                      {rank <= 3 ? <Award className="w-3.5 h-3.5" /> : `#${rank}`}
                    </span>
                  </div>

                  <div className="col-span-6 sm:col-span-5 flex items-center gap-2.5 min-w-0">
                    <img
                      src={av.src}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg object-cover border border-slate-500/70 bg-[#0b0e14] shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="font-bold text-slate-100 truncate">{row.callsign}</div>
                      <div className="text-[10px] text-slate-400 font-mono-num sm:hidden flex items-center gap-2" dir="ltr">
                        <span className="flex items-center gap-0.5">
                          <Flag className="w-2.5 h-2.5" />
                          {row.highestCompletedStage}
                        </span>
                        <span className="flex items-center gap-0.5">
                          <Zap className="w-2.5 h-2.5" />
                          {row.overallPower.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="hidden sm:block sm:col-span-2 text-center font-mono-num font-bold text-sky-300" dir="ltr">
                    #{row.highestCompletedStage}
                  </div>

                  <div className="hidden sm:block sm:col-span-2 text-end font-mono-num font-semibold text-slate-200">
                    {row.overallPower.toLocaleString()}
                  </div>

                  <div className="col-span-4 sm:col-span-2 text-end font-mono-num">
                    {renderPrimaryMetricValue(row)}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Clicked Player Details Modal */}
      {selectedPlayer && (
        <div
          className="fixed inset-0 z-50 bg-[#05070b]/86 flex items-center justify-center p-3 sm:p-6 safe-area-overlay"
          onClick={() => setSelectedPlayer(null)}
        >
          <div
            className="w-full max-w-md scifi-panel border-2 border-slate-600/75 rounded-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-700/60 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-amber-400">
                <Trophy className="w-5 h-5 shrink-0" />
              </div>
              <button
                type="button"
                onClick={() => setSelectedPlayer(null)}
                className="p-1.5 rounded-lg bg-[#0b0e14] hover:bg-[#1a2230] border border-slate-600/55 text-slate-100 cursor-pointer"
                aria-label={t.common.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-4 text-xs">
              <div className="flex items-center gap-3.5 bg-[#0b0e14] border border-slate-700/60 rounded-xl p-3">
                <img
                  src={getAvatarOption(selectedPlayer.avatarId).src}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-xl object-cover border-2 border-amber-400 bg-[#0b0e14] shrink-0"
                />
                <div className="min-w-0 space-y-1.5">
                  <div className="text-base font-bold text-slate-100 truncate">{selectedPlayer.callsign}</div>
                  <div className="text-xs text-sky-300 font-mono-num font-bold flex items-center gap-1.5" dir="ltr">
                    <Compass className="w-4 h-4 shrink-0" />
                    <span>#{selectedPlayer.highestCompletedStage}</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div aria-label={t.profile.overallPower} className="bg-[#0b0e14] border border-sky-400/45 rounded-xl p-3 flex items-center justify-between">
                  <SciFiStatIcon stat="power" className="w-5 h-5 shrink-0" />
                  <span className="text-lg font-mono-num font-bold text-slate-100">
                    {selectedPlayer.overallPower.toLocaleString()}
                  </span>
                </div>
                <div aria-label={t.profile.attackPower} className="bg-[#0b0e14] border border-amber-400/45 rounded-xl p-3 flex items-center justify-between">
                  <SciFiStatIcon stat="damage" className="w-5 h-5 shrink-0" />
                  <span className="text-lg font-mono-num font-bold text-amber-200">
                    {selectedPlayer.attackPower.toLocaleString()}
                  </span>
                </div>
                <div aria-label={t.profile.defensePower} className="bg-[#0b0e14] border border-emerald-400/45 rounded-xl p-3 flex items-center justify-between">
                  <SciFiStatIcon stat="defensePower" className="w-5 h-5 shrink-0" />
                  <span className="text-lg font-mono-num font-bold text-emerald-200">
                    {selectedPlayer.defensePower.toLocaleString()}
                  </span>
                </div>
                <div aria-label={t.profile.strikePower} className="bg-[#0b0e14] border border-slate-500/50 rounded-xl p-3 flex items-center justify-between">
                  <SciFiStatIcon stat="strikePower" className="w-5 h-5 shrink-0" />
                  <span className="text-lg font-mono-num font-bold text-slate-100">
                    {selectedPlayer.strikePower.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (embedded) return panelContent;

  return (
    <div dir={t.meta.dir} className="fixed inset-0 z-50 bg-[#05070b]/86 flex items-center justify-center p-2 sm:p-6 safe-area-overlay">
      {panelContent}
    </div>
  );
}
