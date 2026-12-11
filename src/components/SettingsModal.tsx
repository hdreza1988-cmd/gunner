import { Languages, RotateCcw, Sparkles, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { SUPPORTED_LANGUAGES, detectDeviceLanguage, getTranslations } from '../i18n';
import { getDefaultSettings } from '../systems/persistence';
import { GameSettings, LanguageCode, MobileControlMode, SaveData, TargetPriority } from '../types/game';

interface SettingsModalProps {
  save: SaveData;
  onClose: () => void;
  onUpdateSettings: (next: GameSettings) => void;
  onUpdateCallsign: (callsign: string) => void;
  onResetSave: () => void;
}

export function SettingsModal({
  save,
  onClose,
  onUpdateSettings,
  onUpdateCallsign,
  onResetSave,
}: SettingsModalProps) {
  const [settings, setSettings] = useState<GameSettings>(save.settings);
  const [callsign, setCallsign] = useState(save.callsign);
  const [confirmReset, setConfirmReset] = useState(false);
  const [draggingTarget, setDraggingTarget] = useState<'joystick' | 'fire' | null>(null);
  const previewPadRef = useRef<HTMLDivElement | null>(null);

  const t = getTranslations(settings.language);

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
    a.download = `military-survival-save-${save.playerId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div dir={t.meta.dir} className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-2 sm:p-6 safe-area-overlay">
      <div className="w-full max-w-4xl max-h-[92dvh] bg-[#14191F] border border-stone-700 rounded-md flex flex-col overflow-hidden">
        <div className="px-4 sm:px-5 py-3 border-b border-stone-800 flex items-center justify-between shrink-0">
          <h2 className="font-display text-lg sm:text-2xl font-bold tracking-wide text-stone-100">{t.settings.title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded bg-stone-800 hover:bg-stone-700 text-stone-200 cursor-pointer"
            aria-label={t.common.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto tactical-scroll p-4 sm:p-5 space-y-5 text-xs">
          {/* Language & RTL/LTR Selection */}
          <section className="bg-[#0B0E11] border border-stone-800 rounded p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-stone-100 flex items-center gap-2">
                  <Languages className="w-4 h-4 text-amber-400" />
                  <span>{t.settings.languageTitle}</span>
                </h3>
                <p className="text-[11px] text-stone-400 mt-0.5">{t.settings.languageDesc}</p>
              </div>
              <button
                type="button"
                onClick={() => patch({ language: detectDeviceLanguage() })}
                className="px-2.5 py-1.5 rounded bg-stone-800 hover:bg-stone-700 text-stone-200 flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>{t.settings.autoDetected}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
              {SUPPORTED_LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => patch({ language: lang.code as LanguageCode })}
                  className={`px-3 py-2 rounded border text-center font-semibold cursor-pointer ${
                    settings.language === lang.code
                      ? 'bg-amber-600 text-stone-950 border-amber-500'
                      : 'bg-[#14191F] border-stone-800 text-stone-200 hover:border-stone-600'
                  }`}
                >
                  <div>{lang.nativeName}</div>
                  <div className="text-[10px] opacity-75 uppercase font-mono-num">{lang.dir}</div>
                </button>
              ))}
            </div>
          </section>

          {/* Targeting & Desktop */}
          <section className="bg-[#0B0E11] border border-stone-800 rounded p-4 space-y-3">
            <h3 className="text-sm font-bold text-stone-100">{t.settings.targetingTitle}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(['nearest', 'strongest', 'highest_threat'] as TargetPriority[]).map((id) => {
                const opt = t.enums.priorities[id];
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => patch({ targetPriority: id })}
                    className={`text-start p-3 rounded border cursor-pointer ${
                      settings.targetPriority === id
                        ? 'bg-amber-950/50 border-amber-500 text-stone-100'
                        : 'bg-[#14191F] border-stone-800 text-stone-300'
                    }`}
                  >
                    <div className="font-bold">{opt.label}</div>
                    <div className="text-[11px] text-stone-400 mt-0.5">{opt.desc}</div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Mobile Controls & 2D Customizer */}
          <section className="bg-[#0B0E11] border border-stone-800 rounded p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-stone-100">{t.settings.mobileTitle}</h3>
              <button
                type="button"
                onClick={() => patchLayout(getDefaultSettings().mobileLayout)}
                className="px-2.5 py-1 rounded bg-stone-800 hover:bg-stone-700 text-stone-200 flex items-center gap-1 cursor-pointer"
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
                  className={`text-start p-3 rounded border cursor-pointer ${
                    settings.mobileMode === m.id
                      ? 'bg-amber-950/50 border-amber-500 text-stone-100'
                      : 'bg-[#14191F] border-stone-800 text-stone-300'
                  }`}
                >
                  <div className="font-bold">{m.label}</div>
                  <div className="text-[11px] text-stone-400 mt-0.5">{m.desc}</div>
                </button>
              ))}
            </div>

            {/* Interactive 2D Drag-and-Drop Landscape Layout Pad */}
            <div className="space-y-2 pt-2 border-t border-stone-800">
              <div className="text-[11px] text-stone-300">{t.settings.dragPadHint}</div>
              <div
                ref={previewPadRef}
                dir="ltr"
                onPointerMove={handlePadDragMove}
                onPointerUp={() => setDraggingTarget(null)}
                onPointerCancel={() => setDraggingTarget(null)}
                onPointerLeave={() => setDraggingTarget(null)}
                className="relative w-full h-36 bg-[#14191F] border border-stone-700 rounded overflow-hidden select-none touch-none"
              >
                <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#6B7A58_1px,transparent_1px)] [background-size:16px_16px]" />
                {/* Draggable Joystick Marker */}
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
                  className="absolute w-12 h-12 rounded-full border-2 border-stone-300 bg-stone-900/80 text-stone-100 font-bold flex items-center justify-center cursor-grab active:cursor-grabbing"
                >
                  J
                </div>

                {/* Draggable Fire Marker */}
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
                  className="absolute w-10 h-10 rounded-full border-2 border-amber-400 bg-amber-600/85 text-stone-950 font-bold flex items-center justify-center cursor-grab active:cursor-grabbing"
                >
                  F
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-stone-800">
              <label className="space-y-1">
                <div className="flex justify-between text-stone-300">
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
                  className="w-full accent-amber-500"
                />
              </label>
              <label className="space-y-1">
                <div className="flex justify-between text-stone-300">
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
                  className="w-full accent-amber-500"
                />
              </label>
              <label className="space-y-1">
                <div className="flex justify-between text-stone-300">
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
                  className="w-full accent-amber-500"
                />
              </label>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() => patchLayout({ swapped: !settings.mobileLayout.swapped })}
                  className={`w-full py-2 px-2 rounded border font-semibold cursor-pointer ${
                    settings.mobileLayout.swapped
                      ? 'bg-amber-600 text-stone-950 border-amber-500'
                      : 'bg-stone-900 text-stone-200 border-stone-700'
                  }`}
                >
                  {settings.mobileLayout.swapped ? t.settings.swappedBtn : t.settings.swapBtn}
                </button>
              </div>
              <label className="space-y-1">
                <div className="flex justify-between text-stone-300">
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
                  className="w-full accent-amber-500"
                />
              </label>
              <label className="space-y-1">
                <div className="flex justify-between text-stone-300">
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
                  className="w-full accent-amber-500"
                />
              </label>
              <label className="space-y-1">
                <div className="flex justify-between text-stone-300">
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
                  className="w-full accent-amber-500"
                />
              </label>
              <label className="space-y-1">
                <div className="flex justify-between text-stone-300">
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
                  className="w-full accent-amber-500"
                />
              </label>
            </div>
          </section>

          {/* Graphics & Audio */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <section className="bg-[#0B0E11] border border-stone-800 rounded p-4 space-y-3">
              <h3 className="text-sm font-bold text-stone-100">{t.settings.graphicsTitle}</h3>
              <div className="flex items-center gap-2">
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
                    className={`px-3 py-1.5 rounded font-semibold cursor-pointer ${
                      settings.graphicsQuality === q.id ? 'bg-amber-600 text-stone-950' : 'bg-stone-900 text-stone-300'
                    }`}
                  >
                    {q.label}
                  </button>
                ))}
              </div>
              <label className="flex items-center justify-between text-stone-300">
                <span>{t.settings.weatherToggle}</span>
                <input
                  type="checkbox"
                  checked={settings.weatherEffectsEnabled}
                  onChange={(e) => patch({ weatherEffectsEnabled: e.target.checked })}
                  className="accent-amber-500 w-4 h-4"
                />
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between text-stone-300">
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
                  className="w-full accent-amber-500"
                />
              </label>
            </section>

            <section className="bg-[#0B0E11] border border-stone-800 rounded p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-stone-100">{t.settings.audioTitle}</h3>
                <button
                  type="button"
                  onClick={() => patch({ muted: !settings.muted })}
                  className={`px-3 py-1 rounded font-semibold cursor-pointer ${
                    settings.muted ? 'bg-red-700 text-white' : 'bg-stone-800 text-stone-200'
                  }`}
                >
                  {settings.muted ? t.settings.muted : t.settings.soundActive}
                </button>
              </div>
              {(
                [
                  { key: 'weaponVolume', label: t.settings.volWeapons },
                  { key: 'environmentVolume', label: t.settings.volEnv },
                  { key: 'uiVolume', label: t.settings.volUi },
                  { key: 'musicVolume', label: t.settings.volMusic },
                ] as const
              ).map((ch) => (
                <label key={ch.key} className="block space-y-1">
                  <div className="flex justify-between text-stone-300">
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
                    className="w-full accent-amber-500"
                  />
                </label>
              ))}
            </section>
          </div>

          {/* Operator Profile & Local Persistence */}
          <section className="bg-[#0B0E11] border border-stone-800 rounded p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <input
                type="text"
                maxLength={20}
                value={callsign}
                onChange={(e) => setCallsign(e.target.value)}
                className="bg-[#14191F] border border-stone-700 rounded px-3 py-1.5 text-stone-100"
                aria-label={t.settings.saveCallsign}
              />
              <button
                type="button"
                onClick={() => onUpdateCallsign(callsign.trim() || 'Vanguard-01')}
                className="px-3 py-1.5 rounded bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold cursor-pointer"
              >
                {t.settings.saveCallsign}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExport}
                className="px-3 py-1.5 rounded bg-stone-800 hover:bg-stone-700 text-stone-200 cursor-pointer"
              >
                {t.settings.exportJson}
              </button>
              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="px-3 py-1.5 rounded bg-red-950/70 hover:bg-red-900 border border-red-800 text-red-200 cursor-pointer"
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
                  className="px-3 py-1.5 rounded bg-red-600 text-white font-bold cursor-pointer"
                >
                  {t.settings.confirmReset}
                </button>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
