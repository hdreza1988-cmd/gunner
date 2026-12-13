import { User } from 'firebase/auth';
import { Check, Cloud, CloudOff, LogIn, LogOut, RefreshCw, Shield, Sword, Trophy, UserCheck, X, Zap } from 'lucide-react';
import { useState } from 'react';
import { AVATAR_CATALOG, getAvatarOption } from '../data/avatars';
import { WEAPONS_CATALOG } from '../data/weapons';
import { getTranslations } from '../i18n';
import { computePlayerStats } from '../systems/statCalculator';
import { SaveData } from '../types/game';

interface ProfileModalProps {
  save: SaveData;
  authUser: User | null;
  authBusy: boolean;
  cloudSyncing: boolean;
  cloudError: string | null;
  onClose: () => void;
  onSelectAvatar: (avatarId: string) => void;
  onUpdateCallsign: (callsign: string) => void;
  onSignInGoogle: () => void;
  onSignOut: () => void;
  onSyncNow: () => void;
}

export function ProfileModal({
  save,
  authUser,
  authBusy,
  cloudSyncing,
  cloudError,
  onClose,
  onSelectAvatar,
  onUpdateCallsign,
  onSignInGoogle,
  onSignOut,
  onSyncNow,
}: ProfileModalProps) {
  const t = getTranslations(save.settings.language);
  const [callsignInput, setCallsignInput] = useState(save.callsign);
  const [savedCallsignNotice, setSavedCallsignNotice] = useState(false);

  const stats = computePlayerStats(save);
  const currentAvatar = getAvatarOption(save.avatarId);
  const weapon = WEAPONS_CATALOG[save.equippedWeaponId] ?? WEAPONS_CATALOG.m9_service;
  const weaponName = t.catalog.weapons[weapon.id]?.name ?? weapon.name;
  const activeSetText =
    stats.activeSets.length > 0
      ? stats.activeSets.map((s) => `${t.catalog.sets[s.setId].name} (${s.count}/5)`).join(' · ')
      : t.catalog.sets.freelance.name;

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = callsignInput.trim().slice(0, 24) || 'Vanguard-01';
    setCallsignInput(cleaned);
    onUpdateCallsign(cleaned);
    setSavedCallsignNotice(true);
    window.setTimeout(() => setSavedCallsignNotice(false), 1800);
  };

  return (
    <div dir={t.meta.dir} className="fixed inset-0 z-50 bg-[#050a14]/84 flex items-center justify-center p-2 sm:p-6 safe-area-overlay">
      <div className="w-full max-w-5xl max-h-[94dvh] bg-[#101d36] border-2 border-cyan-500/50 rounded-xl flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-3 sm:px-5 py-2 sm:py-3 border-b-2 border-cyan-500/25 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={currentAvatar.src}
              alt={save.callsign}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-lg object-cover border-2 border-cyan-400 bg-[#091326] shrink-0"
            />
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-2xl font-bold tracking-wide text-cyan-300 truncate">{t.profile.title}</h2>
              <div className="text-[11px] text-slate-400 font-mono-num truncate">
                {t.profile.playerIdLabel}: {save.playerId} <span aria-hidden="true">·</span> {save.callsign}
              </div>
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

        {/* Body */}
        <div className="flex-1 overflow-y-auto tactical-scroll p-3 sm:p-5 space-y-4 sm:space-y-5 text-xs">
          {/* Top Row: Identity / Avatar Selector + Firebase Account Login */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Avatar & Name Editor */}
            <section className="lg:col-span-7 bg-[#091326] border-2 border-cyan-500/30 rounded-xl p-4 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-100">{t.profile.avatarTitle}</h3>
                <span className="text-[11px] text-cyan-300/80">{save.callsign}</span>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                {AVATAR_CATALOG.map((av) => {
                  const selected = currentAvatar.id === av.id;
                  return (
                    <button
                      key={av.id}
                      type="button"
                      onClick={() => onSelectAvatar(av.id)}
                      className={`relative rounded-xl overflow-hidden border-2 aspect-square bg-[#101d36] transition-transform cursor-pointer ${
                        selected
                          ? 'border-cyan-400 scale-[1.03] shadow-lg shadow-cyan-500/25'
                          : 'border-cyan-500/25 hover:border-cyan-400/70 opacity-85 hover:opacity-100'
                      }`}
                      aria-label={av.id}
                    >
                      <img
                        src={av.src}
                        alt={av.id}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      {selected && (
                        <span className="absolute top-1 end-1 w-5 h-5 rounded-full bg-cyan-400 text-slate-950 flex items-center justify-center border border-slate-950">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Player Name Form */}
              <form onSubmit={handleSaveName} className="pt-3 border-t border-cyan-500/20 space-y-2">
                <label className="block text-[11px] font-semibold text-slate-300">{t.profile.callsignLabel}</label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={24}
                    value={callsignInput}
                    onChange={(e) => setCallsignInput(e.target.value)}
                    className="flex-1 min-w-0 bg-[#101d36] border-2 border-cyan-500/35 focus:border-cyan-400 focus:outline-none rounded-lg px-3 py-2 text-slate-100 text-xs"
                    aria-label={t.profile.callsignLabel}
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold whitespace-nowrap cursor-pointer shrink-0"
                  >
                    {savedCallsignNotice ? t.common.save + ' ✓' : t.profile.saveCallsign}
                  </button>
                </div>
              </form>
            </section>

            {/* Firebase Account & Cloud Sync */}
            <section className="lg:col-span-5 bg-[#091326] border-2 border-cyan-500/30 rounded-xl p-4 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                    {authUser ? (
                      <Cloud className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : (
                      <CloudOff className="w-4 h-4 text-amber-400 shrink-0" />
                    )}
                    <span>{t.profile.accountTitle}</span>
                  </h3>
                </div>

                {authUser ? (
                  <div className="bg-[#101d36] border border-emerald-500/35 rounded-xl p-3 space-y-1.5">
                    <div className="flex items-center gap-2 text-emerald-300 font-bold">
                      <UserCheck className="w-4 h-4 shrink-0" />
                      <span>{t.profile.signedInAs}</span>
                    </div>
                    <div className="text-slate-100 font-semibold truncate">{authUser.displayName || save.callsign}</div>
                    {authUser.email && <div className="text-[11px] text-slate-400 truncate" dir="ltr">{authUser.email}</div>}
                    <div className="text-[11px] text-cyan-300 pt-1">
                      {cloudSyncing ? t.profile.syncing : t.profile.cloudSynced}
                    </div>
                  </div>
                ) : (
                  <div className="bg-[#101d36] border border-cyan-500/25 rounded-xl p-3 space-y-1.5">
                    <div className="text-amber-300 font-bold">{t.profile.guestMode}</div>
                    <p className="text-[11px] text-slate-300 leading-relaxed">{t.profile.cloudPrompt}</p>
                  </div>
                )}

                {cloudError && (
                  <div className="bg-rose-950/70 border border-rose-500/50 rounded-lg px-3 py-2 text-[11px] text-rose-200 break-words">
                    {cloudError}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!authUser ? (
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={onSignInGoogle}
                    className="w-full py-2.5 px-4 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:opacity-60 text-slate-950 font-bold flex items-center justify-center gap-2 border-2 border-slate-950 shadow-[0_3px_0_#083344] cursor-pointer"
                  >
                    <LogIn className="w-4 h-4 shrink-0" />
                    <span>{t.profile.signInGoogle}</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={cloudSyncing}
                      onClick={onSyncNow}
                      className="flex-1 py-2 px-3 rounded-lg bg-[#101d36] hover:bg-[#182c52] border border-cyan-500/40 text-cyan-200 font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${cloudSyncing ? 'animate-spin' : ''}`} />
                      <span>{cloudSyncing ? t.profile.syncing : t.profile.syncNowBtn}</span>
                    </button>
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={onSignOut}
                      className="py-2 px-3 rounded-lg bg-rose-950/75 hover:bg-rose-900 border border-rose-500/45 text-rose-100 font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>{t.profile.signOutBtn}</span>
                    </button>
                  </>
                )}
              </div>
            </section>
          </div>

          {/* 4 Primary Power Cards: Overall, Attack, Defense, Strike */}
          <section className="space-y-2.5">
            <h3 className="text-sm font-bold text-slate-100">{t.profile.powerMetricsTitle}</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="bg-[#091326] border-2 border-cyan-400/55 rounded-xl p-3.5">
                <div className="text-cyan-300 font-semibold">{t.profile.overallPower}</div>
                <div className="text-2xl font-mono-num font-bold text-slate-50 mt-1">{stats.totalPower.toLocaleString()}</div>
              </div>
              <div className="bg-[#091326] border-2 border-amber-400/45 rounded-xl p-3.5">
                <div className="text-amber-300 font-semibold flex items-center gap-1.5">
                  <Sword className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.profile.attackPower}</span>
                </div>
                <div className="text-2xl font-mono-num font-bold text-amber-200 mt-1">{stats.attackPower.toLocaleString()}</div>
              </div>
              <div className="bg-[#091326] border-2 border-emerald-400/45 rounded-xl p-3.5">
                <div className="text-emerald-300 font-semibold flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.profile.defensePower}</span>
                </div>
                <div className="text-2xl font-mono-num font-bold text-emerald-200 mt-1">{stats.defensePower.toLocaleString()}</div>
              </div>
              <div className="bg-[#091326] border-2 border-violet-400/50 rounded-xl p-3.5">
                <div className="text-violet-300 font-semibold flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.profile.strikePower}</span>
                </div>
                <div className="text-2xl font-mono-num font-bold text-violet-200 mt-1">{stats.strikePower.toLocaleString()}</div>
              </div>
            </div>
          </section>

          {/* Detailed Player Combat Statistics */}
          <section className="bg-[#091326] border-2 border-cyan-500/30 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-100">{t.profile.detailedStatsTitle}</h3>
              <div className="text-[11px] text-cyan-300">
                {t.title.weaponLabel}: {weaponName} <span aria-hidden="true">·</span> {activeSetText}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2.5">
              <div className="bg-[#101d36] border border-cyan-500/25 rounded-lg p-2.5">
                <div className="text-slate-400">{t.armory.statHp}</div>
                <div className="text-sm font-mono-num font-bold text-slate-100 mt-0.5">{stats.maxHealth}</div>
              </div>
              <div className="bg-[#101d36] border border-cyan-500/25 rounded-lg p-2.5">
                <div className="text-slate-400">{t.armory.statArmor}</div>
                <div className="text-sm font-mono-num font-bold text-slate-100 mt-0.5">
                  {stats.armor} ({Math.round(stats.damageReduction * 100)}%)
                </div>
              </div>
              <div className="bg-[#101d36] border border-cyan-500/25 rounded-lg p-2.5">
                <div className="text-slate-400">{t.armory.statDamage}</div>
                <div className="text-sm font-mono-num font-bold text-slate-100 mt-0.5">{stats.attackDamage}</div>
              </div>
              <div className="bg-[#101d36] border border-cyan-500/25 rounded-lg p-2.5">
                <div className="text-slate-400">{t.armory.statFireRate}</div>
                <div className="text-sm font-mono-num font-bold text-slate-100 mt-0.5">{stats.fireRate}/s</div>
              </div>
              <div className="bg-[#101d36] border border-cyan-500/25 rounded-lg p-2.5">
                <div className="text-slate-400">{t.armory.statCrit}</div>
                <div className="text-sm font-mono-num font-bold text-slate-100 mt-0.5">{Math.round(stats.critChance * 100)}%</div>
              </div>
              <div className="bg-[#101d36] border border-cyan-500/25 rounded-lg p-2.5">
                <div className="text-slate-400">{t.armory.statAccuracy}</div>
                <div className="text-sm font-mono-num font-bold text-slate-100 mt-0.5">{Math.round(stats.accuracy * 100)}%</div>
              </div>
              <div className="bg-[#101d36] border border-cyan-500/25 rounded-lg p-2.5">
                <div className="text-slate-400">{t.armory.statSpeed}</div>
                <div className="text-sm font-mono-num font-bold text-slate-100 mt-0.5">{stats.movementSpeed}</div>
              </div>
              <div className="bg-[#101d36] border border-cyan-500/25 rounded-lg p-2.5">
                <div className="text-slate-400">{t.armory.statReload}</div>
                <div className="text-sm font-mono-num font-bold text-slate-100 mt-0.5">{stats.reloadTime}s</div>
              </div>
              <div className="bg-[#101d36] border border-cyan-500/25 rounded-lg p-2.5">
                <div className="text-slate-400">{t.armory.weaponPower}</div>
                <div className="text-sm font-mono-num font-bold text-cyan-300 mt-0.5">{stats.weaponPower}</div>
              </div>
              <div className="bg-[#101d36] border border-cyan-500/25 rounded-lg p-2.5">
                <div className="text-slate-400">{t.records.equipPower}</div>
                <div className="text-sm font-mono-num font-bold text-cyan-300 mt-0.5">{stats.equipmentPower}</div>
              </div>
            </div>
          </section>

          {/* Personal Career & Sector Records */}
          <section className="bg-[#091326] border-2 border-cyan-500/30 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
                <span>{t.profile.careerTitle}</span>
              </h3>
              <span className="text-emerald-400 font-mono-num font-bold">
                {t.records.compScore}: {save.competitiveScore.toLocaleString()}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="bg-[#101d36] border border-cyan-500/25 rounded-lg p-2.5">
                <div className="text-slate-400">{t.records.highestStage}</div>
                <div className="text-base font-mono-num font-bold text-slate-100 mt-0.5">{save.highestCompletedStage}</div>
              </div>
              <div className="bg-[#101d36] border border-cyan-500/25 rounded-lg p-2.5">
                <div className="text-slate-400">{t.records.totalKills}</div>
                <div className="text-base font-mono-num font-bold text-slate-100 mt-0.5">{save.records.totalKills.toLocaleString()}</div>
              </div>
              <div className="bg-[#101d36] border border-cyan-500/25 rounded-lg p-2.5">
                <div className="text-slate-400">{t.records.bossesDefeated}</div>
                <div className="text-base font-mono-num font-bold text-violet-300 mt-0.5">{save.records.totalBossesDefeated}</div>
              </div>
              <div className="bg-[#101d36] border border-cyan-500/25 rounded-lg p-2.5">
                <div className="text-slate-400">{t.records.ruinsOpened}</div>
                <div className="text-base font-mono-num font-bold text-cyan-300 mt-0.5">{save.openedRuins.length}</div>
              </div>
            </div>

            {Object.keys(save.records.bestStageScore).length === 0 ? (
              <p className="text-slate-400">{t.records.noRecordsYet}</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {Object.entries(save.records.bestStageScore).map(([stage, score]) => {
                  const sec = save.records.fastestStageClearSec[Number(stage)] ?? 0;
                  return (
                    <div key={stage} className="bg-[#101d36] border border-cyan-500/25 rounded-lg px-3 py-2 flex justify-between font-mono-num">
                      <span className="text-slate-100 font-sans">
                        {t.hud.stage} {stage}
                      </span>
                      <span className="text-emerald-400" dir="ltr">
                        {score.toLocaleString()} · {String(Math.floor(sec / 60)).padStart(2, '0')}:{String(sec % 60).padStart(2, '0')}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
