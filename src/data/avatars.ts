export interface AvatarOption {
  id: string;
  src: string;
  accentColor: string;
}

export const DEFAULT_AVATAR_ID = 'alien_scout';

export const AVATAR_CATALOG: AvatarOption[] = [
  {
    id: 'alien_scout',
    src: '/assets/scifi/avatars/op_vanguard.jpg',
    accentColor: '#38BDF8',
  },
  {
    id: 'nova_alien',
    src: '/assets/scifi/avatars/op_recon.jpg',
    accentColor: '#A3E635',
  },
  {
    id: 'cyborg_alien',
    src: '/assets/scifi/avatars/op_heavy.jpg',
    accentColor: '#F59E0B',
  },
  {
    id: 'crimson_alien',
    src: '/assets/scifi/avatars/op_medic.jpg',
    accentColor: '#22D3EE',
  },
  {
    id: 'astro_cat',
    src: '/assets/scifi/avatars/op_commander.jpg',
    accentColor: '#94A3B8',
  },
  {
    id: 'omega_bot',
    src: '/assets/scifi/avatars/op_sentinel.jpg',
    accentColor: '#F97316',
  },
];

export function isValidAvatarId(id?: string | null): boolean {
  if (!id) return false;
  return AVATAR_CATALOG.some((a) => a.id === id);
}

export function getAvatarOption(id?: string | null): AvatarOption {
  return AVATAR_CATALOG.find((a) => a.id === id) ?? AVATAR_CATALOG[0];
}
