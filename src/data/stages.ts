import { BiomeType, StageConfig, WeatherType } from '../types/game';

const STAGE_BIOME_CYCLE: Array<{ biome: BiomeType; weather: WeatherType; title: string; bossId: string; bossName: string }> = [
  { biome: 'forest', weather: 'rain', title: 'Operation Pine Watch', bossId: 'boss_juggernaut', bossName: 'Iron Juggernaut MK-IV' },
  { biome: 'city', weather: 'fog', title: 'Operation Shattered Avenue', bossId: 'boss_phantom', bossName: 'Commander Spectre-9' },
  { biome: 'base', weather: 'night', title: 'Operation Blackout Garrison', bossId: 'boss_juggernaut', bossName: 'Iron Juggernaut MK-IV' },
  { biome: 'industrial', weather: 'storm', title: 'Operation Iron Foundry', bossId: 'boss_dreadnought', bossName: 'Siege Dreadnought Alpha' },
  { biome: 'desert', weather: 'sandstorm', title: 'Operation Red Dune', bossId: 'boss_phantom', bossName: 'Commander Spectre-9' },
  { biome: 'restricted', weather: 'snow', title: 'Operation Omega Perimeter', bossId: 'boss_dreadnought', bossName: 'Siege Dreadnought Alpha' },
];

export function getStageConfig(stageNumber: number): StageConfig {
  const cycleIdx = (stageNumber - 1) % STAGE_BIOME_CYCLE.length;
  const preset = STAGE_BIOME_CYCLE[cycleIdx];
  const tier = Math.floor((stageNumber - 1) / STAGE_BIOME_CYCLE.length);

  // Suggested time limits: early 5.5m, standard 7-8m, difficult ~8m, special boss 8-10m
  const timeLimitSeconds =
    stageNumber <= 2
      ? 330
      : stageNumber <= 5
        ? 450
        : stageNumber % 6 === 0
          ? 540
          : 480;

  const scaleCount = (base: number) => Math.max(1, Math.round(base + (stageNumber - 1) * 1.2 + tier * 3));

  const wave1 = [
    { enemyId: 'grunt', count: scaleCount(5) },
    { enemyId: 'scout', count: scaleCount(2) },
  ];

  const wave2 = [
    { enemyId: 'grunt', count: scaleCount(5) },
    { enemyId: 'scout', count: scaleCount(3) },
    { enemyId: 'sniper_trooper', count: Math.max(2, Math.round(1 + stageNumber * 0.6)) },
    ...(stageNumber >= 2 ? [{ enemyId: 'heavy_trooper', count: Math.max(1, Math.floor(stageNumber * 0.7)) }] : []),
  ];

  const wave3 = [
    { enemyId: 'grunt', count: scaleCount(4) },
    { enemyId: 'sniper_trooper', count: Math.max(2, Math.round(2 + stageNumber * 0.5)) },
    { enemyId: 'grenadier', count: Math.max(1, Math.floor(1 + stageNumber * 0.45)) },
    { enemyId: 'elite_commander', count: Math.max(1, Math.floor((stageNumber + 1) / 2)) },
    { enemyId: 'key_carrier', count: 1 },
  ];

  return {
    stageNumber,
    name: tier > 0 ? `${preset.title} — Sector ${tier + 1}` : preset.title,
    biome: preset.biome,
    weather: preset.weather,
    timeLimitSeconds,
    waves: [
      { waveNumber: 1, enemies: wave1, spawnRadiusMin: 360, spawnRadiusMax: 520 },
      { waveNumber: 2, enemies: wave2, spawnRadiusMin: 380, spawnRadiusMax: 560 },
      { waveNumber: 3, enemies: wave3, spawnRadiusMin: 400, spawnRadiusMax: 600 },
    ],
    bossId: preset.bossId,
    bossName: preset.bossName,
    rewardCoins: 180 + stageNumber * 85,
    rewardGems: stageNumber % 2 === 0 ? 12 + stageNumber * 2 : 6 + stageNumber,
    rewardScore: 600 + stageNumber * 350,
    recommendedPower: 140 + (stageNumber - 1) * 95,
  };
}
