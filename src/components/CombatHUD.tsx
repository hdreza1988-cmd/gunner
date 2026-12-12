import { Crosshair, KeyRound, Pause, Shield, Volume2, VolumeX, Zap } from 'lucide-react';
import { WEAPONS_CATALOG } from '../data/weapons';
import { getTranslations } from '../i18n';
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
  const t = getTranslations(save.settings.language);
  const isRtl = t.meta.dir === 'rtl';

  const hpPct = Math.max(0, Math.min(100, (hud.health / Math.max(1, hud.maxHealth)) * 100));
  const weapon = WEAPONS_CATALOG[save.equippedWeaponId] ?? WEAPONS_CATALOG.m9_service;
  const weaponName = t.catalog.weapons[weapon.id]?.name ?? weapon.name;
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

  const priorityLabel = t.enums.priorities[save.settings.targetPriority].label;
  const biomeLabel = t.enums.biomes[hud.biome] ?? hud.biome;
  const weatherLabel = t.enums.weather[hud.weather] ?? hud.weather;

  return (
    <div dir={t.meta.dir} className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between safe-area-overlay">
      {/* TOP BAR */}
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        {/* Top-Start: Vitals + Weapon & Ammo */}
        <div className="bg-[#091326]/90 border-2 border-cyan-500/45 rounded-xl p-2 sm:p-3 w-44 sm:w-64 space-y-1.5 sm:space-y-2 shadow-lg shadow-slate-950/60">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] sm:text-xs font-mono-num">
              <span className="text-slate-200 font-semibold font-sans">{t.hud.hp}</span>
              <span className="text-emerald-300 font-bold">
                {hud.health} / {hud.maxHealth}
              </span>
            </div>
            <div className="w-full h-2.5 sm:h-3 bg-[#101d36] rounded-full overflow-hidden border border-slate-950">
              <div
                className={`h-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-transform duration-150 ${
                  isRtl ? 'origin-right' : 'origin-left'
                }`}
                style={{ transform: `scaleX(${hpPct / 100})` }}
              />
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] sm:text-xs text-slate-200 font-mono-num">
            <span className="flex items-center gap-1">
              <Shield className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-cyan-400" />
              <span className="font-sans">{t.hud.armor}</span> {hud.armor}
            </span>
            <span className="flex items-center gap-1 text-amber-400">
              <KeyRound className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              <span className="font-sans">{t.hud.keys}</span> {totalKeys}
            </span>
          </div>

          <div className="pt-1 border-t border-cyan-500/25 flex items-center justify-between gap-1">
            <div className="truncate pe-1">
              <div className="text-[11px] sm:text-xs font-bold text-slate-100 truncate">{weaponName}</div>
              <div className="text-[10px] sm:text-[11px] text-cyan-300/80">
                {hud.isReloading ? `${t.hud.reloading} ${Math.round(hud.reloadProgress * 100)}%` : t.common.ready}
              </div>
            </div>
            <div className="text-end font-mono-num shrink-0" dir="ltr">
              <span className="text-sm sm:text-base font-bold text-cyan-300">{hud.ammo}</span>
              <span className="text-[11px] sm:text-xs text-slate-400"> / {hud.magazineCapacity} · ∞</span>
            </div>
          </div>
        </div>

        {/* Top-Center: Stage, Timer, Mission Compass, Interior Badge & Boss Bar */}
        <div className="flex flex-col items-center gap-1.5 sm:gap-2 max-w-md flex-1 min-w-0">
          <div className="bg-[#091326]/90 border-2 border-cyan-500/45 rounded-xl px-2.5 sm:px-4 py-1.5 sm:py-2 flex items-center gap-2.5 sm:gap-4 text-xs sm:text-sm shadow-lg shadow-slate-950/60">
            <div className="text-center">
              <div className="text-[10px] sm:text-[11px] text-cyan-400 font-semibold whitespace-nowrap">
                {t.hud.stage} {hud.stageNumber} <span aria-hidden="true">·</span> {t.hud.wave} {hud.waveIndex}/{hud.totalWaves}
              </div>
              <div className="font-mono-num text-sm sm:text-lg font-bold text-slate-100 leading-tight" dir="ltr">
                {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
              </div>
            </div>

            <div className="h-6 sm:h-7 w-px bg-cyan-500/25" />

            <div className="text-center">
              <div className="text-[10px] sm:text-[11px] text-slate-300">{t.hud.hostiles}</div>
              <div className="font-mono-num text-sm sm:text-base font-bold text-rose-400 leading-tight">
                {hud.remainingMissionEnemies}
              </div>
            </div>

            <div className="h-6 sm:h-7 w-px bg-cyan-500/25 hidden sm:block" />

            {/* Mission Compass */}
            <div className="hidden sm:flex items-center gap-2" title={t.hud.objective}>
              <div className="w-7 h-7 rounded-full border-2 border-cyan-400/70 bg-[#101d36] flex items-center justify-center">
                <svg
                  viewBox="0 0 24 24"
                  className="w-4 h-4 text-cyan-400"
                  style={{ transform: `rotate(${(hud.compassAngleRad * 180) / Math.PI + 90}deg)` }}
                >
                  <path fill="currentColor" d="M12 2L17 19L12 15.5L7 19Z" />
                </svg>
              </div>
              <div className="text-start">
                <div className="text-[10px] text-cyan-300 font-bold">{hud.compassLabel}</div>
                <div className="text-[11px] font-mono-num text-slate-200">
                  <span dir="ltr">{hud.compassDistancePx}</span> {t.common.meterUnit}
                </div>
              </div>
            </div>
          </div>

          {/* Inside Enterable Building Badge */}
          {hud.insideBuilding && (
            <div className="px-3.5 py-1 rounded-xl bg-violet-950/92 border-2 border-cyan-400/80 text-cyan-100 text-[11px] sm:text-xs font-bold text-center max-w-full truncate shadow-md">
              {t.hud.insideBuildingTag}: {hud.insideBuilding.name}{' '}
              <span className="font-mono-num text-emerald-300 ms-1" dir="ltr">
                ({hud.insideBuilding.totalChests - hud.insideBuilding.chestsRemaining}/{hud.insideBuilding.totalChests})
              </span>
            </div>
          )}

          {/* Boss Health Bar */}
          {hud.bossActive && (
            <div className="w-full max-w-sm bg-[#091326]/95 border-2 border-rose-500/75 rounded-xl px-3 py-1.5 sm:py-2 shadow-lg">
              <div className="flex items-center justify-between text-xs font-bold mb-1">
                <span className="text-rose-300 truncate">{hud.bossName}</span>
                <span className="font-mono-num text-slate-100 shrink-0" dir="ltr">
                  {hud.bossHealth} / {hud.bossMaxHealth}
                </span>
              </div>
              <div className="w-full h-2.5 sm:h-3 bg-[#101d36] rounded-full overflow-hidden border border-slate-950">
                <div
                  className={`h-full bg-gradient-to-r from-rose-500 via-violet-500 to-amber-400 transition-transform duration-150 ${
                    isRtl ? 'origin-right' : 'origin-left'
                  }`}
                  style={{ transform: `scaleX(${Math.max(0, hud.bossHealth / Math.max(1, hud.bossMaxHealth))})` }}
                />
              </div>
            </div>
          )}

          {/* Active World Event Banner */}
          {hud.activeEventText && (
            <div className="px-3 py-1 rounded-xl bg-cyan-950/92 border-2 border-cyan-400/70 text-cyan-100 text-[11px] sm:text-xs font-bold text-center max-w-full truncate">
              {hud.activeEventText}
            </div>
          )}

          {/* Field Toast Notification */}
          {toast && (
            <div
              className={`px-3 py-1 rounded-xl text-[11px] sm:text-xs font-semibold border-2 text-center max-w-full truncate ${
                toast.tone === 'warning'
                  ? 'bg-rose-950/92 border-rose-500/80 text-rose-100'
                  : toast.tone === 'loot'
                    ? 'bg-emerald-950/92 border-emerald-400/80 text-emerald-100'
                    : 'bg-[#101d36]/95 border-cyan-500/60 text-slate-100'
              }`}
            >
              {toast.message}
            </div>
          )}
        </div>

        {/* Top-End: Currencies, Mini-Map, Controls */}
        <div className="flex items-start gap-1.5 sm:gap-2.5 shrink-0">
          <div className="hidden md:flex flex-col items-end bg-[#091326]/90 border-2 border-cyan-500/45 rounded-xl px-3 py-2 text-xs font-mono-num space-y-1 shadow-lg shadow-slate-950/60">
            <div>
              <span className="text-slate-400 font-sans me-1.5">{t.common.coins}</span>
              <span className="text-amber-400 font-bold">+{hud.coinsSession.toLocaleString()}</span>
            </div>
            <div>
              <span className="text-slate-400 font-sans me-1.5">{t.common.score}</span>
              <span className="text-emerald-400 font-bold">{(save.competitiveScore + hud.scoreSession).toLocaleString()}</span>
            </div>
            <div className="text-[11px] text-cyan-300/85 font-sans">
              {biomeLabel} · {weatherLabel}
            </div>
          </div>

          {/* Mini-Map (always LTR geometry so world coordinates stay spatial) */}
          <div dir="ltr" className="bg-[#091326]/92 border-2 border-cyan-500/50 rounded-xl p-1 sm:p-1.5 flex flex-col items-center shadow-lg">
            <svg width={96} height={96} viewBox="0 0 96 96" className="w-16 h-16 sm:w-24 sm:h-24 rounded-lg bg-[#0d192f]">
              <circle cx={48} cy={48} r={46} fill="none" stroke="rgba(34,211,238,0.16)" strokeWidth={1} />
              <circle cx={48} cy={48} r={24} fill="none" stroke="rgba(34,211,238,0.1)" strokeWidth={1} />

              {hud.minimap.buildings?.map((b, i) => {
                const pt = toMini(b.x, b.y);
                return (
                  <rect
                    key={`mb_${i}`}
                    x={pt.x - 3.5}
                    y={pt.y - 3.5}
                    width={7}
                    height={7}
                    rx={1.5}
                    fill={b.cleared ? '#34D399' : '#22D3EE'}
                    stroke="#07101F"
                    strokeWidth={1}
                  />
                );
              })}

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

              {hud.minimap.events.map((ev, i) => {
                const pt = toMini(ev.x, ev.y);
                return <circle key={`me_${i}`} cx={pt.x} cy={pt.y} r={3} fill="#A78BFA" />;
              })}

              {hud.minimap.enemies.map((e, i) => {
                const pt = toMini(e.x, e.y);
                return (
                  <circle
                    key={`mn_${i}`}
                    cx={pt.x}
                    cy={pt.y}
                    r={e.isBoss ? 4.5 : e.isElite || e.isKeyCarrier ? 3 : 2}
                    fill={e.isBoss ? '#F59E0B' : e.isKeyCarrier ? '#FDE047' : '#FB7185'}
                  />
                );
              })}

              {hud.minimap.objectiveX !== null && hud.minimap.objectiveY !== null && (
                (() => {
                  const pt = toMini(hud.minimap.objectiveX, hud.minimap.objectiveY);
                  return <circle cx={pt.x} cy={pt.y} r={3.5} fill="none" stroke="#22D3EE" strokeWidth={1.5} />;
                })()
              )}

              <g transform={`translate(48 48) rotate(${(hud.minimap.playerRotation * 180) / Math.PI + 90})`}>
                <path d="M0 -5 L4 4 L0 2 L-4 4 Z" fill="#34D399" stroke="#07101F" strokeWidth={0.8} />
              </g>
            </svg>
          </div>

          {/* Interactive Top-End Buttons */}
          <div className="pointer-events-auto flex flex-col gap-1.5">
            <button
              type="button"
              onClick={onPause}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#101d36]/92 hover:bg-[#182c52] border-2 border-cyan-500/45 text-slate-100 flex items-center justify-center cursor-pointer"
              aria-label={t.pause.title}
            >
              <Pause className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#101d36]/92 hover:bg-[#182c52] border-2 border-cyan-500/45 text-slate-100 flex items-center justify-center cursor-pointer"
              aria-label={save.settings.muted ? t.settings.muted : t.settings.soundActive}
            >
              {save.settings.muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-cyan-300" />}
            </button>
          </div>
        </div>
      </div>

      {/* BOTTOM BAR: Nearby Interact, Ability Slots, Target Priority */}
      <div className="flex items-end justify-between gap-2 sm:gap-4 px-1">
        <div className="pointer-events-auto">
          <button
            type="button"
            onClick={cyclePriority}
            className="px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-[#101d36]/92 hover:bg-[#182c52] border-2 border-cyan-500/45 text-[11px] sm:text-xs text-slate-100 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Crosshair className="w-3.5 h-3.5 text-cyan-400" />
            <span>
              {t.hud.targetPrefix}: {priorityLabel}
            </span>
          </button>
        </div>

        <div className="flex flex-col items-center gap-1.5 sm:gap-2 pointer-events-auto">
          {hud.nearbyInteractPrompt && (
            <button
              type="button"
              onClick={onInteract}
              className="px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 border-2 border-slate-950 font-bold text-xs sm:text-sm shadow-[0_3px_0_#064e3b] cursor-pointer whitespace-nowrap"
            >
              [F] {hud.nearbyInteractPrompt}
            </button>
          )}

          <div className="flex items-center gap-2">
            {hud.abilityStates.map((ab, idx) => {
              const ready = ab.cooldownRemaining <= 0;
              return (
                <button
                  key={ab.id}
                  type="button"
                  onClick={() => onUseAbility(idx as 0 | 1)}
                  disabled={!ready}
                  className={`relative min-w-[88px] sm:min-w-[108px] px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl border-2 text-start transition-colors cursor-pointer ${
                    ready
                      ? 'bg-[#101d36]/95 border-cyan-400/80 hover:bg-[#182c52] text-slate-100 shadow-[0_3px_0_#083344]'
                      : 'bg-[#091326]/85 border-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-mono-num">
                    <span className="text-cyan-400 font-bold">{idx === 0 ? 'Q' : 'E'}</span>
                    <span>{ready ? t.common.ready : `${ab.cooldownRemaining} ${t.common.secUnit}`}</span>
                  </div>
                  <div className="text-[11px] sm:text-xs font-semibold truncate mt-0.5 flex items-center gap-1">
                    <Zap className="w-3 h-3 text-emerald-400 shrink-0" />
                    <span className="truncate">{ab.name}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="w-16 hidden sm:block" />
      </div>
    </div>
  );
}
