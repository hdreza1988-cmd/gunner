import {
  AlertTriangle,
  Box,
  Building2,
  Check,
  Clock,
  CloudFog,
  CloudRain,
  Crosshair,
  DoorOpen,
  Eye,
  Flag,
  Flower2,
  Hand,
  Info,
  KeyRound,
  Leaf,
  Lock,
  LogOut,
  MapPin,
  Move,
  Package,
  PackageOpen,
  PackageX,
  Pause,
  RefreshCw,
  Shield,
  ShieldAlert,
  Skull,
  Snowflake,
  Sparkles,
  Sun,
  Swords,
  TrendingUp,
  Volume2,
  VolumeX,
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
import { SciFiAbilityIcon, SciFiWeaponIcon } from './SciFiIcons';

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
  if (kind === 'lock') return <Lock className="w-4 h-4 text-amber-300 shrink-0" />;
  if (kind === 'inventory') return <PackageX className="w-4 h-4 text-rose-300 shrink-0" />;
  if (kind === 'weather') return <SeasonIcon env={env} className="w-4 h-4 text-cyan-300 shrink-0" />;
  if (kind === 'boss') return <Skull className="w-4 h-4 text-rose-400 shrink-0" />;
  if (kind === 'loot') return <Sparkles className="w-4 h-4 text-emerald-300 shrink-0" />;
  if (kind === 'warning') return <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />;
  return <Info className="w-4 h-4 text-cyan-300 shrink-0" />;
}

function TutorialIconSequence({ step }: { step: TutorialStepId }) {
  if (step === 'move') return <Move className="w-4 h-4 text-cyan-300" />;
  if (step === 'shoot') return <Crosshair className="w-4 h-4 text-amber-300" />;
  if (step === 'reload') return <RefreshCw className="w-4 h-4 text-cyan-300" />;
  if (step === 'auto_loot') return <PackageOpen className="w-4 h-4 text-emerald-300" />;
  if (step === 'auto_door') return <DoorOpen className="w-4 h-4 text-cyan-300" />;
  if (step === 'locked_ruin') {
    return (
      <span className="flex items-center gap-1 text-amber-300">
        <KeyRound className="w-4 h-4" />
        <Lock className="w-3.5 h-3.5" />
      </span>
    );
  }
  return <Sparkles className="w-4 h-4 text-emerald-300" />;
}

function PriorityModeIcon({ priority }: { priority: TargetPriority }) {
  if (priority === 'strongest') return <TrendingUp className="w-3.5 h-3.5 text-amber-300 shrink-0" />;
  if (priority === 'highest_threat') return <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />;
  return <MapPin className="w-3.5 h-3.5 text-emerald-300 shrink-0" />;
}

