import {
  Activity,
  Award,
  BatteryCharging,
  Building2,
  Coins,
  Cpu,
  Crosshair,
  Crown,
  Eye,
  Flame,
  Gauge,
  HeartPulse,
  KeyRound,
  Layers,
  Mountain,
  PackageOpen,
  Radiation,
  Radio,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldPlus,
  Skull,
  Sparkles,
  Sword,
  Target,
  Timer,
  Trees,
  TrendingUp,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  AbilityId,
  BiomeType,
  EquipmentSetId,
  EquipmentSlot,
  KeyType,
  MissionMetric,
  StageConfig,
  WeaponUpgradeKey,
} from '../types/game';

export const WEAPON_IMAGE_MAP: Record<string, string> = {
  m9_service: '/assets/scifi/weapons/plasma_pistol.png',
  vx9_vector: '/assets/scifi/weapons/plasma_smg.png',
  mk18_carbine: '/assets/scifi/weapons/plasma_rifle.png',
  m870_breacher: '/assets/scifi/weapons/plasma_shotgun.png',
  sr25_marksman: '/assets/scifi/weapons/rail_sniper.png',
  m249_saw: '/assets/scifi/weapons/heavy_blaster.png',
  arc7_railcarbine: '/assets/scifi/weapons/omega_railcarbine.png',
};

export function SciFiWeaponArt({
  weaponId,
  className = 'w-20 h-12',
}: {
  weaponId: string;
  className?: string;
}) {
  const src = WEAPON_IMAGE_MAP[weaponId] ?? '/assets/scifi/weapons/plasma_rifle.png';
  return (
    <img
      src={src}
      alt=""
      draggable={false}
      className={`${className} object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)] select-none`}
    />
  );
}

export function SciFiCoinIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" fill="#78350F" stroke="#090D14" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="7.5" fill="#D97706" />
      <circle cx="12" cy="12" r="5" fill="#F59E0B" stroke="#78350F" strokeWidth="1" />
      <polygon points="12,8.5 14.8,12 12,15.5 9.2,12" fill="#FEF3C7" />
    </svg>
  );
}

export function SciFiGemIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <polygon points="12,2.5 20.5,9 12,21.5 3.5,9" fill="#0369A1" stroke="#090D14" strokeWidth="1.8" strokeLinejoin="round" />
      <polygon points="12,2.5 16.8,9 12,21.5 7.2,9" fill="#38BDF8" />
      <polygon points="12,2.5 16.8,9 12,11.2 7.2,9" fill="#E0F2FE" />
    </svg>
  );
}

export function SciFiMaterialsIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <polygon points="5,8 12,4 19,8 19,16 12,20 5,16" fill="#334155" stroke="#090D14" strokeWidth="1.8" strokeLinejoin="round" />
      <polygon points="5,8 12,4 19,8 12,12" fill="#94A3B8" />
      <polygon points="12,12 19,8 19,16 12,20" fill="#475569" />
      <polygon points="12,12 5,8 5,16 12,20" fill="#64748B" />
      <line x1="8.5" y1="6" x2="15.5" y2="10" stroke="#38BDF8" strokeWidth="1.4" />
    </svg>
  );
}

export function SciFiCrestIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <polygon points="16,2 28,8 25,22 16,30 7,22 4,8" fill="#111827" stroke="#64748B" strokeWidth="2" />
      <polygon points="16,6 23.5,10 21.5,20 16,25 10.5,20 8.5,10" fill="#1E293B" stroke="#090D14" strokeWidth="1.4" />
      <polygon points="16,9.5 18.2,14 23,14.5 19.2,17.6 20.4,22 16,19.4 11.6,22 12.8,17.6 9,14.5 13.8,14" fill="#F59E0B" />
    </svg>
  );
}

