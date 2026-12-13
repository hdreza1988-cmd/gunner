import {
  Activity,
  Award,
  Building2,
  Cpu,
  Crosshair,
  Flame,
  HeartPulse,
  Mountain,
  Radiation,
  Radio,
  ShieldAlert,
  Skull,
  Timer,
  Trees,
} from 'lucide-react';
import { AbilityId, BiomeType, StageConfig } from '../types/game';

export function SciFiCoinIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="#F59E0B" stroke="#07101F" strokeWidth="2" />
      <circle cx="12" cy="12" r="6.5" fill="#FDE047" stroke="#92400E" strokeWidth="1.2" />
      <path d="M12 7.5 L14.5 12 L12 16.5 L9.5 12 Z" fill="#FFFBEB" />
    </svg>
  );
}

export function SciFiGemIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <polygon points="12,2 21,9 12,22 3,9" fill="#06B6D4" stroke="#07101F" strokeWidth="2" strokeLinejoin="round" />
      <polygon points="12,2 17,9 12,22 7,9" fill="#67E8F9" />
      <polygon points="12,2 17,9 12,11 7,9" fill="#ECFEFF" />
    </svg>
  );
}

export function SciFiCrestIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <polygon points="16,2 29,8 26,22 16,30 6,22 3,8" fill="#0F172A" stroke="#22D3EE" strokeWidth="2.2" />
      <polygon points="16,6 24,10 22,20 16,25 10,20 8,10" fill="#1D4ED8" stroke="#07101F" strokeWidth="1.5" />
      <circle cx="16" cy="15" r="4.5" fill="#34D399" stroke="#07101F" strokeWidth="1.5" />
      <circle cx="15" cy="14" r="1.5" fill="#FFFFFF" />
    </svg>
  );
}

/** Pure text-free Xeno Commander heraldic emblem for the Title Screen centerpiece. */
export function SciFiEmblem({ className = 'w-32 h-32' }: { className?: string }) {
  return (
    <svg viewBox="0 0 180 120" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="xsEmblemCore" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#22D3EE" />
          <stop offset="55%" stopColor="#1D4ED8" />
          <stop offset="100%" stopColor="#7C3AED" />
        </linearGradient>
        <linearGradient id="xsEmblemWing" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#0F172A" />
          <stop offset="100%" stopColor="#1E3A8A" />
        </linearGradient>
      </defs>
      {/* Swept twin stabilizer wings */}
      <polygon points="16,48 64,34 54,60 24,62" fill="url(#xsEmblemWing)" stroke="#22D3EE" strokeWidth="2.5" strokeLinejoin="round" />
      <polygon points="164,48 116,34 126,60 156,62" fill="url(#xsEmblemWing)" stroke="#22D3EE" strokeWidth="2.5" strokeLinejoin="round" />
      <polygon points="28,70 58,64 52,82 34,82" fill="#0F172A" stroke="#34D399" strokeWidth="2" strokeLinejoin="round" />
      <polygon points="152,70 122,64 128,82 146,82" fill="#0F172A" stroke="#34D399" strokeWidth="2" strokeLinejoin="round" />

      {/* Outer armored shield */}
      <polygon points="90,8 124,26 116,84 90,112 64,84 56,26" fill="#091326" stroke="#22D3EE" strokeWidth="3" strokeLinejoin="round" />
      <polygon points="90,16 115,31 108,79 90,102 72,79 65,31" fill="url(#xsEmblemCore)" stroke="#07101F" strokeWidth="2" />

      {/* Visor brow & alien power core */}
      <polygon points="72,42 90,34 108,42 102,52 90,46 78,52" fill="#67E8F9" stroke="#07101F" strokeWidth="2" />
      <circle cx="90" cy="68" r="14" fill="#07101F" stroke="#34D399" strokeWidth="2.5" />
      <circle cx="90" cy="68" r="8" fill="#34D399" />
      <circle cx="87" cy="65" r="2.8" fill="#ECFEFF" />
    </svg>
  );
}

