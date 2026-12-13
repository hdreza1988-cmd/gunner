import {
  CampaignRegionConfig,
  LevelLayoutVariant,
  SeasonEnvironmentType,
  StageConfig,
} from '../types/game';

export const LEVELS_PER_REGION = 12;

export const CAMPAIGN_REGIONS: CampaignRegionConfig[] = [
  {
    id: 'region_canopy',
    index: 0,
    biome: 'forest',
    accentColor: '#34d399',
    startStage: 1,
    endStage: 12,
    unlockRequirementStage: 0,
    bossId: 'boss_juggernaut',
    preferredEnvironments: ['spring', 'summer', 'heavy_rain'],
  },
  {
    id: 'region_neon_ruins',
    index: 1,
    biome: 'city',
    accentColor: '#22d3ee',
    startStage: 13,
    endStage: 24,
    unlockRequirementStage: 12,
    bossId: 'boss_phantom',
    preferredEnvironments: ['heavy_rain', 'dense_fog', 'autumn'],
  },
  {
    id: 'region_star_outpost',
    index: 2,
    biome: 'base',
    accentColor: '#38bdf8',
    startStage: 25,
    endStage: 36,
    unlockRequirementStage: 24,
    bossId: 'boss_juggernaut',
    preferredEnvironments: ['winter_snow', 'dense_fog', 'spring'],
  },
  {
    id: 'region_plasma_reactor',
    index: 3,
    biome: 'industrial',
    accentColor: '#f59e0b',
    startStage: 37,
    endStage: 48,
    unlockRequirementStage: 36,
    bossId: 'boss_dreadnought',
    preferredEnvironments: ['heavy_rain', 'summer', 'dense_fog'],
  },
  {
    id: 'region_crimson_wastes',
    index: 4,
    biome: 'desert',
    accentColor: '#fb7185',
    startStage: 49,
    endStage: 60,
    unlockRequirementStage: 48,
    bossId: 'boss_phantom',
    preferredEnvironments: ['summer', 'autumn', 'dense_fog'],
  },
  {
    id: 'region_omega_core',
    index: 5,
    biome: 'restricted',
    accentColor: '#a78bfa',
    startStage: 61,
    endStage: 72,
    unlockRequirementStage: 60,
    bossId: 'boss_dreadnought',
    preferredEnvironments: ['winter_snow', 'heavy_rain', 'dense_fog'],
  },
];

const LAYOUT_VARIANTS: LevelLayoutVariant[] = [
  'open_frontier',
  'corridor_gauntlet',
  'outpost_cluster',
  'ruin_sector',
];

const OBJECTIVES: StageConfig['objectiveType'][] = [
  'elimination',
  'speed_assault',
  'elite_hunt',
  'siege_defense',
];

const INITIAL_SEASONS: SeasonEnvironmentType[] = [
  'spring',
  'summer',
  'autumn',
  'winter_snow',
  'heavy_rain',
  'dense_fog',
];

export function getRegionForStage(stageNumber: number): CampaignRegionConfig {
  const safeStage = Math.max(1, Math.floor(stageNumber));
  const regionIdx = Math.floor((safeStage - 1) / LEVELS_PER_REGION) % CAMPAIGN_REGIONS.length;
  return CAMPAIGN_REGIONS[regionIdx];
}

export function isRegionUnlocked(region: CampaignRegionConfig, highestCompletedStage: number): boolean {
  return highestCompletedStage >= region.unlockRequirementStage;
}

export function isStageUnlocked(stageNumber: number, highestCompletedStage: number): boolean {
  return stageNumber <= highestCompletedStage + 1;
}