/** Dark semi-realistic tactical military insignia emblem for Title Screen. */
export function SciFiEmblem({ className = 'w-32 h-32' }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 124" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="xsSteelWing" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="55%" stopColor="#475569" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <linearGradient id="xsArmorCore" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="50%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#0B0F17" />
        </linearGradient>
      </defs>

      {/* Outer tactical crosshair orbit */}
      <circle cx="100" cy="62" r="52" fill="none" stroke="rgba(148,163,184,0.28)" strokeWidth="1.4" strokeDasharray="6 4" />
      <line x1="100" y1="4" x2="100" y2="16" stroke="#38BDF8" strokeWidth="2" />
      <line x1="100" y1="108" x2="100" y2="120" stroke="#38BDF8" strokeWidth="2" />
      <line x1="20" y1="62" x2="38" y2="62" stroke="#F59E0B" strokeWidth="1.8" />
      <line x1="162" y1="62" x2="180" y2="62" stroke="#F59E0B" strokeWidth="1.8" />

      {/* Swept armored gunmetal wings */}
      <polygon points="10,44 70,32 62,52 24,56" fill="url(#xsSteelWing)" stroke="#64748B" strokeWidth="1.8" strokeLinejoin="round" />
      <polygon points="190,44 130,32 138,52 176,56" fill="url(#xsSteelWing)" stroke="#64748B" strokeWidth="1.8" strokeLinejoin="round" />
      <polygon points="24,62 66,56 60,72 34,74" fill="#111827" stroke="#475569" strokeWidth="1.6" strokeLinejoin="round" />
      <polygon points="176,62 134,56 140,72 166,74" fill="#111827" stroke="#475569" strokeWidth="1.6" strokeLinejoin="round" />
      <polygon points="36,79 64,76 60,88 44,88" fill="#0F172A" stroke="#F59E0B" strokeWidth="1.3" strokeLinejoin="round" />
      <polygon points="164,79 136,76 140,88 156,88" fill="#0F172A" stroke="#F59E0B" strokeWidth="1.3" strokeLinejoin="round" />

      {/* Heavy hexagonal armored escutcheon */}
      <polygon points="100,10 134,26 126,86 100,114 74,86 66,26" fill="#090D14" stroke="#94A3B8" strokeWidth="2.4" strokeLinejoin="round" />
      <polygon points="100,17 127,31 120,82 100,105 80,82 73,31" fill="url(#xsArmorCore)" stroke="#0B0F17" strokeWidth="2" />

      {/* Tactical ballistic visor + amber command chevrons */}
      <polygon points="81,42 100,35 119,42 114,52 100,48 86,52" fill="#38BDF8" stroke="#090D14" strokeWidth="1.6" />
      <polygon points="85,43 100,38 115,43 100,46" fill="#E0F2FE" opacity="0.85" />
      <path d="M84 65 L100 56 L116 65 L112 71 L100 63 L88 71 Z" fill="#F59E0B" stroke="#090D14" strokeWidth="1.2" />
      <path d="M88 77 L100 70 L112 77 L108 82 L100 76 L92 82 Z" fill="#D97706" stroke="#090D14" strokeWidth="1.1" />
      <circle cx="100" cy="91" r="4" fill="#38BDF8" stroke="#090D14" strokeWidth="1.4" />
    </svg>
  );
}