/** Distinct vector silhouette for each of the 7 weapons (text-free). */
export function SciFiWeaponIcon({ weaponId, className = 'w-6 h-4' }: { weaponId: string; className?: string }) {
  if (weaponId === 'm9_service') {
    return (
      <svg viewBox="0 0 36 20" className={className} aria-hidden="true">
        <path d="M5 6 H28 V10 H16 L13 18 H8 L10 10 H5 Z" fill="#CBD5E1" stroke="#07101F" strokeWidth="1.8" strokeLinejoin="round" />
        <rect x="20" y="7" width="8" height="2" fill="#22D3EE" />
      </svg>
    );
  }
  if (weaponId === 'vx9_vector') {
    return (
      <svg viewBox="0 0 36 20" className={className} aria-hidden="true">
        <path d="M3 7 H27 V11 H22 L20 18 H16 L18 11 H11 L9 17 H5 L7 11 H3 Z" fill="#94A3B8" stroke="#07101F" strokeWidth="1.6" strokeLinejoin="round" />
        <rect x="27" y="8" width="6" height="2.2" fill="#67E8F9" />
        <rect x="13" y="4.5" width="7" height="2.5" fill="#34D399" />
      </svg>
    );
  }
  if (weaponId === 'sg12_breacher') {
    return (
      <svg viewBox="0 0 36 20" className={className} aria-hidden="true">
        <path d="M2 10 L9 8 H32 V11 H16 L10 15 H3 Z" fill="#E2E8F0" stroke="#07101F" strokeWidth="1.6" strokeLinejoin="round" />
        <rect x="16" y="11" width="10" height="3" rx="1" fill="#F59E0B" stroke="#07101F" strokeWidth="1" />
      </svg>
    );
  }
  if (weaponId === 'arc7_railcarbine') {
    return (
      <svg viewBox="0 0 36 20" className={className} aria-hidden="true">
        <rect x="3" y="7.5" width="30" height="3.2" rx="1" fill="#22D3EE" stroke="#07101F" strokeWidth="1.4" />
        <path d="M3 10.5 H22 L19 16 H14 L15 12 H9 L7 16 H3 Z" fill="#334155" stroke="#07101F" strokeWidth="1.4" />
        <rect x="11" y="4.5" width="9" height="2.5" rx="1" fill="#A78BFA" />
      </svg>
    );
  }
  if (weaponId === 'saw240_titan') {
    return (
      <svg viewBox="0 0 36 20" className={className} aria-hidden="true">
        <path d="M2 8 H26 V13 H10 L5 16 H2 Z" fill="#64748B" stroke="#07101F" strokeWidth="1.6" strokeLinejoin="round" />
        <rect x="12" y="12.5" width="8" height="5.5" rx="1" fill="#F59E0B" stroke="#07101F" strokeWidth="1.2" />
        <rect x="26" y="9" width="8" height="2.5" fill="#FDE047" />
      </svg>
    );
  }
  if (weaponId === 'mk18_carbine') {
    return (
      <svg viewBox="0 0 36 20" className={className} aria-hidden="true">
        <path d="M2 8 H31 V11 H18 L16 17 H12 L13 11 H8 L5 15 H2 Z" fill="#475569" stroke="#07101F" strokeWidth="1.5" strokeLinejoin="round" />
        <rect x="12" y="4.5" width="9" height="2.6" rx="1" fill="#38BDF8" />
        <rect x="29" y="8.2" width="5" height="2.4" fill="#A78BFA" />
      </svg>
    );
  }
  // m41_pulse default assault rifle
  return (
    <svg viewBox="0 0 36 20" className={className} aria-hidden="true">
      <path d="M2 8 H29 V11 H18 L16 17 H12 L13 11 H8 L5 15 H2 Z" fill="#38BDF8" stroke="#07101F" strokeWidth="1.5" strokeLinejoin="round" />
      <rect x="12" y="5" width="8" height="2.4" rx="1" fill="#E0F2FE" />
      <rect x="29" y="8.5" width="5" height="2" fill="#ECFEFF" />
    </svg>
  );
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
