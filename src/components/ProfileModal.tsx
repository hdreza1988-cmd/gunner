import { User } from 'firebase/auth';
import {
  AlertTriangle,
  Check,
  Clock,
  Cloud,
  CloudOff,
  Crown,
  Flag,
  KeyRound,
  LogIn,
  LogOut,
  Mail,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Skull,
  Tag,
  Trophy,
  UserCheck,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { AVATAR_CATALOG, getAvatarOption } from '../data/avatars';
import { WEAPONS_CATALOG } from '../data/weapons';
import { getTranslations } from '../i18n';
import { computePlayerStats } from '../systems/statCalculator';
import { SaveData } from '../types/game';
import { SciFiCrestIcon, SciFiSetBadgeIcon, SciFiStatIcon, SciFiWeaponArt } from './SciFiIcons';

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
  onSignInEmail: (email: string, password: string) => Promise<void>;
  onSignUpEmail: (email: string, password: string, callsign: string) => Promise<void>;
  onResetPassword: (email: string) => Promise<void>;
  onResendVerification: () => Promise<void>;
  onRefreshVerification: () => Promise<void>;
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
  onSignInEmail,
  onSignUpEmail,
  onResetPassword,
  onResendVerification,
  onRefreshVerification,
  onSignOut,
  onSyncNow,
}: ProfileModalProps) {
  const t = getTranslations(save.settings.language);
  const [callsignInput, setCallsignInput] = useState(save.callsign);
  const [savedCallsignNotice, setSavedCallsignNotice] = useState(false);

  const [authTab, setAuthTab] = useState<'signin' | 'signup' | 'reset'>('signin');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [localAuthError, setLocalAuthError] = useState<string | null>(null);

  const stats = computePlayerStats(save);
  const currentAvatar = getAvatarOption(save.avatarId);
  const weapon = WEAPONS_CATALOG[save.equippedWeaponId] ?? WEAPONS_CATALOG.m9_service;

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = callsignInput.trim().slice(0, 24) || 'Vanguard-01';
    setCallsignInput(cleaned);
    onUpdateCallsign(cleaned);
    setSavedCallsignNotice(true);
    window.setTimeout(() => setSavedCallsignNotice(false), 1800);
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalAuthError(null);
    setAuthNotice(null);

    const trimmedEmail = emailInput.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setLocalAuthError('Please enter a valid email address.');
      return;
    }

    if (authTab === 'reset') {
      try {
        await onResetPassword(trimmedEmail);
        setAuthNotice(t.profile.authResetSent);
      } catch (err) {
        setLocalAuthError(err instanceof Error ? err.message : String(err));
      }
      return;
    }

    if (passwordInput.length < 6) {
      setLocalAuthError('Password must be at least 6 characters.');
      return;
    }

    try {
      if (authTab === 'signin') {
        await onSignInEmail(trimmedEmail, passwordInput);
      } else {
        await onSignUpEmail(trimmedEmail, passwordInput, callsignInput.trim() || save.callsign);
        setAuthNotice(t.profile.authVerifyPrompt);
      }
    } catch (err) {
      setLocalAuthError(err instanceof Error ? err.message : String(err));
    }
  };

  const visibleAuthError = localAuthError || cloudError;
  const needsEmailVerification = Boolean(authUser && authUser.email && !authUser.emailVerified);

  return (
    <div dir={t.meta.dir} className="fixed inset-0 z-50 bg-[#05070b]/86 flex items-center justify-center p-2 sm:p-6 safe-area-overlay">
      <div className="w-full max-w-5xl max-h-[94dvh] scifi-panel border-2 border-slate-600/65 rounded-xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-3 sm:px-5 py-2 sm:py-3 border-b border-slate-700/60 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={currentAvatar.src}
              alt=""
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-lg object-cover border-2 border-amber-400 bg-[#0b0e14] shrink-0"
            />
            <span className="text-sm sm:text-base font-bold text-slate-100 truncate">{save.callsign}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] p-2 rounded-lg bg-[#0b0e14] hover:bg-[#1a2230] border border-slate-600/55 text-slate-100 flex items-center justify-center cursor-pointer shrink-0"
            aria-label={t.common.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto tactical-scroll p-3 sm:p-5 space-y-4 text-xs">
          {/* Top Row: Avatar Picker + Callsign Input & Cloud Account */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <section className="lg:col-span-7 scifi-card border-2 border-slate-700/60 rounded-xl p-4 space-y-4">
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                {AVATAR_CATALOG.map((av) => {
                  const selected = currentAvatar.id === av.id;
                  return (
                    <button
                      key={av.id}
                      type="button"
                      onClick={() => onSelectAvatar(av.id)}
                      className={`relative rounded-xl overflow-hidden border-2 aspect-square bg-[#0b0e14] transition-transform cursor-pointer ${
                        selected
                          ? 'border-amber-400 scale-[1.03] shadow-lg'
                          : 'border-slate-700/60 hover:border-slate-400 opacity-85 hover:opacity-100'
                      }`}
                      aria-label={av.id}
                    >
                      <img
                        src={av.src}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      {selected && (
                        <span className="absolute top-1 end-1 w-5 h-5 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center border border-slate-950">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <form onSubmit={handleSaveName} className="pt-3 border-t border-slate-700/60 flex items-center gap-2">
                <Tag className="w-4 h-4 text-slate-400 shrink-0" />
                <input
                  type="text"
                  maxLength={24}
                  value={callsignInput}
                  onChange={(e) => setCallsignInput(e.target.value)}
                  className="flex-1 min-w-0 bg-[#0b0e14] border-2 border-slate-600/60 focus:border-amber-400 focus:outline-none rounded-lg px-3 py-2 text-slate-100 text-xs font-bold"
                  aria-label={t.profile.callsignLabel}
                />
                <button
                  type="submit"
                  aria-label={t.profile.saveCallsign}
                  className={`min-w-[44px] min-h-[38px] px-3 py-2 rounded-lg font-bold cursor-pointer shrink-0 flex items-center justify-center ${
                    savedCallsignNotice ? 'bg-emerald-400 text-slate-950' : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                  }`}
                >
                  <Check className="w-4 h-4" />
                </button>
              </form>
            </section>

            {/* Cloud Account & Readable Authentication Screen */}
            <section className="lg:col-span-5 scifi-card border-2 border-slate-700/60 rounded-xl p-4 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-700/60">
                <div className="flex items-center gap-2 min-w-0">
                  {authUser ? (
                    <Cloud className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <CloudOff className="w-4 h-4 text-amber-400 shrink-0" />
                  )}
                  <h3 className="text-xs font-bold text-slate-100 truncate">{t.profile.accountTitle}</h3>
                </div>
                <span
                  className={`px-2 py-0.5 rounded text-[11px] font-bold shrink-0 ${
                    authUser
                      ? 'bg-emerald-950/75 border border-emerald-500/45 text-emerald-300'
                      : 'bg-amber-950/65 border border-amber-500/40 text-amber-300'
                  }`}
                >
                  {authUser ? t.profile.authStatusSignedIn : t.profile.authStatusGuest}
                </span>
              </div>

              {visibleAuthError && (
                <div
                  role="alert"
                  className="bg-rose-950/70 border border-rose-500/60 rounded-lg p-2.5 flex items-start gap-2 text-rose-200 text-[11px] leading-snug"
                >
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span className="break-words">{visibleAuthError}</span>
                </div>
              )}

              {authNotice && (
                <div className="bg-emerald-950/60 border border-emerald-500/50 rounded-lg p-2.5 flex items-start gap-2 text-emerald-200 text-[11px] leading-snug">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{authNotice}</span>
                </div>
              )}

              {!authUser ? (
                <div className="space-y-3">
                  {/* Auth Mode Tabs */}
                  <div className="grid grid-cols-3 gap-1.5 bg-[#0b0e14] p-1 rounded-xl border border-slate-700/60">
                    {(
                      [
                        { id: 'signin', label: t.profile.authSignInTab },
                        { id: 'signup', label: t.profile.authSignUpTab },
                        { id: 'reset', label: t.profile.authResetTab },
                      ] as const
                    ).map((mode) => (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => {
                          setAuthTab(mode.id);
                          setLocalAuthError(null);
                          setAuthNotice(null);
                        }}
                        className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                          authTab === mode.id
                            ? 'bg-amber-400 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {mode.label}
                      </button>
                    ))}
                  </div>

                  {/* Email & Password Form */}
                  <form onSubmit={handleAuthSubmit} className="space-y-2.5">
                    <div className="space-y-1">
                      <label htmlFor="auth-email-input" className="block text-[11px] font-semibold text-slate-300">
                        {t.profile.authEmailLabel}
                      </label>
                      <input
                        id="auth-email-input"
                        type="email"
                        required
                        autoComplete="email"
                        value={emailInput}
                        onChange={(e) => setEmailInput(e.target.value)}
                        placeholder="commander@xeno.mil"
                        dir="ltr"
                        className="w-full bg-[#0b0e14] border-2 border-slate-600/65 focus:border-amber-400 focus:outline-none rounded-lg px-3 py-2 text-slate-100 text-xs"
                      />
                    </div>

                    {authTab !== 'reset' && (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <label htmlFor="auth-password-input" className="block text-[11px] font-semibold text-slate-300">
                            {t.profile.authPasswordLabel}
                          </label>
                          {authTab === 'signin' && (
                            <button
                              type="button"
                              onClick={() => {
                                setAuthTab('reset');
                                setLocalAuthError(null);
                                setAuthNotice(null);
                              }}
                              className="text-[11px] text-sky-400 hover:text-sky-300 cursor-pointer"
                            >
                              {t.profile.authForgotPassword}
                            </button>
                          )}
                        </div>
                        <input
                          id="auth-password-input"
                          type="password"
                          required
                          minLength={6}
                          autoComplete={authTab === 'signup' ? 'new-password' : 'current-password'}
                          value={passwordInput}
                          onChange={(e) => setPasswordInput(e.target.value)}
                          placeholder="••••••••"
                          dir="ltr"
                          className="w-full bg-[#0b0e14] border-2 border-slate-600/65 focus:border-amber-400 focus:outline-none rounded-lg px-3 py-2 text-slate-100 text-xs"
                        />
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={authBusy}
                      className="w-full min-h-[40px] py-2 px-3 rounded-xl bg-sky-400 hover:bg-sky-300 disabled:opacity-60 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Mail className="w-4 h-4 shrink-0" />
                      <span>
                        {authTab === 'signin'
                          ? t.profile.authSignInBtn
                          : authTab === 'signup'
                            ? t.profile.authCreateAccountBtn
                            : t.profile.authSendResetBtn}
                      </span>
                    </button>
                  </form>

                  <div className="flex items-center gap-2 text-[11px] text-slate-400">
                    <span className="flex-1 h-px bg-slate-700/70" />
                    <span>{t.profile.authOrDivider}</span>
                    <span className="flex-1 h-px bg-slate-700/70" />
                  </div>

                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => {
                      setLocalAuthError(null);
                      setAuthNotice(null);
                      onSignInGoogle();
                    }}
                    aria-label={t.profile.signInGoogle}
                    className="w-full min-h-[42px] py-2 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 border-2 border-slate-950 shadow-[0_3px_0_#451a03] cursor-pointer"
                  >
                    <LogIn className="w-4 h-4 shrink-0" />
                    <span>{t.profile.authGoogleBtn}</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="bg-[#0b0e14] border border-slate-700/60 rounded-xl p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[11px] text-slate-400">{t.profile.signedInAs}</div>
                        <div className="text-slate-100 font-semibold truncate" dir="ltr">
                          {authUser.email || authUser.displayName || save.callsign}
                        </div>
                      </div>
                      <UserCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                    </div>

                    {authUser.email && (
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                        {needsEmailVerification ? (
                          <span className="text-amber-300 flex items-center gap-1">
                            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                            {t.profile.authUnverifiedBadge}
                          </span>
                        ) : (
                          <span className="text-emerald-400 flex items-center gap-1">
                            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                            {t.profile.authVerifiedBadge}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {needsEmailVerification && (
                    <div className="bg-amber-950/35 border border-amber-500/45 rounded-xl p-2.5 space-y-2 text-[11px] text-amber-200">
                      <p>{t.profile.authVerifyPrompt}</p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={authBusy}
                          onClick={async () => {
                            setLocalAuthError(null);
                            try {
                              await onResendVerification();
                              setAuthNotice(t.profile.authVerifyPrompt);
                            } catch (err) {
                              setLocalAuthError(err instanceof Error ? err.message : String(err));
                            }
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-[#0b0e14] hover:bg-[#1a2230] border border-amber-400/55 text-amber-200 font-bold cursor-pointer"
                        >
                          {t.profile.authResendVerifyBtn}
                        </button>
                        <button
                          type="button"
                          disabled={authBusy}
                          onClick={async () => {
                            setLocalAuthError(null);
                            try {
                              await onRefreshVerification();
                            } catch (err) {
                              setLocalAuthError(err instanceof Error ? err.message : String(err));
                            }
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold cursor-pointer"
                        >
                          {t.profile.authRefreshVerifyBtn}
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={cloudSyncing}
                      onClick={onSyncNow}
                      aria-label={t.profile.syncNowBtn}
                      className="flex-1 min-h-[42px] py-2 px-3 rounded-lg bg-[#0b0e14] hover:bg-[#1a2230] border border-slate-600/60 text-sky-300 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      <RefreshCw className={`w-4 h-4 ${cloudSyncing ? 'animate-spin' : ''}`} />
                      <span>{cloudSyncing ? t.profile.syncing : t.profile.syncNowBtn}</span>
                    </button>
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={onSignOut}
                      aria-label={t.profile.signOutBtn}
                      className="min-h-[42px] py-2 px-3.5 rounded-lg bg-rose-950/75 hover:bg-rose-900 border border-rose-500/45 text-rose-100 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>{t.profile.signOutBtn}</span>
                    </button>
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* 4 Primary Power Cards */}
          <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div aria-label={t.profile.overallPower} className="scifi-card border-2 border-sky-400/50 rounded-xl p-3.5 flex items-center justify-between">
              <SciFiStatIcon stat="power" className="w-6 h-6 shrink-0" />
              <span className="text-xl sm:text-2xl font-mono-num font-bold text-slate-50">{stats.totalPower.toLocaleString()}</span>
            </div>
            <div aria-label={t.profile.attackPower} className="scifi-card border-2 border-amber-400/45 rounded-xl p-3.5 flex items-center justify-between">
              <SciFiStatIcon stat="damage" className="w-6 h-6 shrink-0" />
              <span className="text-xl sm:text-2xl font-mono-num font-bold text-amber-200">{stats.attackPower.toLocaleString()}</span>
            </div>
            <div aria-label={t.profile.defensePower} className="scifi-card border-2 border-emerald-400/45 rounded-xl p-3.5 flex items-center justify-between">
              <SciFiStatIcon stat="defensePower" className="w-6 h-6 shrink-0" />
              <span className="text-xl sm:text-2xl font-mono-num font-bold text-emerald-200">{stats.defensePower.toLocaleString()}</span>
            </div>
            <div aria-label={t.profile.strikePower} className="scifi-card border-2 border-slate-500/55 rounded-xl p-3.5 flex items-center justify-between">
              <SciFiStatIcon stat="strikePower" className="w-6 h-6 shrink-0" />
              <span className="text-xl sm:text-2xl font-mono-num font-bold text-slate-100">{stats.strikePower.toLocaleString()}</span>
            </div>
          </section>

          {/* Detailed Player Combat Statistics */}
          <section className="scifi-card border-2 border-slate-700/60 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-slate-700/50">
              <SciFiWeaponArt weaponId={weapon.id} className="w-16 h-8" />
              <div className="flex items-center gap-2">
                {stats.activeSets.length > 0 ? (
                  stats.activeSets.map((s) => (
                    <span
                      key={s.setId}
                      className="px-2 py-1 rounded-lg bg-[#0b0e14] border border-slate-600/60 flex items-center gap-1 font-mono-num text-[11px] font-bold text-slate-200"
                      dir="ltr"
                    >
                      <SciFiSetBadgeIcon setId={s.setId} className="w-4 h-4 shrink-0" />
                      {s.count}/5
                    </span>
                  ))
                ) : (
                  <SciFiSetBadgeIcon setId="freelance" className="w-5 h-5" />
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 font-mono-num" dir="ltr">
              <div className="bg-[#0b0e14] border border-slate-700/60 rounded-lg p-2.5 flex items-center justify-between">
                <SciFiStatIcon stat="health" className="w-4 h-4 shrink-0" />
                <span className="text-sm font-bold text-slate-100">{stats.maxHealth}</span>
              </div>
              <div className="bg-[#0b0e14] border border-slate-700/60 rounded-lg p-2.5 flex items-center justify-between">
                <SciFiStatIcon stat="armor" className="w-4 h-4 shrink-0" />
                <span className="text-sm font-bold text-slate-100">
                  {stats.armor} ({Math.round(stats.damageReduction * 100)}%)
                </span>
              </div>
              <div className="bg-[#0b0e14] border border-slate-700/60 rounded-lg p-2.5 flex items-center justify-between">
                <SciFiStatIcon stat="damage" className="w-4 h-4 shrink-0" />
                <span className="text-sm font-bold text-slate-100">{stats.attackDamage}</span>
              </div>
              <div className="bg-[#0b0e14] border border-slate-700/60 rounded-lg p-2.5 flex items-center justify-between">
                <SciFiStatIcon stat="fireRate" className="w-4 h-4 shrink-0" />
                <span className="text-sm font-bold text-slate-100">{stats.fireRate}/s</span>
              </div>
              <div className="bg-[#0b0e14] border border-slate-700/60 rounded-lg p-2.5 flex items-center justify-between">
                <SciFiStatIcon stat="crit" className="w-4 h-4 shrink-0" />
                <span className="text-sm font-bold text-slate-100">{Math.round(stats.critChance * 100)}%</span>
              </div>
              <div className="bg-[#0b0e14] border border-slate-700/60 rounded-lg p-2.5 flex items-center justify-between">
                <SciFiStatIcon stat="accuracy" className="w-4 h-4 shrink-0" />
                <span className="text-sm font-bold text-slate-100">{Math.round(stats.accuracy * 100)}%</span>
              </div>
              <div className="bg-[#0b0e14] border border-slate-700/60 rounded-lg p-2.5 flex items-center justify-between">
                <SciFiStatIcon stat="moveSpeed" className="w-4 h-4 shrink-0" />
                <span className="text-sm font-bold text-slate-100">{stats.movementSpeed}</span>
              </div>
              <div className="bg-[#0b0e14] border border-slate-700/60 rounded-lg p-2.5 flex items-center justify-between">
                <SciFiStatIcon stat="reload" className="w-4 h-4 shrink-0" />
                <span className="text-sm font-bold text-slate-100">{stats.reloadTime}s</span>
              </div>
              <div className="bg-[#0b0e14] border border-slate-700/60 rounded-lg p-2.5 flex items-center justify-between">
                <SciFiStatIcon stat="weaponPower" className="w-4 h-4 shrink-0" />
                <span className="text-sm font-bold text-amber-300">{stats.weaponPower}</span>
              </div>
              <div className="bg-[#0b0e14] border border-slate-700/60 rounded-lg p-2.5 flex items-center justify-between">
                <SciFiStatIcon stat="equipPower" className="w-4 h-4 shrink-0" />
                <span className="text-sm font-bold text-sky-300">{stats.equipmentPower}</span>
              </div>
            </div>
          </section>

          {/* Personal Career & Sector Records */}
          <section className="scifi-card border-2 border-slate-700/60 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
              <span className="flex items-center gap-1.5 text-emerald-400 font-mono-num font-bold text-sm" dir="ltr">
                <SciFiCrestIcon className="w-4 h-4 shrink-0" />
                {save.competitiveScore.toLocaleString()}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono-num" dir="ltr">
              <div className="bg-[#0b0e14] border border-slate-700/60 rounded-lg p-2.5 flex items-center justify-between">
                <Flag className="w-4 h-4 text-sky-400 shrink-0" />
                <span className="text-base font-bold text-slate-100">#{save.highestCompletedStage}</span>
              </div>
              <div className="bg-[#0b0e14] border border-slate-700/60 rounded-lg p-2.5 flex items-center justify-between">
                <Skull className="w-4 h-4 text-rose-400 shrink-0" />
                <span className="text-base font-bold text-slate-100">{save.records.totalKills.toLocaleString()}</span>
              </div>
              <div className="bg-[#0b0e14] border border-slate-700/60 rounded-lg p-2.5 flex items-center justify-between">
                <Crown className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="text-base font-bold text-amber-300">{save.records.totalBossesDefeated}</span>
              </div>
              <div className="bg-[#0b0e14] border border-slate-700/60 rounded-lg p-2.5 flex items-center justify-between">
                <KeyRound className="w-4 h-4 text-sky-300 shrink-0" />
                <span className="text-base font-bold text-sky-300">{save.openedRuins.length}</span>
              </div>
            </div>

            {Object.keys(save.records.bestStageScore).length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono-num" dir="ltr">
                {Object.entries(save.records.bestStageScore).map(([stage, score]) => {
                  const sec = save.records.fastestStageClearSec[Number(stage)] ?? 0;
                  return (
                    <div key={stage} className="bg-[#0b0e14] border border-slate-700/60 rounded-lg px-3 py-2 flex items-center justify-between">
                      <span className="text-slate-100 font-bold">#{stage}</span>
                      <span className="text-emerald-400 flex items-center gap-2">
                        <span>{score.toLocaleString()}</span>
                        <span className="text-slate-400 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {String(Math.floor(sec / 60)).padStart(2, '0')}:{String(sec % 60).padStart(2, '0')}
                        </span>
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
