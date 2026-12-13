import { Award, Compass, RefreshCw, Shield, Sword, Trophy, X, Zap } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { getAvatarOption } from '../data/avatars';
import { formatTemplate, getTranslations } from '../i18n';
import { fetchGlobalLeaderboard } from '../systems/cloudSync';
import { computePlayerStats } from '../systems/statCalculator';
import { LeaderboardEntry, SaveData } from '../types/game';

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
      ? formatTemplate(t.records.stageUnitLabel, { n: save.highestCompletedStage })
      : activeTab === 'attack_power'
        ? playerStats.attackPower.toLocaleString()
        : playerStats.totalPower.toLocaleString();

  const rankingTabs: Array<{ id: LeaderboardTab; label: string; icon: typeof Trophy }> = [
    { id: 'total_power', label: t.records.tabTotalPower, icon: Shield },
    { id: 'stage_progress', label: t.records.tabStageProgress, icon: Compass },
    { id: 'attack_power', label: t.records.tabAttackPower, icon: Sword },
  ];

  const primaryMetricHeader =
    activeTab === 'stage_progress'
      ? t.records.tabStageProgress
      : activeTab === 'attack_power'
        ? t.records.attackCol
        : t.records.powerCol;

  const renderPrimaryMetricValue = (row: LeaderboardEntry) => {
    if (activeTab === 'stage_progress') {
      return (
        <span className="text-cyan-300 font-bold">
          {formatTemplate(t.records.stageUnitLabel, { n: row.highestCompletedStage })}
        </span>
      );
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
          ? 'w-full h-full bg-[#101d36]/94 border-2 border-cyan-500/45 rounded-xl flex flex-col overflow-hidden shadow-xl'
          : 'w-full max-w-4xl max-h-[94dvh] bg-[#101d36] border-2 border-cyan-500/50 rounded-xl flex flex-col overflow-hidden shadow-2xl'
      }
    >
      {/* Header */}
      <div className="px-3 sm:px-5 py-2 sm:py-3 border-b-2 border-cyan-500/25 flex items-center justify-between gap-2 sm:gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-xl font-bold tracking-wide text-cyan-300 truncate">
              {t.records.leaderboardTitle}
            </h2>
            <p className="text-[11px] text-slate-400 truncate">
              {t.records.leaderboardSub} <span aria-hidden="true">·</span> {t.records.clickRowHint}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#091326] hover:bg-[#182c52] border border-cyan-500/40 text-cyan-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">{t.records.refreshBtn}</span>
          </button>
          {onClose && !embedded && (
            <button
              type="button"
              onClick={onClose}
              className="min-w-[44px] min-h-[44px] p-2 rounded-lg bg-[#091326] hover:bg-[#182c52] border border-cyan-500/40 text-slate-100 flex items-center justify-center cursor-pointer"
              aria-label={t.common.close}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* 3 Ranking Tabs */}
      <div className="px-3 sm:px-5 py-1.5 sm:py-2 bg-[#091326]/75 border-b border-cyan-500/20 flex flex-wrap items-center justify-between gap-2 shrink-0 text-xs">
        <div role="tablist" className="flex items-center gap-1.5 overflow-x-auto tactical-scroll">
          {rankingTabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[40px] px-3 py-1.5 rounded-lg font-bold transition-colors whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                  active
                    ? 'bg-cyan-400 text-slate-950'
                    : 'bg-[#101d36] text-slate-300 border border-cyan-500/25 hover:border-cyan-400/60'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {!currentUid && (
          <button
            type="button"
            onClick={onOpenProfile}
            className="text-[11px] text-amber-300 hover:text-amber-200 underline underline-offset-2 text-start cursor-pointer"
          >
            {t.records.guestBanner}
          </button>
        )}
      </div>

      {/* Ranking Table + Player's Own Rank Strip */}
      <div className="flex-1 min-h-0 overflow-y-auto tactical-scroll p-3 sm:p-4 text-xs space-y-3">
        {/* Player's Own Rank Summary Inside Each Ranking Tab */}
        <div className="bg-[#091326] border-2 border-cyan-400/55 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={getAvatarOption(save.avatarId).src}
              alt={save.callsign}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg object-cover border border-cyan-400 bg-[#101d36] shrink-0"
            />
            <div className="min-w-0">
              <div className="text-[11px] text-cyan-300 font-bold">{t.records.yourRankLabel}</div>
              <div className="text-xs font-bold text-slate-100 truncate">
                {save.callsign}{' '}
                <span className="text-cyan-400 font-mono-num ms-1.5">
                  {myRankIndex >= 0 ? `#${myRankIndex + 1} / ${sortedEntries.length}` : '—'}
                </span>
              </div>
            </div>
          </div>

          <div className="text-end font-mono-num">
            {myOwnEntry ? (
              <div className="text-sm">{renderPrimaryMetricValue(myOwnEntry)}</div>
            ) : (
              <div className="flex flex-col items-end">
                <span className="text-sm font-bold text-cyan-300">{myLiveMetric}</span>
                {!currentUid ? (
                  <button
                    type="button"
                    onClick={onOpenProfile}
                    className="text-[10px] text-amber-300 hover:text-amber-200 underline cursor-pointer"
                  >
                    {t.records.unrankedLabel}
                  </button>
                ) : (
                  <span className="text-[10px] text-slate-400">{t.records.unrankedLabel}</span>
                )}
              </div>
            )}
          </div>
        </div>

        {loading ? (
          <div className="py-10 text-center text-cyan-300 font-semibold">{t.records.loading}</div>
        ) : loadError ? (
          <div className="bg-rose-950/60 border border-rose-500/45 rounded-xl p-4 text-center text-rose-200 space-y-2">
            <div className="font-bold">{t.records.error}</div>
            <div className="text-[11px] opacity-80 break-words">{loadError}</div>
          </div>
        ) : sortedEntries.length === 0 ? (
          <div className="bg-[#091326] border-2 border-cyan-500/25 rounded-xl p-6 text-center text-slate-300">
            {t.records.empty}
          </div>
        ) : (
          <div className="space-y-1.5">
            {/* Column Header */}
            <div className="grid grid-cols-12 gap-2 px-3 py-1.5 text-[11px] font-semibold text-slate-400 border-b border-cyan-500/20">
              <div className="col-span-2 sm:col-span-1">{t.records.rankCol}</div>
              <div className="col-span-6 sm:col-span-5">{t.records.playerCol}</div>
              <div className="hidden sm:block sm:col-span-2 text-center">{t.records.sectorCol}</div>
              <div className="hidden sm:block sm:col-span-2 text-end">{t.records.powerCol}</div>
              <div className="col-span-4 sm:col-span-2 text-end">{primaryMetricHeader}</div>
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
                      : 'bg-[#101d36] text-slate-300 border-cyan-500/30';

              return (
                <button
                  key={row.uid}
                  type="button"
                  onClick={() => setSelectedPlayer(row)}
                  className={`w-full text-start grid grid-cols-12 gap-2 items-center px-3 py-2 rounded-xl border-2 transition-colors cursor-pointer ${
                    isSelf
                      ? 'bg-cyan-950/65 border-cyan-400 hover:bg-cyan-900/60'
                      : 'bg-[#091326] border-cyan-500/25 hover:border-cyan-400/75 hover:bg-[#101d36]'
                  }`}
                >
                  <div className="col-span-2 sm:col-span-1">
                    <span
                      className={`inline-flex items-center justify-center w-7 h-7 rounded-lg border text-xs font-mono-num font-bold ${rankBadgeClass}`}
                    >
                      {rank <= 3 ? <Award className="w-3.5 h-3.5" /> : `#${rank}`}
                    </span>
                  </div>

                  <div className="col-span-6 sm:col-span-5 flex items-center gap-2.5 min-w-0">
                    <img
                      src={av.src}
                      alt={row.callsign}
                      referrerPolicy="no-referrer"
                      className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg object-cover border border-cyan-400/60 bg-[#101d36] shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="font-bold text-slate-100 truncate flex items-center gap-1.5">
                        <span className="truncate">{row.callsign}</span>
                        {isSelf && (
                          <span className="text-[10px] font-bold text-cyan-300 shrink-0">· {t.records.youBadge}</span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono-num sm:hidden truncate">
                        {t.records.sectorCol} {row.highestCompletedStage} · {t.records.powerCol}{' '}
                        {row.overallPower.toLocaleString()}
                      </div>
                    </div>
                  </div>

                  <div className="hidden sm:block sm:col-span-2 text-center font-mono-num font-bold text-cyan-300">
                    {row.highestCompletedStage}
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
          className="fixed inset-0 z-50 bg-[#050a14]/82 flex items-center justify-center p-3 sm:p-6 safe-area-overlay"
          onClick={() => setSelectedPlayer(null)}
        >
          <div
            className="w-full max-w-md bg-[#101d36] border-2 border-cyan-400/75 rounded-xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-cyan-500/25 flex items-center justify-between gap-3">
              <h3 className="font-display text-base sm:text-lg font-bold text-cyan-300 truncate">
                {t.records.playerDetailsTitle}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedPlayer(null)}
                className="p-1.5 rounded-lg bg-[#091326] hover:bg-[#182c52] border border-cyan-500/40 text-slate-100 cursor-pointer"
                aria-label={t.common.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-4 text-xs">
              {/* 1. Player Avatar & 2. Player Name */}
              <div className="flex items-center gap-3.5 bg-[#091326] border border-cyan-500/30 rounded-xl p-3">
                <img
                  src={getAvatarOption(selectedPlayer.avatarId).src}
                  alt={selectedPlayer.callsign}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-xl object-cover border-2 border-cyan-400 bg-[#101d36] shrink-0"
                />
                <div className="min-w-0 space-y-1">
                  <div className="text-base font-bold text-slate-100 truncate">{selectedPlayer.callsign}</div>
                  {/* 4. Stage Progress */}
                  <div className="text-xs text-cyan-300 font-semibold flex items-center gap-1.5">
                    <Compass className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {t.records.stageProgressLabel}:{' '}
                      <strong className="font-mono-num text-slate-100">
                        {formatTemplate(t.records.stageUnitLabel, { n: selectedPlayer.highestCompletedStage })}
                      </strong>
                    </span>
                  </div>
                </div>
              </div>

              {/* 3. Combat Power Overview */}
              <div className="space-y-2">
                <div className="text-[11px] font-bold text-slate-300">{t.records.combatPowerOverview}</div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="bg-[#091326] border border-cyan-400/45 rounded-xl p-3">
                    <div className="text-cyan-300 font-semibold">{t.profile.overallPower}</div>
                    <div className="text-lg font-mono-num font-bold text-slate-100 mt-0.5">
                      {selectedPlayer.overallPower.toLocaleString()}
                    </div>
                  </div>
                  <div className="bg-[#091326] border border-amber-400/45 rounded-xl p-3">
                    <div className="text-amber-300 font-semibold flex items-center gap-1">
                      <Sword className="w-3.5 h-3.5 shrink-0" />
                      <span>{t.profile.attackPower}</span>
                    </div>
                    <div className="text-lg font-mono-num font-bold text-amber-200 mt-0.5">
                      {selectedPlayer.attackPower.toLocaleString()}
                    </div>
                  </div>
                  <div className="bg-[#091326] border border-emerald-400/45 rounded-xl p-3">
                    <div className="text-emerald-300 font-semibold flex items-center gap-1">
                      <Shield className="w-3.5 h-3.5 shrink-0" />
                      <span>{t.profile.defensePower}</span>
                    </div>
                    <div className="text-lg font-mono-num font-bold text-emerald-200 mt-0.5">
                      {selectedPlayer.defensePower.toLocaleString()}
                    </div>
                  </div>
                  <div className="bg-[#091326] border border-violet-400/45 rounded-xl p-3">
                    <div className="text-violet-300 font-semibold flex items-center gap-1">
                      <Zap className="w-3.5 h-3.5 shrink-0" />
                      <span>{t.profile.strikePower}</span>
                    </div>
                    <div className="text-lg font-mono-num font-bold text-violet-200 mt-0.5">
                      {selectedPlayer.strikePower.toLocaleString()}
                    </div>
                  </div>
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
    <div dir={t.meta.dir} className="fixed inset-0 z-50 bg-[#050a14]/82 flex items-center justify-center p-2 sm:p-6 safe-area-overlay">
      {panelContent}
    </div>
  );
}
