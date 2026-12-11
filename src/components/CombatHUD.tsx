import { Crosshair, KeyRound, Pause, Shield, Volume2, VolumeX, Zap } from 'lucide-react';
import { WEAPONS_CATALOG } from '../data/weapons';
import { HudSnapshot, SaveData, TargetPriority } from '../types/game';

interface CombatHUDProps {
  hud: HudSnapshot;
  save: SaveData;
  toast: { message: string; tone: 'info' | 'loot' | 'warning' } | null;
  onPause: () => void;
  onToggleMute: () => void;
  onCyclePriority: (next: TargetPriority) => void;
  onUseAbility: (slot: 0 | 1) => void;
  onInteract: () => void;
}

const PRIORITY_LABELS: Record<TargetPriority, string> = {
  nearest: 'Nearest',
  strongest: 'Strongest',
  highest_threat: 'Highest Threat',
};

export function CombatHUD({
  hud,
  save,
  toast,
  onPause,
  onToggleMute,
  onCyclePriority,
  onUseAbility,
  onInteract,
}: CombatHUDProps) {
  const hpPct = Math.max(0, Math.min(100, (hud.health / Math.max(1, hud.maxHealth)) * 100));
  const weapon = WEAPONS_CATALOG[save.equippedWeaponId] ?? WEAPONS_CATALOG.m9_service;
  const mins = Math.floor(hud.timeRemainingSec / 60);
  const secs = hud.timeRemainingSec % 60;
  const totalKeys = Object.values(hud.keys).reduce((a, b) => a + b, 0);

  const cyclePriority = () => {
    const order: TargetPriority[] = ['nearest', 'strongest', 'highest_threat'];
    const idx = order.indexOf(save.settings.targetPriority);
    onCyclePriority(order[(idx + 1) % order.length]);
  };

  // Minimap coordinate mapping (centered on player, radius 950px -> 48px SVG radius)
  const mapRadiusPx = 950;
  const svgHalf = 48;
  const toMini = (wx: number, wy: number) => {
    const dx = ((wx - hud.minimap.playerX) / mapRadiusPx) * svgHalf;
    const dy = ((wy - hud.minimap.playerY) / mapRadiusPx) * svgHalf;
    const mag = Math.hypot(dx, dy);
    if (mag > svgHalf - 4) {
      const s = (svgHalf - 4) / mag;
      return { x: svgHalf + dx * s, y: svgHalf + dy * s, clamped: true };
    }
    return { x: svgHalf + dx, y: svgHalf + dy, clamped: false };
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
      {/* TOP BAR */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: Vitals + Weapon & Ammo */}
        <div className="bg-[#0B0E11]/88 border border-stone-800 rounded-md p-2.5 sm:p-3 w-56 sm:w-64 space-y-2">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs font-mono-num">
              <span className="text-stone-300 font-semibold">HP</span>
              <span className="text-stone-100">
                {hud.health} / {hud.maxHealth}
              </span>
            </div>
            <div className="w-full h-2.5 bg-stone-900 rounded-sm overflow-hidden border border-stone-800">
              <div
                className="h-full bg-red-600 transition-transform duration-150 origin-left"
                style={{ transform: `scaleX(${hpPct / 100})` }}
              />
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-stone-300 font-mono-num">
            <span className="flex items-center gap-1">
              <Shield className="w-3.5 h-3.5 text-sky-400" />
              ARMOR {hud.armor}
            </span>
            <span className="flex items-center gap-1 text-amber-400">
              <KeyRound className="w-3.5 h-3.5" />
              KEYS {totalKeys}
            </span>
          </div>

          <div className="pt-1.5 border-t border-stone-800 flex items-center justify-between">
            <div className="truncate pr-2">
              <div className="text-xs font-semibold text-stone-100 truncate">{weapon.name}</div>
              <div className="text-[11px] text-stone-400">
                {hud.isReloading ? `Reloading ${Math.round(hud.reloadProgress * 100)}%` : 'Ready'}
              </div>
            </div>
            <div className="text-right font-mono-num shrink-0">
              <span className="text-base font-bold text-amber-400">{hud.ammo}</span>
              <span className="text-xs text-stone-400"> / {hud.magazineCapacity} · ∞</span>
            </div>
          </div>
        </div>

        {/* Top-Center: Stage, Timer, Mission Compass & Boss Bar */}
        <div className="flex flex-col items-center gap-2 max-w-md flex-1">
          <div className="bg-[#0B0E11]/88 border border-stone-800 rounded-md px-4 py-2 flex items-center gap-4 text-xs sm:text-sm">
            <div className="text-center">
              <div className="text-[11px] text-amber-400 font-medium">
                STAGE {hud.stageNumber} <span aria-hidden="true">·</span> WAVE {hud.waveIndex}/{hud.totalWaves}
              </div>
              <div className="font-mono-num text-base sm:text-lg font-bold text-stone-100 leading-tight">
                {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
              </div>
            </div>

            <div className="h-7 w-px bg-stone-800" />

            <div className="text-center">
              <div className="text-[11px] text-stone-400">HOSTILES</div>
              <div className="font-mono-num text-base font-bold text-red-400 leading-tight">
                {hud.remainingMissionEnemies}
              </div>
            </div>

            <div className="h-7 w-px bg-stone-800" />

            {/* Mission Compass */}
            <div className="flex items-center gap-2" title="Mission Objective Compass">
              <div className="w-7 h-7 rounded-full border border-amber-500/60 bg-stone-900 flex items-center justify-center">
                <svg
                  viewBox="0 0 24 24"
                  className="w-4 h-4 text-amber-400"
                  style={{ transform: `rotate(${(hud.compassAngleRad * 180) / Math.PI + 90}deg)` }}
                >
                  <path fill="currentColor" d="M12 2L17 19L12 15.5L7 19Z" />
                </svg>
              </div>
              <div className="hidden sm:block text-left">
                <div className="text-[10px] text-amber-400 font-semibold">{hud.compassLabel}</div>
                <div className="text-[11px] font-mono-num text-stone-300">{hud.compassDistancePx}m</div>
              </div>
            </div>
          </div>

          {/* Boss Health Bar */}
          {hud.bossActive && (
            <div className="w-full max-w-sm bg-[#0B0E11]/92 border border-red-800/80 rounded-md px-3 py-2">
              <div className="flex items-center justify-between text-xs font-semibold mb-1">
                <span className="text-amber-400">{hud.bossName}</span>
                <span className="font-mono-num text-stone-200">
                  {hud.bossHealth} / {hud.bossMaxHealth}
                </span>
              </div>
              <div className="w-full h-2.5 bg-stone-900 rounded-sm overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-red-600 to-amber-500 transition-transform duration-150 origin-left"
                  style={{ transform: `scaleX(${Math.max(0, hud.bossHealth / Math.max(1, hud.bossMaxHealth))})` }}
                />
              </div>
            </div>
          )}

          {/* Field Toast Notification */}
          {toast && (
            <div
              className={`px-3.5 py-1.5 rounded text-xs font-medium border ${
                toast.tone === 'warning'
                  ? 'bg-red-950/90 border-red-600/70 text-red-100'
                  : toast.tone === 'loot'
                    ? 'bg-amber-950/90 border-amber-500/70 text-amber-100'
                    : 'bg-[#0B0E11]/90 border-stone-700 text-stone-200'
              }`}
            >
              {toast.message}
            </div>
          )}
        </div>

        {/* Top-Right: Currencies, Mini-Map, Controls */}
        <div className="flex items-start gap-2.5">
          <div className="hidden md:flex flex-col items-end bg-[#0B0E11]/88 border border-stone-800 rounded-md px-3 py-2 text-xs font-mono-num space-y-1">
            <div>
              <span className="text-stone-400 font-sans mr-1.5">COINS</span>
              <span className="text-amber-400 font-semibold">+{(hud.coinsSession).toLocaleString()}</span>
            </div>
            <div>
              <span className="text-stone-400 font-sans mr-1.5">SCORE</span>
              <span className="text-emerald-400 font-semibold">{(save.competitiveScore + hud.scoreSession).toLocaleString()}</span>
            </div>
            <div className="text-[11px] text-stone-400 font-sans">
              {hud.biome.toUpperCase()} · {hud.weather.toUpperCase()}
            </div>
          </div>

          {/* Mini-Map */}
          <div className="bg-[#0B0E11]/90 border border-stone-700/80 rounded-md p-1.5 flex flex-col items-center">
            <svg width={96} height={96} viewBox="0 0 96 96" className="rounded bg-[#11161C]">
              <circle cx={48} cy={48} r={46} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={1} />
              <circle cx={48} cy={48} r={24} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth={1} />

              {/* Discovered Ruins */}
              {hud.minimap.ruins
                .filter((r) => r.discovered)
                .map((r, i) => {
                  const pt = toMini(r.x, r.y);
                  return (
                    <rect
                      key={`mr_${i}`}
                      x={pt.x - 3}
                      y={pt.y - 3}
                      width={6}
                      height={6}
                      fill={r.opened ? '#10B981' : '#F59E0B'}
                    />
                  );
                })}

              {/* World Events */}
              {hud.minimap.events.map((ev, i) => {
                const pt = toMini(ev.x, ev.y);
                return <circle key={`me_${i}`} cx={pt.x} cy={pt.y} r={3} fill="#38BDF8" />;
              })}

              {/* Enemies */}
              {hud.minimap.enemies.map((e, i) => {
                const pt = toMini(e.x, e.y);
                return (
                  <circle
                    key={`mn_${i}`}
                    cx={pt.x}
                    cy={pt.y}
                    r={e.isBoss ? 4.5 : e.isElite || e.isKeyCarrier ? 3 : 2}
                    fill={e.isBoss ? '#F59E0B' : e.isKeyCarrier ? '#FDE047' : '#EF4444'}
                  />
                );
              })}

              {/* Objective */}
              {hud.minimap.objectiveX !== null && hud.minimap.objectiveY !== null && (
                (() => {
                  const pt = toMini(hud.minimap.objectiveX, hud.minimap.objectiveY);
                  return <circle cx={pt.x} cy={pt.y} r={3.5} fill="none" stroke="#FBBF24" strokeWidth={1.5} />;
                })()
              )}

              {/* Player Arrow */}
              <g transform={`translate(48 48) rotate(${(hud.minimap.playerRotation * 180) / Math.PI + 90})`}>
                <path d="M0 -5 L4 4 L0 2 L-4 4 Z" fill="#F8FAFC" />
              </g>
            </svg>
          </div>

          {/* Interactive Top-Right Buttons */}
          <div className="pointer-events-auto flex flex-col gap-1.5">
            <button
              type="button"
              onClick={onPause}
              className="w-10 h-10 rounded bg-[#0B0E11]/90 hover:bg-stone-800 border border-stone-700 text-stone-200 flex items-center justify-center cursor-pointer"
              aria-label="Pause Game"
            >
              <Pause className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              className="w-10 h-10 rounded bg-[#0B0E11]/90 hover:bg-stone-800 border border-stone-700 text-stone-200 flex items-center justify-center cursor-pointer"
              aria-label={save.settings.muted ? 'Unmute Audio' : 'Mute Audio'}
            >
              {save.settings.muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* BOTTOM BAR: Nearby Interact, Ability Slots, Target Priority */}
      <div className="flex items-end justify-between gap-4">
        <div className="pointer-events-auto">
          <button
            type="button"
            onClick={cyclePriority}
            className="px-3 py-2 rounded bg-[#0B0E11]/90 hover:bg-stone-800 border border-stone-700 text-xs text-stone-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Crosshair className="w-3.5 h-3.5 text-amber-400" />
            <span>Target: {PRIORITY_LABELS[save.settings.targetPriority]}</span>
          </button>
        </div>

        <div className="flex flex-col items-center gap-2 pointer-events-auto">
          {hud.nearbyInteractPrompt && (
            <button
              type="button"
              onClick={onInteract}
              className="px-4 py-2 rounded bg-amber-600 hover:bg-amber-500 text-stone-950 font-semibold text-xs sm:text-sm shadow-lg cursor-pointer whitespace-nowrap"
            >
              [F] {hud.nearbyInteractPrompt}
            </button>
          )}

          <div className="flex items-center gap-2.5">
            {hud.abilityStates.map((ab, idx) => {
              const ready = ab.cooldownRemaining <= 0;
              return (
                <button
                  key={ab.id}
                  type="button"
                  onClick={() => onUseAbility(idx as 0 | 1)}
                  disabled={!ready}
                  className={`relative min-w-[104px] px-3 py-2 rounded border text-left transition-colors cursor-pointer ${
                    ready
                      ? 'bg-[#14191F]/95 border-amber-500/70 hover:bg-stone-800 text-stone-100'
                      : 'bg-[#0B0E11]/85 border-stone-800 text-stone-500 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-mono-num">
                    <span className="text-amber-400 font-bold">{idx === 0 ? 'Q' : 'E'}</span>
                    <span>{ready ? 'READY' : `${ab.cooldownRemaining}s`}</span>
                  </div>
                  <div className="text-xs font-medium truncate mt-0.5 flex items-center gap-1">
                    <Zap className="w-3 h-3 text-amber-400 shrink-0" />
                    <span className="truncate">{ab.name}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="w-24 hidden sm:block" />
      </div>
    </div>
  );
}
