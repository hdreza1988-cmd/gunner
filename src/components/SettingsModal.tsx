import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  CloudRain,
  Crosshair,
  Download,
  Eye,
  Gamepad2,
  Gauge,
  Languages,
  LocateFixed,
  MapPin,
  Maximize2,
  Monitor,
  MousePointerClick,
  Move,
  MoveHorizontal,
  MoveVertical,
  Music,
  RotateCcw,
  Trash2,
  TrendingUp,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { SUPPORTED_LANGUAGES, detectDeviceLanguage, getTranslations } from '../i18n';
import { getDefaultSettings } from '../systems/persistence';
import { GameSettings, LanguageCode, MobileControlMode, SaveData, TargetPriority } from '../types/game';

interface SettingsModalProps {
  save: SaveData;
  onClose?: () => void;
  onUpdateSettings: (next: GameSettings) => void;
  onResetSave: () => void;
  embedded?: boolean;
}

type SettingsTab = 'language' | 'controls' | 'graphics' | 'audio_data';

function MobileModeDiagram({ mode }: { mode: MobileControlMode }) {
  if (mode === 'joystick') {
    return (
      <svg viewBox="0 0 64 36" className="w-16 h-9" aria-hidden="true">
        <rect x="2" y="2" width="60" height="32" rx="5" fill="#0B0E14" stroke="#475569" strokeWidth="1.5" />
        <circle cx="16" cy="22" r="7" fill="none" stroke="#38BDF8" strokeWidth="1.6" />
        <circle cx="16" cy="22" r="3" fill="#38BDF8" />
        <circle cx="49" cy="22" r="5.5" fill="#F59E0B" />
      </svg>
    );
  }
  if (mode === 'custom') {
    return (
      <svg viewBox="0 0 64 36" className="w-16 h-9" aria-hidden="true">
        <rect x="2" y="2" width="60" height="32" rx="5" fill="#0B0E14" stroke="#475569" strokeWidth="1.5" />
        <circle cx="20" cy="18" r="6" fill="none" stroke="#38BDF8" strokeWidth="1.5" strokeDasharray="2 1.5" />
        <path d="M20 8 V11 M20 25 V28 M10 18 H13 M27 18 H30" stroke="#38BDF8" strokeWidth="1.4" />
        <circle cx="46" cy="18" r="5" fill="none" stroke="#F59E0B" strokeWidth="1.6" />
        <circle cx="46" cy="18" r="2" fill="#F59E0B" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 36" className="w-16 h-9" aria-hidden="true">
      <rect x="2" y="2" width="60" height="32" rx="5" fill="#0B0E14" stroke="#475569" strokeWidth="1.5" />
      <circle cx="24" cy="18" r="8" fill="none" stroke="#38BDF8" strokeWidth="1.3" opacity="0.7" />
      <circle cx="24" cy="18" r="2.5" fill="#38BDF8" />
      <path d="M24 18 L34 11" stroke="#38BDF8" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="50" cy="22" r="5" fill="#F59E0B" />
    </svg>
  );
}

export function SettingsModal({
  save,
  onClose,
  onUpdateSettings,
  onResetSave,
  embedded = false,
}: SettingsModalProps) {
  const [settings, setSettings] = useState<GameSettings>(save.settings);
  const [activeTab, setActiveTab] = useState<SettingsTab>('language');
  const [confirmReset, setConfirmReset] = useState(false);
  const [draggingTarget, setDraggingTarget] = useState<'joystick' | 'fire' | null>(null);
  const previewPadRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSettings(save.settings);
  }, [save.settings]);

  const t = getTranslations(settings.language);
  const currentLangMeta = SUPPORTED_LANGUAGES.find((l) => l.code === settings.language) ?? SUPPORTED_LANGUAGES[0];

  const patch = (partial: Partial<GameSettings>) => {
    const next = { ...settings, ...partial };
    setSettings(next);
    onUpdateSettings(next);
  };

  const patchLayout = (partial: Partial<GameSettings['mobileLayout']>, autoCustom = false) => {
    const next: GameSettings = {
      ...settings,
      mobileMode: autoCustom && settings.mobileMode === 'joystick' ? 'custom' : settings.mobileMode,
      mobileLayout: { ...settings.mobileLayout, ...partial },
    };
    setSettings(next);
    onUpdateSettings(next);
  };

  const handlePadDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingTarget || !previewPadRef.current) return;
    const rect = previewPadRef.current.getBoundingClientRect();
    const xPct = Math.round(Math.max(8, Math.min(92, ((e.clientX - rect.left) / rect.width) * 100)));
    const yPct = Math.round(Math.max(18, Math.min(86, ((e.clientY - rect.top) / rect.height) * 100)));
    const writesJoy =
      (draggingTarget === 'joystick' && !settings.mobileLayout.swapped) ||
      (draggingTarget === 'fire' && settings.mobileLayout.swapped);
    if (writesJoy) {
      patchLayout({ joystickX: xPct, joystickY: yPct }, true);
    } else {
      patchLayout({ fireX: xPct, fireY: yPct }, true);
    }
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(save, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `xeno-survival-save-${save.playerId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const tabs: Array<{ id: SettingsTab; label: string; icon: typeof Languages }> = [
    { id: 'language', label: t.settings.tabLanguage, icon: Languages },
    { id: 'controls', label: t.settings.tabControls, icon: Gamepad2 },
    { id: 'graphics', label: t.settings.tabGraphics, icon: Monitor },
    { id: 'audio_data', label: t.settings.tabAudioData, icon: Volume2 },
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
      {/* Header */}
      <div className="px-3 sm:px-5 py-2 sm:py-3 border-b border-slate-700/60 flex items-center justify-between shrink-0">
        <div className="w-9 h-9 rounded-lg bg-[#0b0e14] border border-slate-600/60 flex items-center justify-center text-sky-400">
          <Monitor className="w-5 h-5" />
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

      {/* Category Icon Tabs */}
      <div className="px-3 sm:px-5 py-1.5 sm:py-2 bg-[#090c11] border-b border-slate-700/60 flex items-center gap-1.5 sm:gap-2 overflow-x-auto tactical-scroll shrink-0">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              aria-label={tab.label}
              className={`min-h-[40px] min-w-[54px] px-4 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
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

      {/* Tab Content */}
      <div className="flex-1 min-h-0 overflow-y-auto tactical-scroll p-2.5 sm:p-5 space-y-4 text-xs">
        {activeTab === 'language' && (
          <section className="scifi-card border-2 border-slate-700/60 rounded-xl p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 text-sky-400">
                <Languages className="w-5 h-5" />
                <span className="font-mono-num text-xs font-bold text-slate-200" dir="ltr">
                  {currentLangMeta.code.toUpperCase()} {currentLangMeta.dir === 'rtl' ? '←' : '→'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => patch({ language: detectDeviceLanguage() })}
                aria-label={t.settings.autoDetected}
                className="min-w-[44px] min-h-[38px] px-3 py-1.5 rounded-lg bg-[#0b0e14] hover:bg-[#1a2230] border border-slate-600/55 text-amber-300 flex items-center justify-center cursor-pointer"
              >
                <LocateFixed className="w-4 h-4" />
              </button>
            </div>

            <div className="pt-2 border-t border-slate-700/55 max-w-xs">
              <select
                id="language-dropdown"
                aria-label={t.settings.selectLanguageLabel}
                value={settings.language}
                onChange={(e) => patch({ language: e.target.value as LanguageCode })}
                className="w-full bg-[#0b0e14] border-2 border-slate-600/60 focus:border-amber-400 focus:outline-none rounded-xl px-3.5 py-2.5 text-sm font-mono-num font-bold text-slate-100 cursor-pointer"
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code} className="bg-[#0b0e14] text-slate-100">
                    {lang.code.toUpperCase()} {lang.dir === 'rtl' ? '←' : '→'}
                  </option>
                ))}
              </select>
            </div>
          </section>
        )}

        {activeTab === 'controls' && (
          <div className="space-y-4">
            {/* Targeting Priority & Aim Explanation */}
            <section className="scifi-card border-2 border-slate-700/60 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 text-sky-400">
                <div className="flex items-center gap-2">
                  <Crosshair className="w-4 h-4 shrink-0" />
                  <span className="text-xs font-bold text-slate-100">{t.settings.targetingTitle}</span>
                </div>
                <span className="text-[11px] font-semibold text-amber-300">
                  {t.enums.priorities[settings.targetPriority].label}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'nearest', icon: MapPin, color: 'text-emerald-400' },
                    { id: 'strongest', icon: TrendingUp, color: 'text-amber-400' },
                    { id: 'highest_threat', icon: AlertTriangle, color: 'text-rose-400' },
                  ] as Array<{ id: TargetPriority; icon: typeof MapPin; color: string }>
                ).map((opt) => {
                  const Icon = opt.icon;
                  const active = settings.targetPriority === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => patch({ targetPriority: opt.id })}
                      aria-label={t.enums.priorities[opt.id].label}
                      className={`min-h-[48px] p-3 rounded-xl border-2 flex items-center justify-center cursor-pointer ${
                        active
                          ? 'bg-amber-950/35 border-amber-400 text-slate-100'
                          : 'bg-[#0b0e14] border-slate-700/60 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <Icon className={`w-5 h-5 ${opt.color}`} />
                    </button>
                  );
                })}
              </div>
              <div className="bg-[#0b0e14] border border-slate-700/60 rounded-lg px-3 py-2 text-[11px] leading-relaxed text-slate-300 space-y-1">
                <p className="font-semibold text-slate-200">{t.enums.priorities[settings.targetPriority].desc}</p>
                <p className="text-slate-400">{t.settings.aimExplanation}</p>
              </div>
            </section>

            {/* Mobile Controls & 2D Customizer */}
            <section className="scifi-card border-2 border-slate-700/60 rounded-xl p-4 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <Gamepad2 className="w-5 h-5 text-sky-400" />
                <button
                  type="button"
                  onClick={() => patchLayout(getDefaultSettings().mobileLayout)}
                  aria-label={t.settings.restoreLayout}
                  className="px-3 py-1.5 rounded-lg bg-[#0b0e14] hover:bg-[#1a2230] border border-slate-600/55 text-slate-200 flex items-center justify-center cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'joystick', label: t.settings.modeA },
                    { id: 'custom', label: t.settings.modeB },
                    { id: 'touch_to_move', label: t.settings.modeC },
                  ] as Array<{ id: MobileControlMode; label: string }>
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => patch({ mobileMode: m.id })}
                    aria-label={m.label}
                    className={`p-2.5 rounded-xl border-2 flex items-center justify-center cursor-pointer ${
                      settings.mobileMode === m.id
                        ? 'bg-amber-950/35 border-amber-400'
                        : 'bg-[#0b0e14] border-slate-700/60 hover:border-slate-500'
                    }`}
                  >
                    <MobileModeDiagram mode={m.id} />
                  </button>
                ))}
              </div>

              {/* Interactive 2D Drag-and-Drop Landscape Layout Pad */}
              <div className="pt-2 border-t border-slate-700/55">
                <div
                  ref={previewPadRef}
                  dir="ltr"
                  onPointerMove={handlePadDragMove}
                  onPointerUp={() => setDraggingTarget(null)}
                  onPointerCancel={() => setDraggingTarget(null)}
                  onPointerLeave={() => setDraggingTarget(null)}
                  className="relative w-full h-36 bg-[#0b0e14] border-2 border-slate-600/60 rounded-xl overflow-hidden select-none touch-none"
                >
                  <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#94a3b8_1px,transparent_1px)] [background-size:16px_16px]" />
                  <div
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.currentTarget.setPointerCapture(e.pointerId);
                      setDraggingTarget('joystick');
                    }}
                    style={{
                      left: `${settings.mobileLayout.swapped ? settings.mobileLayout.fireX : settings.mobileLayout.joystickX}%`,
                      top: `${settings.mobileLayout.swapped ? settings.mobileLayout.fireY : settings.mobileLayout.joystickY}%`,
                      transform: `translate(-50%, -50%) scale(${Math.max(0.75, Math.min(1.15, settings.mobileLayout.scale))})`,
                      opacity: settings.mobileLayout.opacity,
                    }}
                    className="absolute w-12 h-12 rounded-full border-2 border-sky-400 bg-[#121721]/90 text-sky-300 flex items-center justify-center cursor-grab active:cursor-grabbing"
                  >
                    <Move className="w-5 h-5" />
                  </div>

                  <div
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.currentTarget.setPointerCapture(e.pointerId);
                      setDraggingTarget('fire');
                    }}
                    style={{
                      left: `${settings.mobileLayout.swapped ? settings.mobileLayout.joystickX : settings.mobileLayout.fireX}%`,
                      top: `${settings.mobileLayout.swapped ? settings.mobileLayout.joystickY : settings.mobileLayout.fireY}%`,
                      transform: `translate(-50%, -50%) scale(${Math.max(0.75, Math.min(1.15, settings.mobileLayout.scale))})`,
                      opacity: settings.mobileLayout.opacity,
                    }}
                    className="absolute w-10 h-10 rounded-full border-2 border-slate-950 bg-amber-400 text-slate-950 flex items-center justify-center cursor-grab active:cursor-grabbing"
                  >
                    <Crosshair className="w-5 h-5" />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-700/55">
                <label aria-label={t.settings.scale} className="space-y-1">
                  <div className="flex items-center justify-between text-slate-200">
                    <Maximize2 className="w-3.5 h-3.5 text-sky-400" />
                    <span className="font-mono-num font-bold">{Math.round(settings.mobileLayout.scale * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.7}
                    max={1.4}
                    step={0.05}
                    value={settings.mobileLayout.scale}
                    onChange={(e) => patchLayout({ scale: Number(e.target.value) })}
                    className="w-full accent-amber-400"
                  />
                </label>

                <label aria-label={t.settings.opacity} className="space-y-1">
                  <div className="flex items-center justify-between text-slate-200">
                    <Eye className="w-3.5 h-3.5 text-sky-400" />
                    <span className="font-mono-num font-bold">{Math.round(settings.mobileLayout.opacity * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.35}
                    max={1}
                    step={0.05}
                    value={settings.mobileLayout.opacity}
                    onChange={(e) => patchLayout({ opacity: Number(e.target.value) })}
                    className="w-full accent-amber-400"
                  />
                </label>

                <label aria-label={t.settings.sensitivity} className="space-y-1">
                  <div className="flex items-center justify-between text-slate-200">
                    <Gauge className="w-3.5 h-3.5 text-sky-400" />
                    <span className="font-mono-num font-bold" dir="ltr">{settings.mobileLayout.sensitivity.toFixed(2)}x</span>
                  </div>
                  <input
                    type="range"
                    min={0.6}
                    max={1.8}
                    step={0.05}
                    value={settings.mobileLayout.sensitivity}
                    onChange={(e) => patchLayout({ sensitivity: Number(e.target.value) })}
                    className="w-full accent-amber-400"
                  />
                </label>

                <div className="flex items-end">
                  <button
                    type="button"
                    aria-label={settings.mobileLayout.swapped ? t.settings.swappedBtn : t.settings.swapBtn}
                    onClick={() => patchLayout({ swapped: !settings.mobileLayout.swapped })}
                    className={`w-full min-h-[38px] py-2 px-2 rounded-lg border-2 flex items-center justify-center cursor-pointer ${
                      settings.mobileLayout.swapped
                        ? 'bg-amber-400 text-slate-950 border-slate-950'
                        : 'bg-[#0b0e14] text-slate-200 border-slate-600/55'
                    }`}
                  >
                    <ArrowLeftRight className="w-4 h-4" />
                  </button>
                </div>

                <label aria-label={t.settings.joyX} className="space-y-1">
                  <div className="flex items-center justify-between text-slate-200">
                    <span className="flex items-center gap-1 text-sky-400">
                      <Move className="w-3.5 h-3.5" />
                      <MoveHorizontal className="w-3 h-3" />
                    </span>
                    <span className="font-mono-num font-bold">{settings.mobileLayout.joystickX}%</span>
                  </div>
                  <input
                    type="range"
                    min={8}
                    max={92}
                    step={1}
                    value={settings.mobileLayout.joystickX}
                    onChange={(e) => patchLayout({ joystickX: Number(e.target.value) }, true)}
                    className="w-full accent-amber-400"
                  />
                </label>

                <label aria-label={t.settings.joyY} className="space-y-1">
                  <div className="flex items-center justify-between text-slate-200">
                    <span className="flex items-center gap-1 text-sky-400">
                      <Move className="w-3.5 h-3.5" />
                      <MoveVertical className="w-3 h-3" />
                    </span>
                    <span className="font-mono-num font-bold">{settings.mobileLayout.joystickY}%</span>
                  </div>
                  <input
                    type="range"
                    min={18}
                    max={86}
                    step={1}
                    value={settings.mobileLayout.joystickY}
                    onChange={(e) => patchLayout({ joystickY: Number(e.target.value) }, true)}
                    className="w-full accent-amber-400"
                  />
                </label>

                <label aria-label={t.settings.fireX} className="space-y-1">
                  <div className="flex items-center justify-between text-slate-200">
                    <span className="flex items-center gap-1 text-amber-400">
                      <Crosshair className="w-3.5 h-3.5" />
                      <MoveHorizontal className="w-3 h-3" />
                    </span>
                    <span className="font-mono-num font-bold">{settings.mobileLayout.fireX}%</span>
                  </div>
                  <input
                    type="range"
                    min={8}
                    max={92}
                    step={1}
                    value={settings.mobileLayout.fireX}
                    onChange={(e) => patchLayout({ fireX: Number(e.target.value) }, true)}
                    className="w-full accent-amber-400"
                  />
                </label>

                <label aria-label={t.settings.fireY} className="space-y-1">
                  <div className="flex items-center justify-between text-slate-200">
                    <span className="flex items-center gap-1 text-amber-400">
                      <Crosshair className="w-3.5 h-3.5" />
                      <MoveVertical className="w-3 h-3" />
                    </span>
                    <span className="font-mono-num font-bold">{settings.mobileLayout.fireY}%</span>
                  </div>
                  <input
                    type="range"
                    min={18}
                    max={86}
                    step={1}
                    value={settings.mobileLayout.fireY}
                    onChange={(e) => patchLayout({ fireY: Number(e.target.value) }, true)}
                    className="w-full accent-amber-400"
                  />
                </label>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'graphics' && (
          <section className="scifi-card border-2 border-slate-700/60 rounded-xl p-4 space-y-4">
            <div className="flex items-center gap-2 text-sky-400">
              <Monitor className="w-5 h-5" />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {(
                [
                  { id: 'low', bars: 1, label: t.settings.qualityLow },
                  { id: 'medium', bars: 2, label: t.settings.qualityMedium },
                  { id: 'high', bars: 3, label: t.settings.qualityHigh },
                ] as const
              ).map((q) => {
                const active = settings.graphicsQuality === q.id;
                return (
                  <button
                    key={q.id}
                    type="button"
                    aria-label={q.label}
                    onClick={() => patch({ graphicsQuality: q.id })}
                    className={`min-h-[48px] px-4 py-2 rounded-xl border-2 flex items-end justify-center gap-1 cursor-pointer ${
                      active
                        ? 'bg-amber-400 border-slate-950 text-slate-950'
                        : 'bg-[#0b0e14] border-slate-700/60 text-slate-400 hover:border-slate-500'
                    }`}
                  >
                    {[1, 2, 3].map((b) => (
                      <span
                        key={b}
                        className={`w-2 rounded-sm ${
                          b <= q.bars
                            ? active
                              ? 'bg-slate-950'
                              : 'bg-sky-400'
                            : active
                              ? 'bg-slate-950/25'
                              : 'bg-slate-700'
                        }`}
                        style={{ height: `${8 + b * 5}px` }}
                      />
                    ))}
                  </button>
                );
              })}
            </div>

            <label
              aria-label={t.settings.weatherToggle}
              className="flex items-center justify-between pt-3 border-t border-slate-700/55 cursor-pointer"
            >
              <CloudRain className="w-5 h-5 text-sky-400" />
              <input
                type="checkbox"
                checked={settings.weatherEffectsEnabled}
                onChange={(e) => patch({ weatherEffectsEnabled: e.target.checked })}
                className="accent-amber-400 w-5 h-5 cursor-pointer"
              />
            </label>

            <label aria-label={t.settings.cameraZoom} className="block space-y-1.5 pt-3 border-t border-slate-700/55">
              <div className="flex justify-between items-center text-slate-200">
                <ZoomIn className="w-5 h-5 text-sky-400" />
                <span className="font-mono-num font-bold" dir="ltr">
                  {settings.cameraZoom.toFixed(2)}x
                </span>
              </div>
              <input
                type="range"
                min={0.75}
                max={1.3}
                step={0.05}
                value={settings.cameraZoom}
                onChange={(e) => patch({ cameraZoom: Number(e.target.value) })}
                className="w-full accent-amber-400"
              />
            </label>
          </section>
        )}

        {activeTab === 'audio_data' && (
          <div className="space-y-4">
            <section className="scifi-card border-2 border-slate-700/60 rounded-xl p-4 space-y-4">
              <div className="flex items-center justify-between">
                <Volume2 className="w-5 h-5 text-sky-400" />
                <button
                  type="button"
                  aria-label={settings.muted ? t.settings.muted : t.settings.soundActive}
                  onClick={() => patch({ muted: !settings.muted })}
                  className={`min-w-[52px] min-h-[40px] px-3 py-1.5 rounded-lg flex items-center justify-center cursor-pointer ${
                    settings.muted
                      ? 'bg-rose-600 text-white'
                      : 'bg-[#0b0e14] border border-slate-600/60 text-emerald-400'
                  }`}
                >
                  {settings.muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-slate-700/55">
                {(
                  [
                    { key: 'weaponVolume', label: t.settings.volWeapons, icon: Crosshair },
                    { key: 'environmentVolume', label: t.settings.volEnv, icon: CloudRain },
                    { key: 'uiVolume', label: t.settings.volUi, icon: MousePointerClick },
                    { key: 'musicVolume', label: t.settings.volMusic, icon: Music },
                  ] as const
                ).map((ch) => {
                  const Icon = ch.icon;
                  return (
                    <label key={ch.key} aria-label={ch.label} className="block space-y-1.5">
                      <div className="flex justify-between items-center text-slate-200">
                        <Icon className="w-4 h-4 text-amber-400" />
                        <span className="font-mono-num font-bold">{Math.round(settings[ch.key] * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={settings[ch.key]}
                        onChange={(e) => patch({ [ch.key]: Number(e.target.value) })}
                        className="w-full accent-amber-400"
                      />
                    </label>
                  );
                })}
              </div>
            </section>

            <section className="scifi-card border-2 border-slate-700/60 rounded-xl p-4 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleExport}
                aria-label={t.settings.exportJson}
                className="min-w-[54px] min-h-[44px] px-4 py-2 rounded-lg bg-[#0b0e14] hover:bg-[#1a2230] border border-slate-600/60 text-sky-300 flex items-center justify-center cursor-pointer"
              >
                <Download className="w-5 h-5" />
              </button>

              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  aria-label={t.settings.resetSave}
                  className="min-w-[54px] min-h-[44px] px-4 py-2 rounded-lg bg-rose-950/75 hover:bg-rose-900 border border-rose-500/50 text-rose-200 flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    aria-label={t.common.cancel}
                    className="min-w-[46px] min-h-[44px] px-3 py-2 rounded-lg bg-[#0b0e14] border border-slate-600/60 text-slate-200 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onResetSave();
                      setConfirmReset(false);
                    }}
                    aria-label={t.settings.confirmReset}
                    className="min-w-[54px] min-h-[44px] px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <AlertTriangle className="w-4 h-4" />
                    <Check className="w-4 h-4" />
                  </button>
                </div>
              )}
            </section>
          </div>
        )}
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