function InteractActionBadge({
  kind,
  meta,
}: {
  kind: NonNullable<HudSnapshot['nearbyInteractKind']>;
  meta?: HudSnapshot['nearbyInteractMeta'];
}) {
  if (kind === 'interior_exit') return <LogOut className="w-4 h-4" />;
  if (kind === 'interior_node') return <PackageOpen className="w-4 h-4" />;
  if (kind === 'building_door') return <DoorOpen className="w-4 h-4" />;
  if (kind === 'ruin_unlock') return <KeyRound className="w-4 h-4" />;
  if (kind === 'ruin_locked') return <Lock className="w-4 h-4" />;
  if (kind === 'ambush') return <Swords className="w-4 h-4" />;
  if (kind === 'survivor_rescue') return <ShieldAlert className="w-4 h-4" />;
  if (kind === 'equipment_warehouse') {
    return (
      <span className="flex items-center gap-1 font-mono-num" dir="ltr">
        <Box className="w-4 h-4" />
        {meta?.opened !== undefined && meta?.total !== undefined ? `${meta.opened}/${meta.total}` : ''}
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1 font-mono-num" dir="ltr">
      <Package className="w-4 h-4" />
      {meta?.sec !== undefined ? `${meta.sec}s` : ''}
    </span>
  );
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
  const interactKind = hud.nearbyInteractKind;

  return (
    <div dir={t.meta.dir} className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between safe-area-overlay">
      {/* TOP BAR (Pure Icons + Essential Numbers) */}
      <div className="flex items-start justify-between gap-1.5 sm:gap-3">
        {/* Top-Start: Health Bar (numeric only) + Armor/Keys/Coins Icons + Weapon Silhouette & Ammo */}
        <div className="scifi-hud-plate border-2 border-cyan-400/50 rounded-xl p-1.5 sm:p-2.5 w-38 sm:w-52 space-y-1 sm:space-y-1.5">
          <div
            className="w-full h-5 sm:h-6 bg-[#070e1c] rounded-lg overflow-hidden border-2 border-slate-950 relative flex items-center justify-center shadow-inner"
            role="progressbar"
            aria-valuenow={hud.health}
            aria-valuemin={0}
            aria-valuemax={hud.maxHealth}
          >
            <div
              className={`absolute inset-0 bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-400 transition-transform duration-150 ${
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

          <div className="flex items-center justify-between text-[11px] sm:text-xs text-slate-200 font-mono-num px-0.5" dir="ltr">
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

          <div className="pt-1 border-t border-cyan-400/25 flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <SciFiWeaponIcon weaponId={weapon.id} className="w-7 h-4 shrink-0" />
              {hud.isReloading ? (
                <span className="flex items-center gap-0.5 text-[10px] font-mono-num text-cyan-300" dir="ltr">
                  <RefreshCw className="w-3 h-3 animate-spin shrink-0" />
                  {Math.round(hud.reloadProgress * 100)}%
                </span>
              ) : (
                <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" />
              )}
            </div>
            <div className="text-end font-mono-num shrink-0" dir="ltr">
              <span className="text-sm sm:text-base font-bold text-cyan-300">{hud.ammo}</span>
              <span className="text-[10px] sm:text-xs text-slate-400">/{hud.magazineCapacity}</span>
            </div>
          </div>
        </div>

        {/* Top-Center: Icon-Led Stage/Wave/Timer, Hostiles, Season & Boss Bar */}
        <div className="flex flex-col items-center gap-1 sm:gap-1.5 max-w-md flex-1 min-w-0">
          <div className="scifi-hud-plate border-2 border-cyan-400/50 rounded-xl px-2.5 sm:px-4 py-1 sm:py-1.5 flex items-center gap-2 sm:gap-3 text-xs">
            <div className="flex flex-col items-center">
              <div className="flex items-center gap-1.5 text-[10px] text-cyan-400 font-bold whitespace-nowrap font-mono-num" dir="ltr">
                <span className="flex items-center gap-0.5">
                  <Flag className="w-3 h-3 shrink-0" />
                  {hud.stageNumber}
                </span>
                <span className="flex items-center gap-0.5 text-sky-300">
                  <Swords className="w-3 h-3 shrink-0" />
                  {hud.waveIndex}/{hud.totalWaves}
                </span>
              </div>
              <div className="flex items-center gap-1 font-mono-num text-xs sm:text-base font-bold text-slate-100 leading-tight" dir="ltr">
                <Clock className="w-3 h-3 text-cyan-400 shrink-0 hidden sm:inline" />
                {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
              </div>
            </div>

            <div className="h-5 sm:h-6 w-px bg-cyan-500/25" />

            <div className="flex items-center gap-1 font-mono-num text-xs sm:text-sm font-bold text-rose-400" title={t.hud.hostiles} dir="ltr">
              <Skull className="w-3.5 h-3.5 shrink-0" />
              <span>{hud.remainingMissionEnemies}</span>
            </div>

            <div className="h-5 sm:h-6 w-px bg-cyan-500/25" />

            <div className="flex items-center gap-1 text-[10px] sm:text-xs text-cyan-200" title={weatherLabel}>
              <SeasonIcon env={hud.weather} className="w-4 h-4 text-cyan-300 shrink-0" />
              {hud.visibilityPct < 90 && (
                <span className="flex items-center gap-0.5 text-amber-300 font-mono-num text-[10px]" dir="ltr">
                  <Eye className="w-3 h-3 shrink-0" />
                  {hud.visibilityPct}%
                </span>
              )}
            </div>

            {/* Mission Compass */}
            <div className="hidden md:flex items-center gap-1.5 border-s border-cyan-500/25 ps-2" title={t.hud.objective}>
              <div className="w-6 h-6 rounded-full border border-cyan-400/70 bg-[#0b152a] flex items-center justify-center">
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

          {/* Inside Enterable Building Icon Badge */}
          {hud.insideBuilding && (
            <div className="px-2.5 py-0.5 rounded-lg bg-violet-950/80 backdrop-blur-sm border border-cyan-400/75 text-cyan-100 text-[10px] sm:text-xs font-bold flex items-center gap-1.5 font-mono-num" dir="ltr">
              <Building2 className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
              <Package className="w-3 h-3 text-emerald-300 shrink-0" />
              <span className="text-emerald-300">
                {hud.insideBuilding.totalChests - hud.insideBuilding.chestsRemaining}/{hud.insideBuilding.totalChests}
              </span>
            </div>
          )}

          {/* Boss Health Bar (Icon + Numeric Only) */}
          {hud.bossActive && (
            <div className="w-full max-w-xs sm:max-w-sm scifi-hud-plate border-2 border-rose-500/80 rounded-xl px-2.5 py-1">
              <div className="flex items-center justify-between text-[11px] font-bold mb-0.5">
                <Skull className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                <span className="font-mono-num text-slate-100 shrink-0" dir="ltr">
                  {hud.bossHealth} / {hud.bossMaxHealth}
                </span>
              </div>
              <div className="w-full h-2 sm:h-2.5 bg-[#070e1c] rounded-md overflow-hidden border border-slate-950">
                <div
                  className={`h-full bg-gradient-to-r from-rose-500 via-violet-500 to-amber-400 transition-transform duration-150 ${
                    isRtl ? 'origin-right' : 'origin-left'
                  }`}
                  style={{ transform: `scaleX(${Math.max(0, hud.bossHealth / Math.max(1, hud.bossMaxHealth))})` }}
                />
              </div>
            </div>
          )}

          {/* Active World Event Icon + Progress Strip */}
          {hud.activeEventInfo && (
            <div className="px-2.5 py-0.5 rounded-lg bg-cyan-950/75 backdrop-blur-sm border border-cyan-400/60 text-cyan-100 text-[10px] sm:text-xs font-mono-num font-semibold flex items-center gap-1.5" dir="ltr">
              {hud.activeEventInfo.type === 'supply_drop' && (
                <>
                  <Package className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                  <span>{hud.activeEventInfo.pct ?? 0}%</span>
                </>
              )}
              {hud.activeEventInfo.type === 'ambush' && (
                <>
                  <Swords className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  <span>{hud.activeEventInfo.remaining ?? 0}</span>
                </>
              )}
              {hud.activeEventInfo.type === 'survivor_rescue' && (
                <>
                  <ShieldAlert className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                  <span>{hud.activeEventInfo.sec ?? 0}s</span>
                </>
              )}
              {hud.activeEventInfo.type === 'equipment_warehouse' && (
                <>
                  <Box className="w-3.5 h-3.5 text-violet-300 shrink-0" />
                  <span>
                    {hud.activeEventInfo.opened ?? 0}/{hud.activeEventInfo.total ?? 3}
                  </span>
                </>
              )}
            </div>
          )}
        </div>

        {/* Top-End: Mini-Map + Controls */}
        <div className="flex items-start gap-1.5 sm:gap-2 shrink-0">
          <div dir="ltr" className="scifi-hud-plate border-2 border-cyan-400/55 rounded-xl p-1 flex flex-col items-center">
            <svg width={96} height={96} viewBox="0 0 96 96" className="w-14 h-14 sm:w-20 sm:h-20 rounded-lg bg-[#081022]">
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

      {/* EDGE-ANCHORED ICON NOTIFICATIONS (Zero prose blocking) */}
      {notifications.length > 0 && (
        <div
          aria-live="polite"
          className="fixed top-20 sm:top-24 end-2 sm:end-4 z-25 pointer-events-none flex flex-col items-end gap-1.5"
        >
          {notifications.map((note) => (
            <div
              key={note.id}
              className={`px-2.5 py-1.5 rounded-lg backdrop-blur-sm border text-[11px] font-mono-num font-bold flex items-center gap-1.5 shadow-md transition-opacity duration-300 ${
                note.tone === 'warning'
                  ? 'bg-rose-950/60 border-rose-400/55 text-rose-100'
                  : note.tone === 'loot'
                    ? 'bg-emerald-950/60 border-emerald-400/55 text-emerald-100'
                    : 'bg-[#091326]/60 border-cyan-400/45 text-slate-100'
              }`}
              dir="ltr"
            >
              <NotificationSemanticIcon kind={note.icon} env={hud.weather} />
              {note.message ? <span>{note.message}</span> : null}
            </div>
          ))}
        </div>
      )}

      {/* BOTTOM BAR: Icon-Only Tutorial + Interact + Target Priority + Ability Slots */}
      <div className="flex flex-col items-center gap-1.5 px-1">
        {activeTutorial && (
          <button
            type="button"
            onClick={onDismissTutorial}
            aria-label={t.tutorials[activeTutorial]}
            className="pointer-events-auto px-3 py-1.5 rounded-lg bg-[#091326]/75 backdrop-blur-sm border border-cyan-400/55 flex items-center gap-1.5 shadow-md cursor-pointer"
          >
            <TutorialIconSequence step={activeTutorial} />
            <Check className="w-3.5 h-3.5 text-emerald-400" />
          </button>
        )}

        <div className="flex items-center justify-center gap-1.5 sm:gap-2.5 pointer-events-auto">
          {interactKind && (
            <button
              type="button"
              onClick={onInteract}
              className="min-h-[44px] min-w-[52px] px-3 py-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 border-2 border-slate-950 font-bold text-xs shadow-[0_2px_0_#064e3b] cursor-pointer flex items-center gap-1.5"
            >
              <Hand className="w-4 h-4 shrink-0" />
              <InteractActionBadge kind={interactKind} meta={hud.nearbyInteractMeta} />
            </button>
          )}

          <button
            type="button"
            onClick={cyclePriority}
            aria-label={priorityLabel}
            title={priorityLabel}
            className="min-h-[44px] min-w-[44px] px-2.5 py-1.5 rounded-xl bg-[#101d36]/85 backdrop-blur-sm hover:bg-[#182c52] border border-cyan-500/45 text-slate-100 flex items-center justify-center gap-1 cursor-pointer"
          >
            <Crosshair className="w-4 h-4 text-cyan-400 shrink-0" />
            <PriorityModeIcon priority={save.settings.targetPriority} />
          </button>

          {hud.abilityStates.map((ab, idx) => {
            const ready = ab.cooldownRemaining <= 0;
            return (
              <button
                key={ab.id}
                type="button"
                onClick={() => onUseAbility(idx as 0 | 1)}
                disabled={!ready}
                aria-label={ab.name}
                title={ab.name}
                className={`relative min-h-[44px] min-w-[54px] sm:min-w-[64px] px-2.5 py-1 rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                  ready
                    ? 'bg-[#101d36]/85 backdrop-blur-sm border-cyan-400/75 hover:bg-[#182c52] text-slate-100 shadow-[0_2px_0_#083344]'
                    : 'bg-[#091326]/70 border-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                <SciFiAbilityIcon id={ab.id} className={`w-4 h-4 ${ready ? 'text-emerald-400' : 'text-slate-500'}`} />
                <div className="flex items-center gap-1 text-[10px] font-mono-num" dir="ltr">
                  <span className="text-cyan-400 font-bold">{idx === 0 ? 'Q' : 'E'}</span>
                  {!ready && <span>{ab.cooldownRemaining}s</span>}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