/** Distinct dark metallic silhouette for each weapon (supports all 7 catalog IDs). */
export function SciFiWeaponIcon({ weaponId, className = 'w-6 h-4' }: { weaponId: string; className?: string }) {
  if (weaponId === 'm9_service') {
    return (
      <svg viewBox="0 0 36 20" className={className} aria-hidden="true">
        <path d="M6 6 H28 V10 H16 L13 18 H8 L10 10 H6 Z" fill="#CBD5E1" stroke="#090D14" strokeWidth="1.6" strokeLinejoin="round" />
        <rect x="19" y="7" width="8" height="1.8" fill="#38BDF8" />
      </svg>
    );
  }
  if (weaponId === 'vx9_vector') {
    return (
      <svg viewBox="0 0 36 20" className={className} aria-hidden="true">
        <path d="M3 7 H27 V11 H22 L20 18 H16 L18 11 H11 L9 17 H5 L7 11 H3 Z" fill="#94A3B8" stroke="#090D14" strokeWidth="1.5" strokeLinejoin="round" />
        <rect x="27" y="8" width="6" height="2" fill="#38BDF8" />
        <rect x="13" y="4.5" width="7" height="2.2" fill="#CBD5E1" />
      </svg>
    );
  }
  if (weaponId === 'm870_breacher' || weaponId === 'sg12_breacher') {
    return (
      <svg viewBox="0 0 36 20" className={className} aria-hidden="true">
        <path d="M2 10 L9 8 H32 V11 H16 L10 15 H3 Z" fill="#CBD5E1" stroke="#090D14" strokeWidth="1.5" strokeLinejoin="round" />
        <rect x="16" y="11" width="10" height="3" rx="0.8" fill="#D97706" stroke="#090D14" strokeWidth="1" />
      </svg>
    );
  }
  if (weaponId === 'sr25_marksman') {
    return (
      <svg viewBox="0 0 36 20" className={className} aria-hidden="true">
        <path d="M1 9.5 H34 V11.5 H19 L17 16.5 H13 L14 11.5 H7 L4 15 H1 Z" fill="#94A3B8" stroke="#090D14" strokeWidth="1.4" strokeLinejoin="round" />
        <rect x="10" y="5" width="13" height="2.8" rx="1" fill="#475569" stroke="#090D14" strokeWidth="1" />
        <rect x="30" y="9.6" width="4.5" height="1.8" fill="#38BDF8" />
      </svg>
    );
  }
  if (weaponId === 'arc7_railcarbine') {
    return (
      <svg viewBox="0 0 36 20" className={className} aria-hidden="true">
        <rect x="3" y="7.5" width="30" height="3.2" rx="0.8" fill="#38BDF8" stroke="#090D14" strokeWidth="1.4" />
        <path d="M3 10.5 H22 L19 16 H14 L15 12 H9 L7 16 H3 Z" fill="#475569" stroke="#090D14" strokeWidth="1.4" />
        <rect x="11" y="4.5" width="9" height="2.3" rx="0.8" fill="#F59E0B" />
      </svg>
    );
  }
  if (weaponId === 'm249_saw' || weaponId === 'saw240_titan') {
    return (
      <svg viewBox="0 0 36 20" className={className} aria-hidden="true">
        <path d="M2 8 H27 V13 H10 L5 16 H2 Z" fill="#64748B" stroke="#090D14" strokeWidth="1.5" strokeLinejoin="round" />
        <rect x="12" y="12.5" width="8.5" height="5.5" rx="0.8" fill="#D97706" stroke="#090D14" strokeWidth="1.1" />
        <rect x="27" y="9" width="7" height="2.4" fill="#FBBF24" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 36 20" className={className} aria-hidden="true">
      <path d="M2 8 H31 V11 H18 L16 17 H12 L13 11 H8 L5 15 H2 Z" fill="#94A3B8" stroke="#090D14" strokeWidth="1.5" strokeLinejoin="round" />
      <rect x="12" y="4.5" width="9" height="2.4" rx="0.8" fill="#38BDF8" />
      <rect x="29" y="8.2" width="5" height="2.2" fill="#E0F2FE" />
    </svg>
  );
}

export function SciFiSlotIcon({
  slot,
  className = 'w-5 h-5',
  color = 'currentColor',
}: {
  slot: EquipmentSlot | 'all';
  className?: string;
  color?: string;
}) {
  if (slot === 'all') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" stroke={color} strokeWidth="1.8" aria-hidden="true">
        <rect x="3" y="3" width="7.5" height="7.5" rx="1.5" />
        <rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5" />
        <rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5" />
        <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5" />
      </svg>
    );
  }
  if (slot === 'helmet') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path d="M4 13 C4 7.5 7.5 4 12 4 C16.5 4 20 7.5 20 13 V17 L16 19 H8 L4 17 Z" fill={color} fillOpacity="0.22" stroke={color} strokeWidth="1.7" strokeLinejoin="round" />
        <path d="M7 11.5 H17 L15.5 14.5 H8.5 Z" fill={color} />
      </svg>
    );
  }
  if (slot === 'vest') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path d="M7 3 L9.5 3 L10.5 6 H13.5 L14.5 3 L17 3 L20 7.5 L18 11 V20 H6 V11 L4 7.5 Z" fill={color} fillOpacity="0.22" stroke={color} strokeWidth="1.7" strokeLinejoin="round" />
        <rect x="8.5" y="10" width="7" height="6" rx="1" stroke={color} strokeWidth="1.3" fill="none" />
      </svg>
    );
  }
  if (slot === 'pants') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path d="M6 3 H18 L19 20 H13.8 L12 11 L10.2 20 H5 Z" fill={color} fillOpacity="0.22" stroke={color} strokeWidth="1.7" strokeLinejoin="round" />
        <line x1="6" y1="7" x2="18" y2="7" stroke={color} strokeWidth="1.3" />
      </svg>
    );
  }
  if (slot === 'gloves') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path d="M7 12 V6.5 A1.2 1.2 0 0 1 9.4 6.5 V10 H10.2 V4.8 A1.2 1.2 0 0 1 12.6 4.8 V10 H13.4 V5.6 A1.2 1.2 0 0 1 15.8 5.6 V10.5 H16.5 V8.2 A1.1 1.1 0 0 1 18.7 8.2 V15.5 L16 20 H8 L6 15 Z" fill={color} fillOpacity="0.22" stroke={color} strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M7 4 H13 V13.5 L19 15.5 V19.5 H6.5 V14 Z" fill={color} fillOpacity="0.22" stroke={color} strokeWidth="1.7" strokeLinejoin="round" />
      <line x1="6.5" y1="17" x2="19" y2="17" stroke={color} strokeWidth="1.4" />
    </svg>
  );
}

