import { RotateCcw, X } from 'lucide-react';
import { useState } from 'react';
import { getDefaultSettings } from '../systems/persistence';
import { GameSettings, MobileControlMode, SaveData, TargetPriority } from '../types/game';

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

  const patch = (partial: Partial<GameSettings>) => {
    const next = { ...settings, ...partial };
    setSettings(next);
    onUpdateSettings(next);
  };

  const patchLayout = (partial: Partial<GameSettings['mobileLayout']>) => {
    const next = {
      ...settings,
      mobileLayout: { ...settings.mobileLayout, ...partial },
    };
    setSettings(next);
    onUpdateSettings(next);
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
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-4xl max-h-[90vh] bg-[#14191F] border border-stone-700 rounded-md flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-stone-800 flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold tracking-wide text-stone-100">SYSTEM & CONTROL SETTINGS</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded bg-stone-800 hover:bg-stone-700 text-stone-200 cursor-pointer"
            aria-label="Close Settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto tactical-scroll p-5 space-y-6 text-xs">
          {/* Targeting & Desktop */}
          <section className="bg-[#0B0E11] border border-stone-800 rounded p-4 space-y-3">
            <h3 className="text-sm font-bold text-stone-100">Combat & Auto-Targeting</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(
                [
                  { id: 'nearest', label: 'Nearest Enemy', desc: 'Locks onto the closest visible target' },
                  { id: 'strongest', label: 'Strongest Enemy', desc: 'Prioritizes Bosses and high-HP threats' },
                  { id: 'highest_threat', label: 'Highest Threat', desc: 'Targets highest incoming DPS danger' },
                ] as Array<{ id: TargetPriority; label: string; desc: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => patch({ targetPriority: opt.id })}
                  className={`text-left p-3 rounded border cursor-pointer ${
                    settings.targetPriority === opt.id
                      ? 'bg-amber-950/50 border-amber-500 text-stone-100'
                      : 'bg-[#14191F] border-stone-800 text-stone-300'
                  }`}
                >
                  <div className="font-bold">{opt.label}</div>
                  <div className="text-[11px] text-stone-400 mt-0.5">{opt.desc}</div>
                </button>
              ))}
            </div>
          </section>

          {/* Mobile Controls & Layout Customizer */}
          <section className="bg-[#0B0E11] border border-stone-800 rounded p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-stone-100">Mobile & Touch Control Modes</h3>
              <button
                type="button"
                onClick={() => patchLayout(getDefaultSettings().mobileLayout)}
                className="px-2.5 py-1 rounded bg-stone-800 hover:bg-stone-700 text-stone-200 flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Restore Default Layout</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(
                [
                  { id: 'joystick', label: 'Mode A: Virtual Joystick', desc: 'Left joystick + right Fire button' },
                  { id: 'custom', label: 'Mode B: Custom Layout', desc: 'Customize position, size, opacity & swap' },
                  { id: 'touch_to_move', label: 'Mode C: Touch-to-Move', desc: 'Invisible drag anywhere + simultaneous Fire' },
                ] as Array<{ id: MobileControlMode; label: string; desc: string }>
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => patch({ mobileMode: m.id })}
                  className={`text-left p-3 rounded border cursor-pointer ${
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

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2 border-t border-stone-800">
              <label className="space-y-1">
                <div className="flex justify-between text-stone-300">
                  <span>Control Scale</span>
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
                  <span>Control Opacity</span>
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
                  <span>Touch Sensitivity</span>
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
              <label className="space-y-1">
                <div className="flex justify-between text-stone-300">
                  <span>Joystick Horizontal (%)</span>
                  <span className="font-mono-num">{settings.mobileLayout.joystickX}%</span>
                </div>
                <input
                  type="range"
                  min={8}
                  max={45}
                  step={1}
                  value={settings.mobileLayout.joystickX}
                  onChange={(e) => patchLayout({ joystickX: Number(e.target.value) })}
                  className="w-full accent-amber-500"
                />
              </label>
              <label className="space-y-1">
                <div className="flex justify-between text-stone-300">
                  <span>Fire Button Horizontal (%)</span>
                  <span className="font-mono-num">{settings.mobileLayout.fireX}%</span>
                </div>
                <input
                  type="range"
                  min={55}
                  max={92}
                  step={1}
                  value={settings.mobileLayout.fireX}
                  onChange={(e) => patchLayout({ fireX: Number(e.target.value) })}
                  className="w-full accent-amber-500"
                />
              </label>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() => patchLayout({ swapped: !settings.mobileLayout.swapped })}
                  className={`w-full py-2 rounded border font-semibold cursor-pointer ${
                    settings.mobileLayout.swapped
                      ? 'bg-amber-600 text-stone-950 border-amber-500'
                      : 'bg-stone-900 text-stone-200 border-stone-700'
                  }`}
                >
                  {settings.mobileLayout.swapped ? 'Positions Swapped (Left Fire)' : 'Swap Joystick & Fire Button'}
                </button>
              </div>
            </div>
          </section>

          {/* Graphics & Audio */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <section className="bg-[#0B0E11] border border-stone-800 rounded p-4 space-y-3">
              <h3 className="text-sm font-bold text-stone-100">Graphics & Camera</h3>
              <div className="flex items-center gap-2">
                {(['low', 'medium', 'high'] as const).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => patch({ graphicsQuality: q })}
                    className={`px-3 py-1.5 rounded capitalize font-semibold cursor-pointer ${
                      settings.graphicsQuality === q ? 'bg-amber-600 text-stone-950' : 'bg-stone-900 text-stone-300'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
              <label className="flex items-center justify-between text-stone-300">
                <span>Weather & Atmospheric Effects</span>
                <input
                  type="checkbox"
                  checked={settings.weatherEffectsEnabled}
                  onChange={(e) => patch({ weatherEffectsEnabled: e.target.checked })}
                  className="accent-amber-500 w-4 h-4"
                />
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between text-stone-300">
                  <span>Camera Zoom</span>
                  <span className="font-mono-num">{settings.cameraZoom.toFixed(2)}x</span>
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
                <h3 className="text-sm font-bold text-stone-100">Audio Channels</h3>
                <button
                  type="button"
                  onClick={() => patch({ muted: !settings.muted })}
                  className={`px-3 py-1 rounded font-semibold cursor-pointer ${
                    settings.muted ? 'bg-red-700 text-white' : 'bg-stone-800 text-stone-200'
                  }`}
                >
                  {settings.muted ? 'Muted' : 'Sound Active'}
                </button>
              </div>
              {(
                [
                  { key: 'weaponVolume', label: 'Weapon Sound Effects' },
                  { key: 'environmentVolume', label: 'Explosions & Environment' },
                  { key: 'uiVolume', label: 'Interface & Loot Chimes' },
                  { key: 'musicVolume', label: 'Ambient Music' },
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
                aria-label="Operator Callsign"
              />
              <button
                type="button"
                onClick={() => onUpdateCallsign(callsign.trim() || 'Vanguard-01')}
                className="px-3 py-1.5 rounded bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold cursor-pointer"
              >
                Save Callsign
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExport}
                className="px-3 py-1.5 rounded bg-stone-800 hover:bg-stone-700 text-stone-200 cursor-pointer"
              >
                Export Backup JSON
              </button>
              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="px-3 py-1.5 rounded bg-red-950/70 hover:bg-red-900 border border-red-800 text-red-200 cursor-pointer"
                >
                  Reset Save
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
                  Confirm Wipe Save
                </button>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
