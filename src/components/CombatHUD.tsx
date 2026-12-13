import {
  AlertTriangle,
  CloudFog,
  CloudRain,
  Crosshair,
  Eye,
  Flower2,
  Info,
  KeyRound,
  Leaf,
  Lock,
  PackageX,
  Pause,
  Shield,
  Skull,
  Snowflake,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { WEAPONS_CATALOG } from '../data/weapons';
import { getTranslations } from '../i18n';
import {
  GameNotification,
  HudSnapshot,
  NotificationIconKind,
  SaveData,
  SeasonEnvironmentType,
  TargetPriority,
  TutorialStepId,
} from '../types/game';

interface CombatHUDProps {
  hud: HudSnapshot;
  save: SaveData;
  notifications: GameNotification[];
  activeTutorial?: TutorialStepId | null;
  onDismissTutorial?: () => void;
  onPause: () => void;
  onToggleMute: () => void;
  onCyclePriority: (next: TargetPriority) => void;
  onUseAbility: (slot: 0 | 1) => void;
  onInteract: () => void;
}

function SeasonIcon({ env, className }: { env: SeasonEnvironmentType; className?: string }) {
  if (env === 'winter_snow') return <Snowflake className={className} />;
  if (env === 'heavy_rain') return <CloudRain className={className} />;
  if (env === 'dense_fog') return <CloudFog className={className} />;
  if (env === 'autumn') return <Leaf className={className} />;
  if (env === 'spring') return <Flower2 className={className} />;
  return <Sun className={className} />;
}

function NotificationSemanticIcon({
  kind,
  env,
}: {
  kind: NotificationIconKind;
  env: SeasonEnvironmentType;
}) {
  if (kind === 'lock') return <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" />;
  if (kind === 'inventory') return <PackageX className="w-3.5 h-3.5 text-rose-300 shrink-0" />;
  if (kind === 'weather') return <SeasonIcon env={env} className="w-3.5 h-3.5 text-cyan-300 shrink-0" />;
  if (kind === 'boss') return <Skull className="w-3.5 h-3.5 text-rose-400 shrink-0" />;
  if (kind === 'loot') return <Sparkles className="w-3.5 h-3.5 text-emerald-300 shrink-0" />;
  if (kind === 'warning') return <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0" />;
  return <Info className="w-3.5 h-3.5 text-cyan-300 shrink-0" />;
}

export function CombatHUD({
  hud,
  save,
  notifications,
  activeTutorial,
  onDismissTutorial,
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
  const weatherLabel = t.enums.weather[hud.weather] ?? hud.weather;

  return (
    <div dir={t.meta.dir} className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between safe-area-overlay">
      {/* TOP BAR */}
      <div className="flex items-start justify-between gap-1.5 sm:gap-3">
        {/* Top-Start: Health Bar ONLY (numeric inside bar, zero text label) + Icon-Led Shield/Keys + Ammo */}
        <div className="bg-[#091326]/78 backdrop-blur-sm border border-cyan-500/45 rounded-xl p-1.5 sm:p-2.5 w-40 sm:w-56 space-y-1 sm:space-y-1.5 shadow-lg shadow-slate-950/50">
          {/* Health Bar Only with numeric readout centered inside */}
          <div
            className="w-full h-5 sm:h-6 bg-[#101d36] rounded-lg overflow-hidden border border-slate-950 relative flex items-center justify-center"
            role="progressbar"
            aria-valuenow={hud.health}
            aria-valuemin={0}
            aria-valuemax={hud.maxHealth}
          >
            <div
              className={`absolute inset-0 bg-gradient-to-r from-emerald-500 to-cyan-400 transition-transform duration-150 ${
                isRtl ? 'origin-right' : 'origin-left'
              }`}
              style={{ transform: `scaleX(${hpPct / 100})` }}
            />
            <span
              dir="ltr"
              className="relative z-10 font-mono-num text-[11px] sm:text-xs font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]"
            >
              {hud.health} / {hud.maxHealth}
            </span>
          </div>

          {/* Icon-Led Armor, Keys, Coins */}
          <div className="flex items-center justify-between text-[11px] sm:text-xs text-slate-200 font-mono-num px-0.5">
            <span className="flex items-center gap-1" title={t.hud.armor}>
              <Shield className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span>{hud.armor}</span>
            </span>
            <span className="flex items-center gap-1 text-amber-400" title={t.hud.keys}>
              <KeyRound className="w-3.5 h-3.5 shrink-0" />
              <span>{totalKeys}</span>
            </span>
            <span className="hidden sm:flex items-center gap-1 text-amber-300" title={t.common.coins}>
              <Sparkles className="w-3 h-3 shrink-0" />
              <span>+{hud.coinsSession}</span>
            </span>
          </div>

          {/* Compact Weapon & Ammo */}
          <div className="pt-1 border-t border-cyan-500/20 flex items-center justify-between gap-1">
            <div className="truncate pe-1">
              <div className="text-[10px] sm:text-xs font-bold text-slate-100 truncate">{weaponName}</div>
              <div className="text-[10px] text-cyan-300/85">
                {hud.isReloading ? `${Math.round(hud.reloadProgress * 100)}%` : t.common.ready}
              </div>
            </div>
            <div className="text-end font-mono-num shrink-0" dir="ltr">
              <span className="text-sm sm:text-base font-bold text-cyan-300">{hud.ammo}</span>
              <span className="text-[10px] sm:text-xs text-slate-400">/{hud.magazineCapacity}</span>
            </div>
          </div>
        </div>

        {/* Top-Center: Compact Stage/Wave/Timer, Hostiles, Season & Boss Bar */}
        <div className="flex flex-col items-center gap-1 sm:gap-1.5 max-w-md flex-1 min-w-0">
          <div className="bg-[#091326]/78 backdrop-blur-sm border border-cyan-500/45 rounded-xl px-2 sm:px-3.5 py-1 sm:py-1.5 flex items-center gap-2 sm:gap-3 text-xs shadow-lg shadow-slate-950/50">
            <div className="text-center">
              <div className="text-[10px] text-cyan-400 font-bold whitespace-nowrap font-mono-num" dir="ltr">
                S{hud.stageNumber} · W{hud.waveIndex}/{hud.totalWaves}
              </div>
              <div className="font-mono-num text-xs sm:text-base font-bold text-slate-100 leading-tight" dir="ltr">
                {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
              </div>
            </div>

            <div className="h-5 sm:h-6 w-px bg-cyan-500/25" />

            <div className="flex items-center gap-1 font-mono-num text-xs sm:text-sm font-bold text-rose-400" title={t.hud.hostiles}>
              <Skull className="w-3.5 h-3.5 shrink-0" />
              <span>{hud.remainingMissionEnemies}</span>
            </div>

            <div className="h-5 sm:h-6 w-px bg-cyan-500/25" />

            <div className="flex items-center gap-1 text-[10px] sm:text-xs text-cyan-200 max-w-[92px] sm:max-w-none truncate" title={weatherLabel}>
              <SeasonIcon env={hud.weather} className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
              <span className="hidden sm:inline truncate">{weatherLabel}</span>
              {hud.visibilityPct < 90 && (
                <span className="flex items-center gap-0.5 text-amber-300 font-mono-num text-[10px]" dir="ltr">
                  <Eye className="w-3 h-3 shrink-0" />
                  {hud.visibilityPct}%
                </span>
              )}
            </div>

            {/* Mission Compass (compact on sm+) */}
            <div className="hidden md:flex items-center gap-1.5 border-s border-cyan-500/25 ps-2" title={t.hud.objective}>
              <div className="w-6 h-6 rounded-full border border-cyan-400/70 bg-[#101d36] flex items-center justify-center">
                <svg
                  viewBox="0 0 24 24"
                  className="w-3.5 h-3.5 text-cyan-400"
                  style={{ transform: `rotate(${(hud.compassAngleRad * 180) / Math.PI + 90}deg)` }}
                >
                  <path fill="currentColor" d="M12 2L17 19L12 15.5L7 19Z" />
                </svg>
              </div>
              <span className="text-[10px] font-mono-num text-slate-200" dir="ltr">
                {hud.compassDistancePx}m
              </span>
            </div>
          </div>

          {/* Inside Enterable Building Badge */}
          {hud.insideBuilding && (
            <div className="px-2.5 py-0.5 rounded-lg bg-violet-950/75 backdrop-blur-sm border border-cyan-400/70 text-cyan-100 text-[10px] sm:text-xs font-bold text-center max-w-full truncate">
              {t.hud.insideBuildingTag}: {hud.insideBuilding.name}{' '}
              <span className="font-mono-num text-emerald-300 ms-1" dir="ltr">
                ({hud.insideBuilding.totalChests - hud.insideBuilding.chestsRemaining}/{hud.insideBuilding.totalChests})
              </span>
            </div>
          )}

          {/* Boss Health Bar */}
          {hud.bossActive && (
            <div className="w-full max-w-xs sm:max-w-sm bg-[#091326]/82 backdrop-blur-sm border border-rose-500/75 rounded-xl px-2.5 py-1 shadow-lg">
              <div className="flex items-center justify-between text-[11px] font-bold mb-0.5">
                <span className="text-rose-300 truncate">{hud.bossName}</span>
                <span className="font-mono-num text-slate-100 shrink-0" dir="ltr">
                  {hud.bossHealth} / {hud.bossMaxHealth}
                </span>
              </div>
              <div className="w-full h-2 sm:h-2.5 bg-[#101d36] rounded-md overflow-hidden border border-slate-950">
                <div
                  className={`h-full bg-gradient-to-r from-rose-500 via-violet-500 to-amber-400 transition-transform duration-150 ${
                    isRtl ? 'origin-right' : 'origin-left'
                  }`}
                  style={{ transform: `scaleX(${Math.max(0, hud.bossHealth / Math.max(1, hud.bossMaxHealth))})` }}
                />
              </div>
            </div>
          )}

          {/* Compact World Event Progress Strip */}
          {hud.activeEventText && (
            <div className="px-2.5 py-0.5 rounded-lg bg-cyan-950/70 backdrop-blur-sm border border-cyan-400/55 text-cyan-100 text-[10px] sm:text-xs font-semibold text-center max-w-full truncate">
              {hud.activeEventText}
            </div>
          )}
        </div>

        {/* Top-End: Mini-Map + Controls */}
        <div className="flex items-start gap-1.5 sm:gap-2 shrink-0">
          {/* Mini-Map (always LTR geometry so world coordinates stay spatial) */}
          <div dir="ltr" className="bg-[#091326]/82 backdrop-blur-sm border border-cyan-500/50 rounded-xl p-1 flex flex-col items-center shadow-lg">
            <svg width={96} height={96} viewBox="0 0 96 96" className="w-14 h-14 sm:w-20 sm:h-20 rounded-lg bg-[#0d192f]">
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

          {/* Interactive Top-End Buttons (>= 44px touch targets) */}
          <div className="pointer-events-auto flex flex-col gap-1.5">
            <button
              type="button"
              onClick={onPause}
              className="w-11 h-11 rounded-xl bg-[#101d36]/85 hover:bg-[#182c52] border border-cyan-500/45 text-slate-100 flex items-center justify-center cursor-pointer"
              aria-label={t.pause.title}
            >
              <Pause className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              className="w-11 h-11 rounded-xl bg-[#101d36]/85 hover:bg-[#182c52] border border-cyan-500/45 text-slate-100 flex items-center justify-center cursor-pointer"
              aria-label={save.settings.muted ? t.settings.muted : t.settings.soundActive}
            >
              {save.settings.muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-cyan-300" />}
            </button>
          </div>
        </div>
      </div>

      {/* EDGE-ANCHORED TRANSPARENT NOTIFICATIONS (Zero center-screen blocking) */}
      {notifications.length > 0 && (
        <div
          aria-live="polite"
          className="fixed top-20 sm:top-24 end-2 sm:end-4 z-25 max-w-[205px] sm:max-w-[265px] pointer-events-none flex flex-col items-end gap-1.5"
        >
          {notifications.map((note) => (
            <div
              key={note.id}
              className={`w-full px-2.5 py-1.5 rounded-lg backdrop-blur-sm border text-[11px] font-semibold flex items-center gap-1.5 shadow-md transition-opacity duration-300 ${
                note.tone === 'warning'
                  ? 'bg-rose-950/55 border-rose-400/55 text-rose-100'
                  : note.tone === 'loot'
                    ? 'bg-emerald-950/55 border-emerald-400/55 text-emerald-100'
                    : 'bg-[#091326]/55 border-cyan-400/45 text-slate-100'
              }`}
            >
              <NotificationSemanticIcon kind={note.icon} env={hud.weather} />
              <span className="truncate">{note.message}</span>
            </div>
          ))}
        </div>
      )}

      {/* BOTTOM BAR: Contextual Micro-Tutorial + Target Priority + Ability Slots (safe-spaced away from thumb pads) */}
      <div className="flex flex-col items-center gap-1.5 px-1">
        {/* Non-blocking Contextual Micro-Tutorial */}
        {activeTutorial && (
          <button
            type="button"
            onClick={onDismissTutorial}
            className="pointer-events-auto px-3 py-1 rounded-lg bg-[#091326]/70 backdrop-blur-sm border border-cyan-400/55 text-[11px] text-cyan-100 font-semibold flex items-center gap-1.5 shadow-md cursor-pointer max-w-[90vw] truncate"
          >
            <Sparkles className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
            <span className="truncate">{t.tutorials[activeTutorial]}</span>
          </button>
        )}

        <div className="flex items-center justify-center gap-1.5 sm:gap-2.5 pointer-events-auto">
          {hud.nearbyInteractPrompt && (
            <button
              type="button"
              onClick={onInteract}
              className="min-h-[44px] px-3 py-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 border-2 border-slate-950 font-bold text-xs shadow-[0_2px_0_#064e3b] cursor-pointer whitespace-nowrap"
            >
              [F] {hud.nearbyInteractPrompt}
            </button>
          )}

          <button
            type="button"
            onClick={cyclePriority}
            title={priorityLabel}
            className="min-h-[44px] px-2.5 py-1.5 rounded-xl bg-[#101d36]/80 backdrop-blur-sm hover:bg-[#182c52] border border-cyan-500/45 text-[11px] text-slate-100 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Crosshair className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span className="hidden sm:inline">{priorityLabel}</span>
          </button>

          {hud.abilityStates.map((ab, idx) => {
            const ready = ab.cooldownRemaining <= 0;
            return (
              <button
                key={ab.id}
                type="button"
                onClick={() => onUseAbility(idx as 0 | 1)}
                disabled={!ready}
                className={`relative min-h-[44px] min-w-[82px] sm:min-w-[104px] px-2.5 py-1 rounded-xl border text-start transition-colors cursor-pointer ${
                  ready
                    ? 'bg-[#101d36]/85 backdrop-blur-sm border-cyan-400/75 hover:bg-[#182c52] text-slate-100 shadow-[0_2px_0_#083344]'
                    : 'bg-[#091326]/70 border-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-mono-num">
                  <span className="text-cyan-400 font-bold">{idx === 0 ? 'Q' : 'E'}</span>
                  <span>{ready ? t.common.ready : `${ab.cooldownRemaining}${t.common.secUnit}`}</span>
                </div>
                <div className="text-[11px] font-semibold truncate flex items-center gap-1">
                  <Zap className="w-3 h-3 text-emerald-400 shrink-0" />
                  <span className="truncate">{ab.name}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