export function SciFiSetBadgeIcon({
  setId,
  className = 'w-4 h-4',
}: {
  setId: EquipmentSetId;
  className?: string;
}) {
  if (setId === 'assault') {
    return (
      <svg viewBox="0 0 20 20" className={className} aria-hidden="true">
        <polygon points="10,2 17,6 15,15 10,18.5 5,15 3,6" fill="#451A03" stroke="#F59E0B" strokeWidth="1.5" />
        <path d="M6.5 11.5 L10 7.5 L13.5 11.5" fill="none" stroke="#FBBF24" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M7.5 14.2 L10 11.2 L12.5 14.2" fill="none" stroke="#F59E0B" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (setId === 'recon') {
    return (
      <svg viewBox="0 0 20 20" className={className} aria-hidden="true">
        <polygon points="10,2 17,6 15,15 10,18.5 5,15 3,6" fill="#082F49" stroke="#38BDF8" strokeWidth="1.5" />
        <circle cx="10" cy="10" r="3.5" fill="none" stroke="#7DD3FC" strokeWidth="1.4" />
        <circle cx="10" cy="10" r="1.3" fill="#E0F2FE" />
      </svg>
    );
  }
  if (setId === 'heavy') {
    return (
      <svg viewBox="0 0 20 20" className={className} aria-hidden="true">
        <polygon points="10,2 17,5.5 15.5,14.5 10,18.5 4.5,14.5 3,5.5" fill="#1A2E05" stroke="#84CC16" strokeWidth="1.5" />
        <rect x="7" y="7" width="6" height="6" rx="1" fill="#65A30D" stroke="#090D14" strokeWidth="1" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 20 20" className={className} aria-hidden="true">
      <polygon points="10,2 17,6 15,15 10,18.5 5,15 3,6" fill="#1E293B" stroke="#94A3B8" strokeWidth="1.5" />
      <line x1="7" y1="10" x2="13" y2="10" stroke="#CBD5E1" strokeWidth="1.8" />
    </svg>
  );
}

export type StatIconKind =
  | 'health'
  | 'armor'
  | 'damage'
  | 'fireRate'
  | 'moveSpeed'
  | 'reload'
  | 'accuracy'
  | 'crit'
  | 'magazine'
  | 'range'
  | 'power'
  | 'weaponPower'
  | 'equipPower'
  | 'defensePower'
  | 'strikePower';

export function SciFiStatIcon({
  stat,
  className = 'w-4 h-4',
}: {
  stat: StatIconKind;
  className?: string;
}) {
  if (stat === 'health') return <HeartPulse className={`${className} text-emerald-400`} />;
  if (stat === 'armor') return <Shield className={`${className} text-sky-400`} />;
  if (stat === 'damage') return <Sword className={`${className} text-amber-400`} />;
  if (stat === 'fireRate') return <Flame className={`${className} text-orange-400`} />;
  if (stat === 'moveSpeed') return <Gauge className={`${className} text-teal-300`} />;
  if (stat === 'reload') return <RefreshCw className={`${className} text-sky-300`} />;
  if (stat === 'accuracy') return <Crosshair className={`${className} text-cyan-300`} />;
  if (stat === 'crit') return <Target className={`${className} text-rose-400`} />;
  if (stat === 'magazine') return <BatteryCharging className={`${className} text-amber-300`} />;
  if (stat === 'range') return <Eye className={`${className} text-indigo-300`} />;
  if (stat === 'weaponPower') return <Crosshair className={`${className} text-amber-400`} />;
  if (stat === 'equipPower') return <Layers className={`${className} text-sky-400`} />;
  if (stat === 'defensePower') return <ShieldPlus className={`${className} text-emerald-400`} />;
  if (stat === 'strikePower') return <Zap className={`${className} text-amber-300`} />;
  return <Zap className={`${className} text-sky-400`} />;
}

export function SciFiKeyIcon({
  keyType,
  className = 'w-6 h-6',
}: {
  keyType: KeyType;
  className?: string;
}) {
  const palette: Record<KeyType, { body: string; accent: string; rim: string }> = {
    shelter: { body: '#92400E', accent: '#F59E0B', rim: '#FDE68A' },
    weapon_storage: { body: '#475569', accent: '#CBD5E1', rim: '#F8FAFC' },
    vault: { body: '#B45309', accent: '#FBBF24', rim: '#FEF3C7' },
    classified: { body: '#312E81', accent: '#38BDF8', rim: '#E0F2FE' },
  };
  const c = palette[keyType];
  return (
    <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
      <polygon points="8,4 13,4 16,9 13,14 8,14 5,9" fill={c.body} stroke={c.rim} strokeWidth="1.6" />
      <circle cx="10.5" cy="9" r="2" fill={c.accent} />
      <rect x="14.5" y="7.8" width="10" height="2.6" rx="1" fill={c.accent} stroke="#090D14" strokeWidth="1" />
      <rect x="19" y="10.4" width="2" height="3.2" fill={c.rim} />
      <rect x="22" y="10.4" width="2" height="4.2" fill={c.rim} />
    </svg>
  );
}

export function SciFiUpgradeModIcon({
  modKey,
  className = 'w-4 h-4',
}: {
  modKey: WeaponUpgradeKey;
  className?: string;
}) {
  if (modKey === 'damage') return <Sword className={`${className} text-amber-400`} />;
  if (modKey === 'fireRate') return <Flame className={`${className} text-orange-400`} />;
  if (modKey === 'magazine') return <BatteryCharging className={`${className} text-emerald-400`} />;
  if (modKey === 'reloadSpeed') return <RefreshCw className={`${className} text-sky-300`} />;
  if (modKey === 'accuracy') return <Crosshair className={`${className} text-cyan-300`} />;
  return <Sparkles className={`${className} text-amber-300`} />;
}

export function SciFiMissionMetricIcon({
  metric,
  className = 'w-5 h-5',
}: {
  metric: MissionMetric;
  className?: string;
}) {
  if (metric === 'kills') return <Skull className={`${className} text-rose-400`} />;
  if (metric === 'elites_killed') return <Crown className={`${className} text-amber-400`} />;
  if (metric === 'bosses_killed') return <ShieldAlert className={`${className} text-rose-500`} />;
  if (metric === 'stages_completed') return <TrendingUp className={`${className} text-emerald-400`} />;
  if (metric === 'coins_earned') return <Coins className={`${className} text-amber-400`} />;
  if (metric === 'ruins_opened') return <KeyRound className={`${className} text-amber-300`} />;
  return <Wrench className={`${className} text-sky-400`} />;
}

export function SciFiTempUpgradeIcon({
  id,
  className = 'w-6 h-6',
}: {
  id: string;
  className?: string;
}) {
  if (id === 'tmp_hollow_point') return <Sword className={`${className} text-amber-400`} />;
  if (id === 'tmp_rapid_bolt') return <Flame className={`${className} text-orange-400`} />;
  if (id === 'tmp_field_triage') return <HeartPulse className={`${className} text-emerald-400`} />;
  if (id === 'tmp_sleight_of_hand') return <RefreshCw className={`${className} text-sky-400`} />;
  if (id === 'tmp_sprint_serums') return <Gauge className={`${className} text-teal-300`} />;
  if (id === 'tmp_reactive_plates') return <Shield className={`${className} text-sky-300`} />;
  return <Crosshair className={`${className} text-rose-400`} />;
}

export function SciFiAbilityIcon({ id, className = 'w-4 h-4' }: { id: AbilityId; className?: string }) {
  if (id === 'grenade') return <Flame className={className} />;
  if (id === 'medkit') return <HeartPulse className={className} />;
  if (id === 'drone') return <Cpu className={className} />;
  if (id === 'airstrike') return <Radiation className={className} />;
  return <Activity className={className} />;
}

export function SciFiBiomeIcon({ biome, className = 'w-4 h-4' }: { biome: BiomeType; className?: string }) {
  if (biome === 'forest') return <Trees className={className} />;
  if (biome === 'city') return <Building2 className={className} />;
  if (biome === 'base') return <Radio className={className} />;
  if (biome === 'industrial') return <Flame className={className} />;
  if (biome === 'desert') return <Mountain className={className} />;
  return <Radiation className={className} />;
}

export function SciFiObjectiveIcon({
  objectiveType,
  className = 'w-4 h-4',
}: {
  objectiveType: StageConfig['objectiveType'];
  className?: string;
}) {
  if (objectiveType === 'speed_assault') return <Timer className={className} />;
  if (objectiveType === 'elite_hunt') return <Skull className={className} />;
  if (objectiveType === 'siege_defense') return <ShieldAlert className={className} />;
  if (objectiveType === 'elimination') return <Crosshair className={className} />;
  return <Award className={className} />;
}

export function SciFiCrateIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return <PackageOpen className={className} />;
}
