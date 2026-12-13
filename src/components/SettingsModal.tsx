import { Gamepad2, Languages, Monitor, RotateCcw, Sparkles, Volume2, X } from 'lucide-react';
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
          ? 'w-full h-full bg-[#101d36]/94 border-2 border-cyan-500/45 rounded-xl flex flex-col overflow-hidden shadow-xl'
          : 'w-full max-w-4xl max-h-[94dvh] bg-[#101d36] border-2 border-cyan-500/50 rounded-xl flex flex-col overflow-hidden shadow-2xl'
      }
    >
      {/* Header */}
      <div className="px-3 sm:px-5 py-2 sm:py-3 border-b-2 border-cyan-500/25 flex items-center justify-between shrink-0">
        <h2 className="font-display text-base sm:text-xl font-bold tracking-wide text-cyan-300 truncate">{t.settings.title}</h2>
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

      {/* Category Tabs */}
      <div className="px-3 sm:px-5 py-1.5 sm:py-2 bg-[#091326]/70 border-b border-cyan-500/25 flex items-center gap-1.5 sm:gap-2 overflow-x-auto tactical-scroll shrink-0">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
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

      {/* Tab Content */}
      <div className="flex-1 min-h-0 overflow-y-auto tactical-scroll p-2.5 sm:p-5 space-y-4 text-xs">
        {activeTab === 'language' && (
          <section className="bg-[#091326] border-2 border-cyan-500/30 rounded-xl p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                  <Languages className="w-4 h-4 text-cyan-400" />
                  <span>{t.settings.languageTitle}</span>
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">{t.settings.languageDesc}</p>
              </div>
              <button
                type="button"
                onClick={() => patch({ language: detectDeviceLanguage() })}
                className="px-3 py-1.5 rounded-lg bg-[#101d36] hover:bg-[#182c52] border border-cyan-500/35 text-slate-100 flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                <span>{t.settings.autoDetected}</span>
              </button>
            </div>

            <div className="space-y-2 pt-2 border-t border-cyan-500/20 max-w-md">
              <label htmlFor="language-dropdown" className="block text-xs font-bold text-slate-200">
                {t.settings.selectLanguageLabel}
              </label>
              <select
                id="language-dropdown"
                value={settings.language}
                onChange={(e) => patch({ language: e.target.value as LanguageCode })}
                className="w-full bg-[#101d36] border-2 border-cyan-500/45 focus:border-cyan-400 focus:outline-none rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-100 cursor-pointer"
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code} className="bg-[#091326] text-slate-100">
                    {lang.nativeName} — {lang.englishName} ({lang.dir.toUpperCase()})
                  </option>
                ))}
              </select>
              <div className="text-[11px] text-cyan-300/85">
                {currentLangMeta.nativeName} · {currentLangMeta.englishName} · {currentLangMeta.dir.toUpperCase()}
              </div>
            </div>
          </section>
        )}

        {activeTab === 'controls' && (
          <div className="space-y-4">
            {/* Targeting & Desktop */}
            <section className="bg-[#091326] border-2 border-cyan-500/30 rounded-xl p-4 space-y-3">
              <h3 className="text-sm font-bold text-slate-100">{t.settings.targetingTitle}</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(['nearest', 'strongest', 'highest_threat'] as TargetPriority[]).map((id) => {
                  const opt = t.enums.priorities[id];
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => patch({ targetPriority: id })}
                      className={`text-start p-3 rounded-xl border-2 cursor-pointer ${
                        settings.targetPriority === id
                          ? 'bg-cyan-950/60 border-cyan-400 text-slate-100'
                          : 'bg-[#101d36] border-cyan-500/25 text-slate-300'
                      }`}
                    >
                      <div className="font-bold">{opt.label}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{opt.desc}</div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Mobile Controls & 2D Customizer */}
            <section className="bg-[#091326] border-2 border-cyan-500/30 rounded-xl p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-100">{t.settings.mobileTitle}</h3>
                <button
                  type="button"
                  onClick={() => patchLayout(getDefaultSettings().mobileLayout)}
                  className="px-2.5 py-1 rounded-lg bg-[#101d36] hover:bg-[#182c52] border border-cyan-500/35 text-slate-200 flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{t.settings.restoreLayout}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(
                  [
                    { id: 'joystick', label: t.settings.modeA, desc: t.settings.modeADesc },
                    { id: 'custom', label: t.settings.modeB, desc: t.settings.modeBDesc },
                    { id: 'touch_to_move', label: t.settings.modeC, desc: t.settings.modeCDesc },
                  ] as Array<{ id: MobileControlMode; label: string; desc: string }>
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => patch({ mobileMode: m.id })}
                    className={`text-start p-3 rounded-xl border-2 cursor-pointer ${
                      settings.mobileMode === m.id
                        ? 'bg-cyan-950/60 border-cyan-400 text-slate-100'
                        : 'bg-[#101d36] border-cyan-500/25 text-slate-300'
                    }`}
                  >
                    <div className="font-bold">{m.label}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{m.desc}</div>
                  </button>
                ))}
              </div>

              {/* Interactive 2D Drag-and-Drop Landscape Layout Pad */}
              <div className="space-y-2 pt-2 border-t border-cyan-500/20">
                <div className="text-[11px] text-slate-300">{t.settings.dragPadHint}</div>
                <div
                  ref={previewPadRef}
                  dir="ltr"
                  onPointerMove={handlePadDragMove}
                  onPointerUp={() => setDraggingTarget(null)}
                  onPointerCancel={() => setDraggingTarget(null)}
                  onPointerLeave={() => setDraggingTarget(null)}
                  className="relative w-full h-36 bg-[#101d36] border-2 border-cyan-500/35 rounded-xl overflow-hidden select-none touch-none"
                >
                  <div className="absolute inset-0 opacity-25 bg-[radial-gradient(#22d3ee_1px,transparent_1px)] [background-size:16px_16px]" />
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
                    className="absolute w-12 h-12 rounded-full border-2 border-cyan-400 bg-[#091326]/85 text-cyan-200 font-bold flex items-center justify-center cursor-grab active:cursor-grabbing"
                  >
                    J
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
                    className="absolute w-10 h-10 rounded-full border-2 border-slate-950 bg-cyan-400/90 text-slate-950 font-bold flex items-center justify-center cursor-grab active:cursor-grabbing"
                  >
                    F
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-cyan-500/20">
                <label className="space-y-1">
                  <div className="flex justify-between text-slate-200">
                    <span>{t.settings.scale}</span>
                    <span className="font-mono-num">{Math.round(settings.mobileLayout.scale * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.7}
                    max={1.4}
                    step={0.05}
                    value={settings.mobileLayout.scale}
                    onChange={(e) => patchLayout({ scale: Number(e.target.value) })}
                    className="w-full accent-cyan-400"
                  />
                </label>
                <label className="space-y-1">
                  <div className="flex justify-between text-slate-200">
                    <span>{t.settings.opacity}</span>
                    <span className="font-mono-num">{Math.round(settings.mobileLayout.opacity * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.35}
                    max={1}
                    step={0.05}
                    value={settings.mobileLayout.opacity}
                    onChange={(e) => patchLayout({ opacity: Number(e.target.value) })}
                    className="w-full accent-cyan-400"
                  />
                </label>
                <label className="space-y-1">
                  <div className="flex justify-between text-slate-200">
                    <span>{t.settings.sensitivity}</span>
                    <span className="font-mono-num">{settings.mobileLayout.sensitivity.toFixed(2)}x</span>
                  </div>
                  <input
                    type="range"
                    min={0.6}
                    max={1.8}
                    step={0.05}
                    value={settings.mobileLayout.sensitivity}
                    onChange={(e) => patchLayout({ sensitivity: Number(e.target.value) })}
                    className="w-full accent-cyan-400"
                  />
                </label>
                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() => patchLayout({ swapped: !settings.mobileLayout.swapped })}
                    className={`w-full py-2 px-2 rounded-lg border-2 font-bold cursor-pointer ${
                      settings.mobileLayout.swapped
                        ? 'bg-cyan-400 text-slate-950 border-slate-950'
                        : 'bg-[#101d36] text-slate-200 border-cyan-500/35'
                    }`}
                  >
                    {settings.mobileLayout.swapped ? t.settings.swappedBtn : t.settings.swapBtn}
                  </button>
                </div>
                <label className="space-y-1">
                  <div className="flex justify-between text-slate-200">
                    <span>{t.settings.joyX}</span>
                    <span className="font-mono-num">{settings.mobileLayout.joystickX}%</span>
                  </div>
                  <input
                    type="range"
                    min={8}
                    max={92}
                    step={1}
                    value={settings.mobileLayout.joystickX}
                    onChange={(e) => patchLayout({ joystickX: Number(e.target.value) }, true)}
                    className="w-full accent-cyan-400"
                  />
                </label>
                <label className="space-y-1">
                  <div className="flex justify-between text-slate-200">
                    <span>{t.settings.joyY}</span>
                    <span className="font-mono-num">{settings.mobileLayout.joystickY}%</span>
                  </div>
                  <input
                    type="range"
                    min={18}
                    max={86}
                    step={1}
                    value={settings.mobileLayout.joystickY}
                    onChange={(e) => patchLayout({ joystickY: Number(e.target.value) }, true)}
                    className="w-full accent-cyan-400"
                  />
                </label>
                <label className="space-y-1">
                  <div className="flex justify-between text-slate-200">
                    <span>{t.settings.fireX}</span>
                    <span className="font-mono-num">{settings.mobileLayout.fireX}%</span>
                  </div>
                  <input
                    type="range"
                    min={8}
                    max={92}
                    step={1}
                    value={settings.mobileLayout.fireX}
                    onChange={(e) => patchLayout({ fireX: Number(e.target.value) }, true)}
                    className="w-full accent-cyan-400"
                  />
                </label>
                <label className="space-y-1">
                  <div className="flex justify-between text-slate-200">
                    <span>{t.settings.fireY}</span>
                    <span className="font-mono-num">{settings.mobileLayout.fireY}%</span>
                  </div>
                  <input
                    type="range"
                    min={18}
                    max={86}
                    step={1}
                    value={settings.mobileLayout.fireY}
                    onChange={(e) => patchLayout({ fireY: Number(e.target.value) }, true)}
                    className="w-full accent-cyan-400"
                  />
                </label>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'graphics' && (
          <section className="bg-[#091326] border-2 border-cyan-500/30 rounded-xl p-4 space-y-4">
            <h3 className="text-sm font-bold text-slate-100">{t.settings.graphicsTitle}</h3>
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'low', label: t.settings.qualityLow },
                  { id: 'medium', label: t.settings.qualityMedium },
                  { id: 'high', label: t.settings.qualityHigh },
                ] as const
              ).map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => patch({ graphicsQuality: q.id })}
                  className={`px-4 py-2 rounded-lg font-bold cursor-pointer ${
                    settings.graphicsQuality === q.id
                      ? 'bg-cyan-400 text-slate-950'
                      : 'bg-[#101d36] text-slate-200 border border-cyan-500/25'
                  }`}
                >
                  {q.label}
                </button>
              ))}
            </div>
            <label className="flex items-center justify-between text-slate-200 pt-2 border-t border-cyan-500/20">
              <span>{t.settings.weatherToggle}</span>
              <input
                type="checkbox"
                checked={settings.weatherEffectsEnabled}
                onChange={(e) => patch({ weatherEffectsEnabled: e.target.checked })}
                className="accent-cyan-400 w-4 h-4"
              />
            </label>
            <label className="block space-y-1 pt-2 border-t border-cyan-500/20">
              <div className="flex justify-between text-slate-200">
                <span>{t.settings.cameraZoom}</span>
                <span className="font-mono-num" dir="ltr">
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
                className="w-full accent-cyan-400"
              />
            </label>
          </section>
        )}

        {activeTab === 'audio_data' && (
          <div className="space-y-4">
            <section className="bg-[#091326] border-2 border-cyan-500/30 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-100">{t.settings.audioTitle}</h3>
                <button
                  type="button"
                  onClick={() => patch({ muted: !settings.muted })}
                  className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                    settings.muted ? 'bg-rose-600 text-white' : 'bg-[#101d36] border border-cyan-500/35 text-slate-100'
                  }`}
                >
                  {settings.muted ? t.settings.muted : t.settings.soundActive}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {(
                  [
                    { key: 'weaponVolume', label: t.settings.volWeapons },
                    { key: 'environmentVolume', label: t.settings.volEnv },
                    { key: 'uiVolume', label: t.settings.volUi },
                    { key: 'musicVolume', label: t.settings.volMusic },
                  ] as const
                ).map((ch) => (
                  <label key={ch.key} className="block space-y-1">
                    <div className="flex justify-between text-slate-200">
                      <span>{ch.label}</span>
                      <span className="font-mono-num">{Math.round(settings[ch.key] * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={settings[ch.key]}
                      onChange={(e) => patch({ [ch.key]: Number(e.target.value) })}
                      className="w-full accent-cyan-400"
                    />
                  </label>
                ))}
              </div>
            </section>

            <section className="bg-[#091326] border-2 border-cyan-500/30 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-slate-100">{t.settings.dataTitle}</h3>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExport}
                  className="px-3.5 py-2 rounded-lg bg-[#101d36] hover:bg-[#182c52] border border-cyan-500/35 text-slate-100 cursor-pointer"
                >
                  {t.settings.exportJson}
                </button>
                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="px-3.5 py-2 rounded-lg bg-rose-950/75 hover:bg-rose-900 border border-rose-500/50 text-rose-100 cursor-pointer"
                  >
                    {t.settings.resetSave}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onResetSave();
                      setConfirmReset(false);
                    }}
                    className="px-3.5 py-2 rounded-lg bg-rose-600 text-white font-bold cursor-pointer"
                  >
                    {t.settings.confirmReset}
                  </button>
                )}
              </div>
            </section>
          </div>
        )}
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
