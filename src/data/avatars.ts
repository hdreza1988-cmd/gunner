export interface AvatarOption {
  id: string;
  src: string;
  accentColor: string;
}

export const DEFAULT_AVATAR_ID = 'alien_scout';

export const AVATAR_CATALOG: AvatarOption[] = [
  {
    id: 'alien_scout',
    src: '/src/assets/images/hero_commander_art_1797182768129.jpg',
    accentColor: '#22D3EE',
  },
  {
    id: 'nova_alien',
    src: '/src/assets/images/avatar_nova_alien_1797090959916.jpg',
    accentColor: '#A78BFA',
  },
  {
    id: 'cyborg_alien',
    src: '/src/assets/images/avatar_cyborg_alien_1797090957541.jpg',
    accentColor: '#F59E0B',
  },
  {
    id: 'crimson_alien',
    src: '/src/assets/images/avatar_crimson_alien_1797090960800.jpg',
    accentColor: '#34D399',
  },
  {
    id: 'astro_cat',
    src: '/src/assets/images/avatar_astro_cat_1797090960088.jpg',
    accentColor: '#38BDF8',
  },
  {
    id: 'omega_bot',
    src: '/src/assets/images/avatar_omega_bot_1797090959212.jpg',
    accentColor: '#60A5FA',
  },
];

export function isValidAvatarId(id?: string | null): boolean {
  if (!id) return false;
  return AVATAR_CATALOG.some((a) => a.id === id);
}

export function getAvatarOption(id?: string | null): AvatarOption {
  return AVATAR_CATALOG.find((a) => a.id === id) ?? AVATAR_CATALOG[0];
}
