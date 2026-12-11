import { ChevronLeft, ChevronRight, Crosshair, Globe, Package, Settings, Shield, Target } from 'lucide-react';
import { useEffect } from 'react';
import { getStageConfig } from '../data/stages';
import { WEAPONS_CATALOG } from '../data/weapons';
import { computePlayerStats } from '../systems/statCalculator';
import { SaveData } from '../types/game';

interface TitleScreenProps {
  save: SaveData;
  selectedStage: number;
  onSelectStage: (stage: number) => void;
  onStartMission: () => void;
  onOpenPanel: (panel: 'armory' | 'store' | 'missions' | 'online' | 'settings') => void;
}

export function TitleScreen({
  save,
  selectedStage,
  onSelectStage,
  onStartMission,
  onOpenPanel,
}: TitleScreenProps) {
  const stats = computePlayerStats(save);
  const stageCfg = getStageConfig(selectedStage);
  const weapon = WEAPONS_CATALOG[save.equippedWeaponId] ?? WEAPONS_CATALOG.m9_service;
  const unclaimedMissions = save.missions.filter((m) => m.progress >= m.target && !m.claimed).length;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
        e.preventDefault();
        onStartMission();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStartMission]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0B0E11] flex flex-col justify-between">
      {/* Cinematic Key Art Backdrop */}
      <img
        src="/src/assets/images/military_title_backdrop_1796998172269.jpg"
        alt="Abandoned military perimeter at dusk"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-right opacity-85"
      />
      {/* Left-side calm negative space scrim for 4.5:1+ contrast */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#0B0E11] via-[#0B0E11]/85 to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#0B0E11]/90 via-transparent to-[#0B0E11]/55" />

      {/* Top Resource & Operator Strip */}
      <header className="relative z-10 flex items-center justify-between px-6 sm:px-10 pt-5 pb-3">
        <div className="flex items-center gap-3">
          <img
            src="/src/assets/images/operator_portrait_1796998171525.jpg"
            alt="Operator portrait"
            referrerPolicy="no-referrer"
            className="w-10 h-10 rounded object-cover border border-stone-700/70"
          />
          <div>
            <div className="text-sm font-semibold text-stone-100 tracking-wide">{save.callsign}</div>
            <div className="text-xs text-stone-400 tabular-nums">
              Power {stats.totalPower} <span aria-hidden="true">·</span> Best Stage {save.highestCompletedStage}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-5 text-sm font-mono-num text-stone-200">
          <div>
            <span className="text-stone-400 text-xs mr-1.5 font-sans">COINS</span>
            <span className="text-amber-400 font-semibold">{save.coins.toLocaleString()}</span>
          </div>
          <div>
            <span className="text-stone-400 text-xs mr-1.5 font-sans">GEMS</span>
            <span className="text-sky-400 font-semibold">{save.gems.toLocaleString()}</span>
          </div>
          <div className="hidden sm:block">
            <span className="text-stone-400 text-xs mr-1.5 font-sans">SCORE</span>
            <span className="text-emerald-400 font-semibold">{save.competitiveScore.toLocaleString()}</span>
          </div>
        </div>
      </header>

      {/* Hero Title Lockup over Left 38% Negative Space */}
      <main className="relative z-10 flex-1 flex items-center px-6 sm:px-10">
        <div className="max-w-lg w-full space-y-6">
          {/* Bespoke SVG Tactical Title Lockup */}
          <div>
            <svg viewBox="0 0 460 118" className="w-full max-w-[430px] h-auto" aria-label="Military Survival">
              <g fill="none" stroke="#D97706" strokeWidth="1.5" opacity="0.85">
                <path d="M2 16 L2 2 L16 2" />
                <path d="M444 2 L458 2 L458 16" />
                <line x1="2" y1="106" x2="170" y2="106" stroke="#6B7A58" strokeWidth="2" />
              </g>
              <text
                x="6"
                y="54"
                fill="#F5F5F4"
                fontFamily="Oswald, sans-serif"
                fontWeight="700"
                fontSize="50"
                letterSpacing="4"
              >
                MILITARY
              </text>
              <text
                x="6"
                y="98"
                fill="#D97706"
                fontFamily="Oswald, sans-serif"
                fontWeight="700"
                fontSize="44"
                letterSpacing="6"
              >
                SURVIVAL
              </text>
            </svg>
            <p className="mt-2 text-sm text-stone-300 leading-relaxed max-w-md">
              Endless tactical warzone deployment. Secure timed sectors, breach locked vaults, and outlast armored Boss divisions.
            </p>
          </div>

          {/* Stage Selector & Brief */}
          <div className="bg-[#14191F]/90 border border-stone-800 rounded-md p-4 space-y-3 max-w-md">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => onSelectStage(Math.max(1, selectedStage - 1))}
                disabled={selectedStage <= 1}
                className="p-2 rounded bg-stone-900/90 border border-stone-700/70 text-stone-200 hover:border-amber-500/70 disabled:opacity-35 transition-colors cursor-pointer"
                aria-label="Previous Stage"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="text-center px-3">
                <div className="text-xs text-amber-400 font-medium tracking-wider">
                  STAGE {stageCfg.stageNumber} <span aria-hidden="true">·</span> {stageCfg.biome.toUpperCase()}
                </div>
                <div className="text-base font-semibold text-stone-100">{stageCfg.name}</div>
                <div className="text-xs text-stone-400 tabular-nums mt-0.5">
                  Limit {Math.floor(stageCfg.timeLimitSeconds / 60)}m {String(stageCfg.timeLimitSeconds % 60).padStart(2, '0')}s{' '}
                  <span aria-hidden="true">·</span> Boss: {stageCfg.bossName}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSelectStage(Math.min(save.highestCompletedStage + 1, selectedStage + 1))}
                disabled={selectedStage > save.highestCompletedStage}
                className="p-2 rounded bg-stone-900/90 border border-stone-700/70 text-stone-200 hover:border-amber-500/70 disabled:opacity-35 transition-colors cursor-pointer"
                aria-label="Next Stage"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between text-xs text-stone-400 pt-2 border-t border-stone-800/80">
              <span>Weapon: {weapon.name}</span>
              <span className="tabular-nums">Rec. Power {stageCfg.recommendedPower}</span>
            </div>
          </div>

          {/* Primary Start CTA + Command Panels */}
          <div className="space-y-3 max-w-md">
            <button
              type="button"
              onClick={onStartMission}
              className="w-full py-3.5 px-6 rounded-md bg-amber-600 hover:bg-amber-500 active:scale-[0.99] text-stone-950 font-display text-xl font-bold tracking-wider uppercase transition-all flex items-center justify-center gap-2.5 shadow-lg shadow-amber-950/40 cursor-pointer"
            >
              <Crosshair className="w-5 h-5" />
              <span>Deploy Mission</span>
            </button>

            <div className="grid grid-cols-5 gap-2">
              <button
                type="button"
                onClick={() => onOpenPanel('armory')}
                className="py-2.5 px-2 rounded bg-[#14191F]/90 hover:bg-stone-800 border border-stone-700/70 text-stone-200 text-xs font-medium flex flex-col items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Shield className="w-4 h-4 text-amber-400" />
                <span>Armory</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenPanel('store')}
                className="py-2.5 px-2 rounded bg-[#14191F]/90 hover:bg-stone-800 border border-stone-700/70 text-stone-200 text-xs font-medium flex flex-col items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Package className="w-4 h-4 text-sky-400" />
                <span>Store</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenPanel('missions')}
                className="relative py-2.5 px-2 rounded bg-[#14191F]/90 hover:bg-stone-800 border border-stone-700/70 text-stone-200 text-xs font-medium flex flex-col items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Target className="w-4 h-4 text-emerald-400" />
                <span>Missions</span>
                {unclaimedMissions > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-amber-500 text-stone-950 text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unclaimedMissions}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => onOpenPanel('online')}
                className="py-2.5 px-2 rounded bg-[#14191F]/90 hover:bg-stone-800 border border-stone-700/70 text-stone-200 text-xs font-medium flex flex-col items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Globe className="w-4 h-4 text-stone-300" />
                <span>Records</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenPanel('settings')}
                className="py-2.5 px-2 rounded bg-[#14191F]/90 hover:bg-stone-800 border border-stone-700/70 text-stone-200 text-xs font-medium flex flex-col items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Settings className="w-4 h-4 text-stone-300" />
                <span>Settings</span>
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Single flat control-hint line */}
      <footer className="relative z-10 px-6 sm:px-10 py-3.5 text-xs text-stone-400 flex items-center justify-between">
        <span>WASD Move · Hold Mouse Fire · Auto-Targeting · Q / E Abilities · F Open Vault · Esc Pause</span>
        <span className="hidden md:inline tabular-nums">ID {save.playerId}</span>
      </footer>
    </div>
  );
}