export function buildCampaignStageConfig(stageNumber: number): StageConfig {
  const safeStage = Math.max(1, Math.floor(stageNumber));
  const region = getRegionForStage(safeStage);
  const levelInRegion = ((safeStage - 1) % LEVELS_PER_REGION) + 1;
  const galaxyCycle = Math.floor((safeStage - 1) / (CAMPAIGN_REGIONS.length * LEVELS_PER_REGION));

  const layoutVariant = LAYOUT_VARIANTS[(safeStage - 1) % LAYOUT_VARIANTS.length];
  const objectiveType = OBJECTIVES[(safeStage - 1) % OBJECTIVES.length];

  // Vary spawn origin across levels so each mission begins in a distinct map coordinate sector
  const spawnRing = ((safeStage - 1) % 5) * 140;
  const spawnAngle = ((safeStage - 1) * 2.39996); // golden angle spread
  const spawnOffset =
    safeStage === 1
      ? { x: 0, y: 0 }
      : {
          x: Math.round(Math.cos(spawnAngle) * spawnRing),
          y: Math.round(Math.sin(spawnAngle) * spawnRing),
        };

  // Starting weather varies cleanly across regions & levels
  const weather =
    safeStage === 1
      ? 'spring'
      : region.preferredEnvironments[(levelInRegion - 1) % region.preferredEnvironments.length] ??
        INITIAL_SEASONS[(safeStage - 1) % INITIAL_SEASONS.length];

  const isRegionFinale = levelInRegion === LEVELS_PER_REGION;
  const isMidBoss = levelInRegion === 6;

  // Time limits tailored by mission length & objective
  const timeLimitSeconds =
    safeStage <= 2
      ? 330
      : isRegionFinale
        ? 540
        : objectiveType === 'speed_assault'
          ? 390
          : 450;

  const scaleCount = (base: number) =>
    Math.max(1, Math.round(base + (safeStage - 1) * 0.72 + galaxyCycle * 4));

  // Early stage gradual enemy introduction for smooth tutorial pacing
  const wave1 =
    safeStage === 1
      ? [{ enemyId: 'grunt', count: 4 }]
      : safeStage === 2
        ? [
            { enemyId: 'grunt', count: 5 },
            { enemyId: 'scout', count: 2 },
          ]
        : [
            { enemyId: 'grunt', count: scaleCount(4) },
            { enemyId: 'scout', count: scaleCount(2) },
            ...(objectiveType === 'speed_assault' ? [{ enemyId: 'scout', count: 2 }] : []),
          ];

  const wave2 =
    safeStage === 1
      ? [
          { enemyId: 'grunt', count: 5 },
          { enemyId: 'scout', count: 2 },
        ]
      : [
          { enemyId: 'grunt', count: scaleCount(4) },
          { enemyId: 'scout', count: scaleCount(2) },
          { enemyId: 'sniper_trooper', count: Math.max(1, Math.round(1 + safeStage * 0.32)) },
          ...(safeStage >= 3 ? [{ enemyId: 'heavy_trooper', count: Math.max(1, Math.floor(safeStage * 0.35)) }] : []),
        ];

  const wave3 =
    safeStage === 1
      ? [
          { enemyId: 'grunt', count: 4 },
          { enemyId: 'key_carrier', count: 1 },
        ]
      : [
          { enemyId: 'grunt', count: scaleCount(4) },
          { enemyId: 'sniper_trooper', count: Math.max(1, Math.round(1 + safeStage * 0.3)) },
          ...(safeStage >= 4 ? [{ enemyId: 'grenadier', count: Math.max(1, Math.floor(safeStage * 0.28)) }] : []),
          ...(safeStage >= 2
            ? [
                {
                  enemyId: 'elite_commander',
                  count: objectiveType === 'elite_hunt' ? Math.max(2, Math.floor(safeStage * 0.3)) : Math.max(1, Math.floor((safeStage + 2) / 4)),
                },
              ]
            : []),
          { enemyId: 'key_carrier', count: 1 },
        ];

  const bossPool = ['boss_juggernaut', 'boss_phantom', 'boss_dreadnought'] as const;
  const bossId = isRegionFinale || isMidBoss ? region.bossId : bossPool[(safeStage - 1) % bossPool.length];
  const bossNameMap: Record<string, string> = {
    boss_juggernaut: 'Goliath Mutant Titan',
    boss_phantom: 'Nebula Phantom Overlord',
    boss_dreadnought: 'Dreadclaw Cyborg Overmind',
  };

  return {
    stageNumber: safeStage,
    regionId: region.id,
    regionIndex: region.index,
    levelInRegion,
    name: `${region.id} · ${levelInRegion}`,
    biome: region.biome,
    weather,
    layoutVariant,
    spawnOffset,
    objectiveType,
    timeLimitSeconds,
    waves: [
      { waveNumber: 1, enemies: wave1, spawnRadiusMin: 350, spawnRadiusMax: 510 },
      { waveNumber: 2, enemies: wave2, spawnRadiusMin: 370, spawnRadiusMax: 540 },
      { waveNumber: 3, enemies: wave3, spawnRadiusMin: 390, spawnRadiusMax: 580 },
    ],
    bossId,
    bossName: bossNameMap[bossId] ?? 'Goliath Mutant Titan',
    rewardCoins: 180 + safeStage * 75 + (isRegionFinale ? 180 : 0),
    rewardGems: isRegionFinale ? 20 + safeStage : safeStage % 2 === 0 ? 10 + Math.floor(safeStage * 0.8) : 6 + Math.floor(safeStage * 0.5),
    rewardScore: 600 + safeStage * 280,
    recommendedPower: 140 + (safeStage - 1) * 75,
  };
}
