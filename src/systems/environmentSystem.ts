import { BiomeType, ObstacleKind, SeasonEnvironmentType, WeatherType } from '../types/game';

export type BuildingDoorVisualState = 'closed' | 'half' | 'open';

export function getSeasonalGroundKey(biome: BiomeType, season: SeasonEnvironmentType): string {
  return `tex_ground_${biome}_${season}`;
}

export function getSeasonalObstacleKey(kind: Exclude<ObstacleKind, 'building_solid'>, season: SeasonEnvironmentType): string {
  return `tex_obs_${kind}_${season}`;
}

export function getSeasonalBuildingKey(doorState: BuildingDoorVisualState, season: SeasonEnvironmentType): string {
  return `tex_building_${doorState}_${season}`;
}

export const SEASON_ENVIRONMENTS: readonly SeasonEnvironmentType[] = [
  'spring',
  'summer',
  'autumn',
  'winter_snow',
  'heavy_rain',
  'dense_fog',
] as const;

export interface EnvironmentProfile {
  id: SeasonEnvironmentType;
  groundTint: number;
  foliageTint: number;
  structureTint: number;
  ambientOverlayColor: number;
  ambientOverlayAlpha: number;
  snowAccumulation: number; // 0..1 snow caps & frost
  wetnessSheen: number; // 0..1 wet puddles & sheen
  playerSightScale: number; // 0..1 targeting & FOV multiplier
  enemyDetectionScale: number; // 0..1 enemy detection & attack visibility
  particleKind: 'petals' | 'pollen' | 'leaves' | 'snow' | 'rain' | 'fog';
  fogDensity: number; // 0..1 radial vignette / fog mask strength
  blizzardWindFactor: number;
}

export const ENVIRONMENT_PROFILES: Record<SeasonEnvironmentType, EnvironmentProfile> = {
  spring: {
    id: 'spring',
    groundTint: 0xecfdf5,
    foliageTint: 0xd9f99d,
    structureTint: 0xf8fafc,
    ambientOverlayColor: 0x34d399,
    ambientOverlayAlpha: 0.05,
    snowAccumulation: 0,
    wetnessSheen: 0.12,
    playerSightScale: 1.0,
    enemyDetectionScale: 1.0,
    particleKind: 'petals',
    fogDensity: 0,
    blizzardWindFactor: 0.25,
  },
  summer: {
    id: 'summer',
    groundTint: 0xfef3c7,
    foliageTint: 0xfde68a,
    structureTint: 0xfffbeb,
    ambientOverlayColor: 0xf59e0b,
    ambientOverlayAlpha: 0.06,
    snowAccumulation: 0,
    wetnessSheen: 0,
    playerSightScale: 1.05,
    enemyDetectionScale: 1.02,
    particleKind: 'pollen',
    fogDensity: 0,
    blizzardWindFactor: 0.15,
  },
  autumn: {
    id: 'autumn',
    groundTint: 0xfed7aa,
    foliageTint: 0xfdba74,
    structureTint: 0xf1f5f9,
    ambientOverlayColor: 0xea580c,
    ambientOverlayAlpha: 0.07,
    snowAccumulation: 0,
    wetnessSheen: 0.15,
    playerSightScale: 0.96,
    enemyDetectionScale: 0.96,
    particleKind: 'leaves',
    fogDensity: 0.05,
    blizzardWindFactor: 0.55,
  },
  winter_snow: {
    id: 'winter_snow',
    groundTint: 0xcbd5e1,
    foliageTint: 0xe2e8f0,
    structureTint: 0xdbeafe,
    ambientOverlayColor: 0x0f172a,
    ambientOverlayAlpha: 0.16,
    snowAccumulation: 0.92,
    wetnessSheen: 0,
    playerSightScale: 0.72,
    enemyDetectionScale: 0.68,
    particleKind: 'snow',
    fogDensity: 0.52,
    blizzardWindFactor: 1.35,
  },
  heavy_rain: {
    id: 'heavy_rain',
    groundTint: 0x94a3b8,
    foliageTint: 0x64748b,
    structureTint: 0x94a3b8,
    ambientOverlayColor: 0x082f49,
    ambientOverlayAlpha: 0.22,
    snowAccumulation: 0,
    wetnessSheen: 0.95,
    playerSightScale: 0.86,
    enemyDetectionScale: 0.84,
    particleKind: 'rain',
    fogDensity: 0.18,
    blizzardWindFactor: 1.15,
  },
  dense_fog: {
    id: 'dense_fog',
    groundTint: 0x94a3b8,
    foliageTint: 0xa3b3c6,
    structureTint: 0xcbd5e1,
    ambientOverlayColor: 0x475569,
    ambientOverlayAlpha: 0.28,
    snowAccumulation: 0,
    wetnessSheen: 0.22,
    playerSightScale: 0.54,
    enemyDetectionScale: 0.48,
    particleKind: 'fog',
    fogDensity: 0.88,
    blizzardWindFactor: 0.3,
  },
};

export function normalizeSeasonEnvironment(weather: WeatherType | undefined): SeasonEnvironmentType {
  if (
    weather === 'spring' ||
    weather === 'summer' ||
    weather === 'autumn' ||
    weather === 'winter_snow' ||
    weather === 'heavy_rain' ||
    weather === 'dense_fog'
  ) {
    return weather;
  }
  if (weather === 'snow') return 'winter_snow';
  if (weather === 'rain' || weather === 'storm') return 'heavy_rain';
  if (weather === 'fog' || weather === 'night') return 'dense_fog';
  if (weather === 'sandstorm') return 'autumn';
  return 'spring';
}

export function getEnvironmentProfile(weather: WeatherType | undefined): EnvironmentProfile {
  return ENVIRONMENT_PROFILES[normalizeSeasonEnvironment(weather)];
}

/**
 * Controlled Random Wave Selector:
 * - Never picks the exact same environment on two consecutive waves (w[i] !== w[i-1])
 * - Prevents A -> B -> A oscillation loops (w[i] !== w[i-2])
 * - Applies slight weight boost to under-visited environments while remaining non-deterministic
 */
export function selectNextWaveEnvironment(
  history: SeasonEnvironmentType[],
  preferredPool?: SeasonEnvironmentType[],
  rng: () => number = Math.random
): SeasonEnvironmentType {
  const last1 = history.length >= 1 ? history[history.length - 1] : null;
  const last2 = history.length >= 2 ? history[history.length - 2] : null;

  // Exclude both last1 and last2 so neither consecutive repeats nor A->B->A loops occur
  let candidates = SEASON_ENVIRONMENTS.filter((env) => env !== last1 && env !== last2);
  if (candidates.length === 0) {
    candidates = SEASON_ENVIRONMENTS.filter((env) => env !== last1);
  }

  // Count recent occurrences to keep rotation balanced across all 6 seasons/weather
  const counts = new Map<SeasonEnvironmentType, number>();
  for (const env of SEASON_ENVIRONMENTS) counts.set(env, 0);
  for (const past of history) {
    counts.set(past, (counts.get(past) ?? 0) + 1);
  }

  const preferredSet = new Set(preferredPool ?? []);
  const weighted = candidates.map((env) => {
    const count = counts.get(env) ?? 0;
    const baseWeight = 1 / (1 + count * 0.65);
    const regionBias = preferredSet.has(env) ? 1.25 : 1.0;
    return { env, weight: baseWeight * regionBias };
  });

  const total = weighted.reduce((acc, item) => acc + item.weight, 0);
  let roll = rng() * total;
  for (const item of weighted) {
    roll -= item.weight;
    if (roll <= 0) return item.env;
  }
  return weighted[weighted.length - 1].env;
}
