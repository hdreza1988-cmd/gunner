import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { CAMPAIGN_REGIONS, LEVELS_PER_REGION, buildCampaignStageConfig, isRegionUnlocked, isStageUnlocked } from '../src/data/campaign';
import { findAutoMergeGroups, instantiateEquipment, previewFusionResult } from '../src/data/equipment';
import { WEAPONS_CATALOG } from '../src/data/weapons';
import {
  ENEMY_ANIM_SPECS,
  PLAYER_ANIM_DEFS,
  resolveEnemyAnimState,
  resolvePlayerAnimState,
} from '../src/game/animationStates';
import { SUPPORTED_LANGUAGES, TRANSLATION_BUNDLES } from '../src/i18n';
import { computeAdaptiveZoom } from '../src/systems/cameraMath';
import {
  computeObstacleAvoidanceAngle,
  computePursuitSpeedMultiplier,
  findRelocationNearPlayer,
  shouldEnemyPursuePlayer,
} from '../src/systems/enemyAI';
import {
  ENVIRONMENT_PROFILES,
  SEASON_ENVIRONMENTS,
  createWeatherTransition,
  getSeasonalBuildingKey,
  getSeasonalGroundKey,
  getSeasonalObstacleKey,
  interpolateEnvironmentProfile,
  selectNextWaveEnvironment,
  stepWeatherTransition,
} from '../src/systems/environmentSystem';
import { createInitialSaveData, migrateSaveData } from '../src/systems/persistence';
import { MAX_INVENTORY_SLOTS, applyImmediateLoot, hasInventoryCapacity } from '../src/systems/rewardSettlement';
import { isTransientFirestoreError, reconcileCloudAndLocalSave } from '../src/systems/saveReconciliation';
import { hasCompletedTutorial, markTutorialCompleted } from '../src/systems/tutorialSystem';
import { generateChunk } from '../src/systems/worldGenerator';
import { BiomeType, SeasonEnvironmentType } from '../src/types/game';

function collectKeys(obj: unknown, prefix = ''): string[] {
  if (typeof obj !== 'object' || obj === null) return [prefix];
  if (Array.isArray(obj)) return [prefix];
  const out: string[] = [];
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const next = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'object' && v !== null && !Array.isArray(v)) {
      out.push(...collectKeys(v, next));
    } else {
      out.push(next);
    }
  }
  return out.sort();
}

test('all 24 global languages maintain exact translation key parity and RTL/LTR direction metadata', () => {
  const enKeys = collectKeys(TRANSLATION_BUNDLES.en);
  assert.ok(enKeys.length > 450, `Expected >450 translation keys, got ${enKeys.length}`);
  assert.equal(Object.keys(TRANSLATION_BUNDLES).length, 24);
  assert.equal(SUPPORTED_LANGUAGES.length, 24);

  const rtlLangs = new Set(['fa', 'ar', 'ur', 'he']);
  for (const [lang, bundle] of Object.entries(TRANSLATION_BUNDLES)) {
    const keys = collectKeys(bundle);
    assert.deepEqual(keys, enKeys, `Locale '${lang}' keys diverged from en`);
    assert.equal(bundle.meta.dir, rtlLangs.has(lang) ? 'rtl' : 'ltr');
  }
});

test('TitleScreen, SettingsModal, ProfileModal, OnlineModal, Weapons, and Recoil follow expected design', () => {
  assert.equal(WEAPONS_CATALOG.m9_service.magazineCapacity, 15);

  const titleSrc = fs.readFileSync(path.resolve('src/components/TitleScreen.tsx'), 'utf8');
  assert.match(titleSrc, /onOpenPanel\('profile'\)/);
  assert.match(titleSrc, /aria-orientation="vertical"/);
  assert.doesNotMatch(titleSrc, /<select/);
  assert.doesNotMatch(titleSrc, /save\.playerId/);

  const settingsSrc = fs.readFileSync(path.resolve('src/components/SettingsModal.tsx'), 'utf8');
  assert.match(settingsSrc, /tabLanguage/);
  assert.match(settingsSrc, /tabControls/);
  assert.match(settingsSrc, /tabGraphics/);
  assert.match(settingsSrc, /tabAudioData/);
  assert.match(settingsSrc, /<select/);
  assert.doesNotMatch(settingsSrc, /onUpdateCallsign/);

  const onlineSrc = fs.readFileSync(path.resolve('src/components/OnlineModal.tsx'), 'utf8');
  assert.match(onlineSrc, /fetchGlobalLeaderboard/);
  assert.match(onlineSrc, /total_power/);
  assert.match(onlineSrc, /stage_progress/);
  assert.match(onlineSrc, /attack_power/);
  assert.match(onlineSrc, /selectedPlayer/);
  assert.match(onlineSrc, /yourRankLabel/);
  assert.doesNotMatch(onlineSrc, /bestStageScore/);
  assert.doesNotMatch(onlineSrc, /totalKills/);

  const profileSrc = fs.readFileSync(path.resolve('src/components/ProfileModal.tsx'), 'utf8');
  assert.match(profileSrc, /overallPower/);
  assert.match(profileSrc, /attackPower/);
  assert.match(profileSrc, /defensePower/);
  assert.match(profileSrc, /strikePower/);
  assert.match(profileSrc, /onSignInGoogle/);

  const sceneSrc = fs.readFileSync(path.resolve('src/game/PhaserGameScene.ts'), 'utf8');
  assert.match(sceneSrc, /recoilKick/);
  assert.match(sceneSrc, /playerWeaponSprite/);
});

test('MobileControls effect depends strictly on [mode] and uses stable callback refs', () => {
  const src = fs.readFileSync(path.resolve('src/components/MobileControls.tsx'), 'utf8');
  assert.match(src, /const onMoveVectorRef = useRef\(onMoveVector\)/);
  assert.match(src, /const onFireHeldRef = useRef\(onFireHeld\)/);
  assert.match(src, /useEffect\(\(\) => \{[\s\S]*?\}, \[mode\]\);/);
  assert.match(src, /document\.visibilityState !== 'visible'/);
  assert.match(src, /releasePointerCapture/);
});

test('App passes memoized useCallback handlers to MobileControls', () => {
  const src = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
  assert.match(src, /const handleMobileMove = useCallback\(/);
  assert.match(src, /const handleTouchFire = useCallback\(/);
});

test('adaptive camera zoom scales cleanly across landscape aspect ratios and clamp bounds', () => {
  const wideDesktop = computeAdaptiveZoom(1920, 1080, 1.0);
  const mobilePhone = computeAdaptiveZoom(844, 390, 1.0);
  const ultrawide = computeAdaptiveZoom(2560, 1080, 1.0);

  assert.ok(wideDesktop >= 0.56 && wideDesktop <= 1.18);
  assert.ok(mobilePhone >= 0.56 && mobilePhone <= 1.18);
  assert.ok(ultrawide >= 0.56 && ultrawide <= 1.18);
  assert.ok(mobilePhone < wideDesktop);
  assert.equal(computeAdaptiveZoom(1920, 1080, 0.1), Number((1.18 * 0.75).toFixed(3)));
  assert.equal(computeAdaptiveZoom(1920, 1080, 5.0), Number((1.18 * 1.3).toFixed(3)));
});

test('equipment fusion upgrades 3 matching-rarity items into next tier', () => {
  const a = instantiateEquipment('assault_vest', 'Common', 1);
  const b = instantiateEquipment('assault_vest', 'Common', 1);
  const c = instantiateEquipment('assault_vest', 'Common', 2);
  const fused = previewFusionResult([a, b, c]);
  assert.ok(fused);
  assert.equal(fused.rarity, 'Uncommon');
  assert.equal(fused.level, 2);
});

test('player and enemy animation resolvers cover all 13 player states and 9 enemy states', () => {
  assert.equal(PLAYER_ANIM_DEFS.length, 13);
  assert.equal(ENEMY_ANIM_SPECS.length, 9);

  const basePlayer = {
    dead: false,
    hurtTimer: 0,
    collectLootTimer: 0,
    interactTimer: 0,
    isReloading: false,
    continuousFire: false,
    shootAnimTimer: 0,
    hasAimTarget: false,
    isMoving: false,
    speedRatio: 0,
    turnDeltaRad: 0,
    idleVarActive: false,
  };

  assert.equal(resolvePlayerAnimState(basePlayer), 'idle');
  assert.equal(resolvePlayerAnimState({ ...basePlayer, idleVarActive: true }), 'idle_var');
  assert.equal(resolvePlayerAnimState({ ...basePlayer, hasAimTarget: true }), 'aim');
  assert.equal(resolvePlayerAnimState({ ...basePlayer, isMoving: true, speedRatio: 0.4 }), 'walk');
  assert.equal(resolvePlayerAnimState({ ...basePlayer, isMoving: true, speedRatio: 0.9 }), 'run');
  assert.equal(resolvePlayerAnimState({ ...basePlayer, turnDeltaRad: 0.4 }), 'turn');
  assert.equal(resolvePlayerAnimState({ ...basePlayer, shootAnimTimer: 0.1 }), 'shoot');
  assert.equal(resolvePlayerAnimState({ ...basePlayer, continuousFire: true, shootAnimTimer: 0.1 }), 'continuous_fire');
  assert.equal(resolvePlayerAnimState({ ...basePlayer, isReloading: true }), 'reload');
  assert.equal(resolvePlayerAnimState({ ...basePlayer, interactTimer: 0.2 }), 'interact');
  assert.equal(resolvePlayerAnimState({ ...basePlayer, collectLootTimer: 0.2 }), 'collect_loot');
  assert.equal(resolvePlayerAnimState({ ...basePlayer, hurtTimer: 0.15 }), 'hurt');
  assert.equal(resolvePlayerAnimState({ ...basePlayer, dead: true }), 'death');

  const baseEnemy = {
    alive: true,
    hurtTimer: 0,
    rangedAnimTimer: 0,
    attackAnimTimer: 0,
    prepareAnimTimer: 0,
    turnDeltaRad: 0,
    isMoving: false,
    isRunning: false,
  };

  assert.equal(resolveEnemyAnimState(baseEnemy), 'idle');
  assert.equal(resolveEnemyAnimState({ ...baseEnemy, isMoving: true }), 'walk');
  assert.equal(resolveEnemyAnimState({ ...baseEnemy, isMoving: true, isRunning: true }), 'run');
  assert.equal(resolveEnemyAnimState({ ...baseEnemy, turnDeltaRad: 0.5 }), 'turn');
  assert.equal(resolveEnemyAnimState({ ...baseEnemy, prepareAnimTimer: 0.2 }), 'prepare_attack');
  assert.equal(resolveEnemyAnimState({ ...baseEnemy, attackAnimTimer: 0.2 }), 'attack');
  assert.equal(resolveEnemyAnimState({ ...baseEnemy, rangedAnimTimer: 0.2 }), 'ranged_attack');
  assert.equal(resolveEnemyAnimState({ ...baseEnemy, hurtTimer: 0.1 }), 'hurt');
  assert.equal(resolveEnemyAnimState({ ...baseEnemy, alive: false }), 'death');
});

test('wave-driven 6-season environment selector prevents consecutive repeats and A->B->A loops', () => {
  assert.equal(SEASON_ENVIRONMENTS.length, 6);

  const history: SeasonEnvironmentType[] = ['spring'];
  const seen = new Set<SeasonEnvironmentType>(history);
  for (let i = 0; i < 300; i++) {
    const next = selectNextWaveEnvironment(history);
    assert.notEqual(next, history[history.length - 1], 'Consecutive identical weather forbidden');
    if (history.length >= 2) {
      assert.notEqual(next, history[history.length - 2], 'Immediate A->B->A loop forbidden');
    }
    history.push(next);
    seen.add(next);
  }
  assert.equal(seen.size, 6, 'All 6 seasons/weather profiles must appear in rotation');

  // Verify real visibility & enemy detection gameplay impact
  assert.ok(ENVIRONMENT_PROFILES.dense_fog.playerSightScale < ENVIRONMENT_PROFILES.winter_snow.playerSightScale);
  assert.ok(ENVIRONMENT_PROFILES.winter_snow.playerSightScale < ENVIRONMENT_PROFILES.spring.playerSightScale);
  assert.ok(ENVIRONMENT_PROFILES.dense_fog.enemyDetectionScale < ENVIRONMENT_PROFILES.spring.enemyDetectionScale);
});

test('campaign progression structures 6 regions x 12 linear levels (72 total) with unlock gates', () => {
  assert.equal(CAMPAIGN_REGIONS.length, 6);
  assert.equal(LEVELS_PER_REGION, 12);
  assert.equal(CAMPAIGN_REGIONS[0].startStage, 1);
  assert.equal(CAMPAIGN_REGIONS[5].endStage, 72);

  assert.equal(isRegionUnlocked(CAMPAIGN_REGIONS[0], 0), true);
  assert.equal(isRegionUnlocked(CAMPAIGN_REGIONS[1], 11), false);
  assert.equal(isRegionUnlocked(CAMPAIGN_REGIONS[1], 12), true);
  assert.equal(isStageUnlocked(1, 0), true);
  assert.equal(isStageUnlocked(2, 0), false);
  assert.equal(isStageUnlocked(13, 12), true);

  const stage1 = buildCampaignStageConfig(1);
  const stage25 = buildCampaignStageConfig(25);
  assert.equal(stage1.regionId, 'region_canopy');
  assert.equal(stage25.regionId, 'region_star_outpost');
  assert.notDeepEqual(stage25.spawnOffset, { x: 0, y: 0 });
});

test('inventory cap (60 slots) and tutorial persistence work cleanly with backward compatibility', () => {
  const initial = createInitialSaveData();
  assert.equal(MAX_INVENTORY_SLOTS, 60);
  assert.equal(hasCompletedTutorial(initial, 'move'), false);

  const withTut = markTutorialCompleted(initial, 'move');
  assert.equal(hasCompletedTutorial(withTut, 'move'), true);

  // Backward compatibility when old saves lack completedTutorials
  const legacyRaw = { ...initial } as Record<string, unknown>;
  delete legacyRaw.completedTutorials;
  const migrated = migrateSaveData(legacyRaw);
  assert.deepEqual(migrated.completedTutorials, []);

  // Fill inventory to capacity 60 and ensure gear drops are blocked while currencies persist
  let fullSave = { ...initial };
  while (fullSave.inventory.length < MAX_INVENTORY_SLOTS) {
    fullSave.inventory = [instantiateEquipment('std_helmet', 'Common', 1), ...fullSave.inventory];
  }
  assert.equal(hasInventoryCapacity(fullSave, 1), false);
  const afterDrop = applyImmediateLoot(fullSave, {
    coins: 50,
    item: instantiateEquipment('assault_vest', 'Rare', 2),
  });
  assert.equal(afterDrop.inventory.length, MAX_INVENTORY_SLOTS);
  assert.equal(afterDrop.coins, fullSave.coins + 50);
});

test('CombatHUD enforces Health Bar numeric-only display without HP label and edge notifications', () => {
  const hudSrc = fs.readFileSync(path.resolve('src/components/CombatHUD.tsx'), 'utf8');
  assert.match(hudSrc, /\{hud\.health\} \/ \{hud\.maxHealth\}/);
  assert.doesNotMatch(hudSrc, /t\.hud\.hp/);
  assert.match(hudSrc, /notifications\.map\(/);
  assert.match(hudSrc, /aria-live="polite"/);

  const mapSrc = fs.readFileSync(path.resolve('src/components/CampaignMapModal.tsx'), 'utf8');
  assert.match(mapSrc, /CAMPAIGN_REGIONS\.map/);
  assert.match(mapSrc, /isStageUnlocked/);
});

test('reconcileCloudAndLocalSave preserves higher progression and never lets fresh guest data clobber UID saves', () => {
  const guest = createInitialSaveData();
  const cloud = {
    ...createInitialSaveData(),
    callsign: 'ApexXeno',
    highestCompletedStage: 14,
    competitiveScore: 42500,
    openedRuins: ['ruin_1', 'ruin_2'],
    ownedWeapons: {
      ...createInitialSaveData().ownedWeapons,
      vx9_vector: {
        weaponId: 'vx9_vector',
        level: 4,
        upgrades: { damage: 3, fireRate: 2, reloadSpeed: 1, magazine: 1, accuracy: 0, special: 0 },
      },
    },
    records: {
      ...createInitialSaveData().records,
      totalKills: 980,
      totalStagesCompleted: 18,
    },
    updatedAt: 1000,
  };

  // Fresh guest vs existing cloud -> must preserve cloud without overwriting
  const res1 = reconcileCloudAndLocalSave(cloud, null, guest, 'GuestUser');
  assert.equal(res1.resolved.callsign, 'ApexXeno');
  assert.equal(res1.resolved.highestCompletedStage, 14);
  assert.equal(res1.resolved.competitiveScore, 42500);
  assert.equal(res1.shouldUploadToCloud, false);

  // Offline local UID save ahead of cloud -> merges union and flags upload
  const newerLocalUid = {
    ...cloud,
    highestCompletedStage: 16,
    competitiveScore: 51000,
    openedRuins: ['ruin_2', 'ruin_3'],
    records: {
      ...cloud.records,
      totalKills: 1200,
      totalStagesCompleted: 20,
    },
    updatedAt: 2000,
  };
  const res2 = reconcileCloudAndLocalSave(cloud, newerLocalUid, guest, 'ApexXeno');
  assert.equal(res2.resolved.highestCompletedStage, 16);
  assert.equal(res2.resolved.competitiveScore, 51000);
  assert.deepEqual(res2.resolved.openedRuins.sort(), ['ruin_1', 'ruin_2', 'ruin_3']);
  assert.ok(res2.resolved.ownedWeapons.vx9_vector);
  assert.equal(res2.shouldUploadToCloud, true);

  // Cloud ahead of local UID -> still preserves higher cloud stage/score and merges distinct discoveries
  const olderLocalUid = {
    ...cloud,
    highestCompletedStage: 10,
    competitiveScore: 20000,
    openedRuins: ['ruin_local_only'],
    updatedAt: 500,
  };
  const res3 = reconcileCloudAndLocalSave(cloud, olderLocalUid, guest, 'ApexXeno');
  assert.equal(res3.resolved.highestCompletedStage, 14);
  assert.equal(res3.resolved.competitiveScore, 42500);
  assert.ok(res3.resolved.openedRuins.includes('ruin_local_only'));
  assert.equal(res3.shouldUploadToCloud, false);
});

test('isTransientFirestoreError classifies offline and unavailable errors accurately', () => {
  assert.equal(isTransientFirestoreError(new Error('Failed to get document because the client is offline.')), true);
  assert.equal(isTransientFirestoreError(Object.assign(new Error('unavailable'), { code: 'unavailable' })), true);
  assert.equal(isTransientFirestoreError(new Error('network-request-failed timeout')), true);
  assert.equal(isTransientFirestoreError(new Error('permission-denied: Missing or insufficient permissions')), false);
});

test('seasonal texture keys produce unique ground, obstacle, and building keys across all 6 seasons', () => {
  const groundKeys = new Set(SEASON_ENVIRONMENTS.map((s) => getSeasonalGroundKey('forest', s)));
  const treeKeys = new Set(SEASON_ENVIRONMENTS.map((s) => getSeasonalObstacleKey('tree', s)));
  const rockKeys = new Set(SEASON_ENVIRONMENTS.map((s) => getSeasonalObstacleKey('rock', s)));
  const buildingKeys = new Set(SEASON_ENVIRONMENTS.map((s) => getSeasonalBuildingKey('closed', s)));

  assert.equal(groundKeys.size, 6);
  assert.equal(treeKeys.size, 6);
  assert.equal(rockKeys.size, 6);
  assert.equal(buildingKeys.size, 6);
  assert.notEqual(getSeasonalBuildingKey('closed', 'winter_snow'), getSeasonalBuildingKey('open', 'winter_snow'));
});

test('worldGenerator keeps ruins sparse and preserves open movement spacing across biomes', () => {
  const biomes: BiomeType[] = ['forest', 'city', 'base', 'industrial', 'desert', 'restricted'];
  for (const biome of biomes) {
    let ruinCount = 0;
    let ruinWallCount = 0;
    let totalObstacles = 0;
    for (let cx = -3; cx <= 3; cx++) {
      for (let cy = -3; cy <= 3; cy++) {
        const chunk = generateChunk(123456, cx, cy, biome, new Set(), new Set(), new Set(), new Set());
        if (chunk.ruin) ruinCount++;
        totalObstacles += chunk.obstacles.length;
        ruinWallCount += chunk.obstacles.filter((o) => o.kind === 'ruin_wall').length;
      }
    }
    // 49 chunks checked: ruins must stay sparse (<= 6 total) and ruin walls minimal
    assert.ok(ruinCount <= 6, `Expected <= 6 ruins across 49 chunks in ${biome}, got ${ruinCount}`);
    assert.ok(ruinWallCount <= 28, `Expected <= 28 ruin_wall obstacles across 49 chunks in ${biome}, got ${ruinWallCount}`);
    assert.ok(totalObstacles / 49 <= 4.5, `Expected average <= 4.5 obstacles per chunk in ${biome}`);
  }
});

test('enemyAI maintains global player pursuit far from origin and steers cleanly around obstacles', () => {
  // Even 4500px away from player in dense fog, mission enemies, bosses, ambushers, and alerted foes never drop pursuit
  assert.equal(
    shouldEnemyPursuePlayer({
      isMissionEnemy: true,
      isBoss: false,
      hasAmbushEvent: false,
      alreadyAlerted: false,
      distanceToPlayer: 4500,
      effectiveDetectRange: 200,
    }),
    true
  );
  assert.equal(
    shouldEnemyPursuePlayer({
      isMissionEnemy: false,
      isBoss: false,
      hasAmbushEvent: false,
      alreadyAlerted: true,
      distanceToPlayer: 3200,
      effectiveDetectRange: 180,
    }),
    true
  );
  assert.ok(computePursuitSpeedMultiplier(1500, false) > 1.3);

  // Obstacle directly ahead (East at angle 0): avoidance must steer around it
  const blockingObs = [
    { id: 'obs_rock_1', x: 52, y: 0, w: 50, h: 60, kind: 'rock' as const, blocksBullets: true, tint: 0x334155 },
  ];
  const steered = computeObstacleAvoidanceAngle(0, 0, 0, 18, blockingObs, 1);
  assert.notEqual(steered, 0);

  // Relocation avoids placing enemy inside obstacle bounds
  const reloc = findRelocationNearPlayer(
    0,
    0,
    0,
    18,
    [{ id: 'obs_wh_1', x: 680, y: 0, w: 120, h: 120, kind: 'warehouse' as const, blocksBullets: true, tint: 0x334155 }],
    680
  );
  assert.ok(Math.hypot(reloc.x - 680, reloc.y - 0) > 40);
});

test('TitleScreen, CombatHUD, MobileControls, and PhaserGameScene enforce icon-only labels without world text', () => {
  const titleSrc = fs.readFileSync(path.resolve('src/components/TitleScreen.tsx'), 'utf8');
  assert.match(titleSrc, /SciFiEmblem/);
  assert.doesNotMatch(titleSrc, /t\.title\.tagline/);
  assert.doesNotMatch(titleSrc, /t\.title\.controlsHint/);
  assert.doesNotMatch(titleSrc, /t\.common\.appTitle/);

  const hudSrc = fs.readFileSync(path.resolve('src/components/CombatHUD.tsx'), 'utf8');
  assert.match(hudSrc, /SciFiWeaponIcon/);
  assert.match(hudSrc, /SciFiAbilityIcon/);
  assert.doesNotMatch(hudSrc, />\s*\{t\.tutorials\[activeTutorial\]\}\s*</);
  assert.doesNotMatch(hudSrc, /t\.common\.ready/);
  assert.doesNotMatch(hudSrc, /hud\.bossName/);

  const mobileSrc = fs.readFileSync(path.resolve('src/components/MobileControls.tsx'), 'utf8');
  assert.doesNotMatch(mobileSrc, />\s*\{t\.hud\.fireLabel\}\s*</);

  const sceneSrc = fs.readFileSync(path.resolve('src/game/PhaserGameScene.ts'), 'utf8');
  assert.doesNotMatch(sceneSrc, /this\.add\.text\(/);
  assert.match(sceneSrc, /shouldEnemyPursuePlayer/);
  assert.match(sceneSrc, /computeObstacleAvoidanceAngle/);
});

test('findAutoMergeGroups matches exact 3-of-a-kind unlocked unequipped items cleanly without duplicates', () => {
  const eqEquipped = instantiateEquipment('std_helmet', 'Common', 1);
  const eqLocked = { ...instantiateEquipment('std_helmet', 'Common', 1), locked: true };
  const c1 = instantiateEquipment('std_helmet', 'Common', 1);
  const c2 = instantiateEquipment('std_helmet', 'Common', 1);
  const c3 = instantiateEquipment('std_helmet', 'Common', 1);
  const c4 = instantiateEquipment('std_helmet', 'Common', 1);
  const r1 = instantiateEquipment('assault_vest', 'Rare', 2);
  const r2 = instantiateEquipment('assault_vest', 'Rare', 2);
  const r3 = instantiateEquipment('assault_vest', 'Rare', 2);

  const inventory = [eqEquipped, eqLocked, c1, c2, c3, c4, r1, r2, r3];
  const batches = findAutoMergeGroups(inventory, { helmet: eqEquipped.instanceId });

  assert.equal(batches.length, 2);
  // Lowest rarity first (Common before Rare)
  assert.equal(batches[0].rarity, 'Common');
  assert.equal(batches[0].preview.rarity, 'Uncommon');
  assert.equal(batches[0].costCoins, 0);
  assert.equal(batches[1].rarity, 'Rare');
  assert.equal(batches[1].preview.rarity, 'Epic');

  // Ensure neither equipped nor locked items nor duplicate instance IDs appear
  const usedIds = batches.flatMap((b) => b.itemIds);
  assert.equal(new Set(usedIds).size, 6);
  assert.equal(usedIds.includes(eqEquipped.instanceId), false);
  assert.equal(usedIds.includes(eqLocked.instanceId), false);
});

test('weather transitions ease smoothly over ~6.5s and forest chunks produce trails & vegetation details', () => {
  const wt = createWeatherTransition('summer', 'heavy_rain', 6.5);
  assert.equal(wt.active, true);
  assert.equal(wt.easedProgress, 0);

  const mid = stepWeatherTransition(wt, 3.25);
  assert.equal(mid.active, true);
  assert.ok(mid.easedProgress > 0.45 && mid.easedProgress < 0.55);
  const midProfile = interpolateEnvironmentProfile('summer', 'heavy_rain', mid.easedProgress);
  assert.ok(midProfile.wetnessSheen > 0.3 && midProfile.wetnessSheen < 0.9);
  assert.ok(midProfile.playerSightScale < ENVIRONMENT_PROFILES.summer.playerSightScale);
  assert.ok(midProfile.playerSightScale > ENVIRONMENT_PROFILES.heavy_rain.playerSightScale);

  const end = stepWeatherTransition(mid, 4.0);
  assert.equal(end.active, false);
  assert.equal(end.easedProgress, 1);

  let detailTotal = 0;
  let pathTotal = 0;
  for (let cx = -2; cx <= 2; cx++) {
    for (let cy = -2; cy <= 2; cy++) {
      const ch = generateChunk(98765, cx, cy, 'forest', new Set(), new Set(), new Set(), new Set());
      detailTotal += ch.forestDetails.length;
      pathTotal += ch.dirtPaths.length;
    }
  }
  assert.ok(detailTotal > 100, `Expected rich forest floor details, got ${detailTotal}`);
  assert.ok(pathTotal > 5, `Expected organic dirt trails across forest chunks, got ${pathTotal}`);
});

test('Store uses ShoppingCart icon, Settings shows aim explanation, and ProfileModal renders readable Auth UI', () => {
  const titleSrc = fs.readFileSync(path.resolve('src/components/TitleScreen.tsx'), 'utf8');
  const storeSrc = fs.readFileSync(path.resolve('src/components/StoreModal.tsx'), 'utf8');
  assert.match(titleSrc, /icon:\s*ShoppingCart/);
  assert.match(storeSrc, /<ShoppingCart\b/);

  const settingsSrc = fs.readFileSync(path.resolve('src/components/SettingsModal.tsx'), 'utf8');
  assert.match(settingsSrc, /t\.settings\.aimExplanation/);

  const profileSrc = fs.readFileSync(path.resolve('src/components/ProfileModal.tsx'), 'utf8');
  assert.match(profileSrc, /auth-email-input/);
  assert.match(profileSrc, /auth-password-input/);
  assert.match(profileSrc, /t\.profile\.authGoogleBtn/);

  const armorySrc = fs.readFileSync(path.resolve('src/components/ArmoryModal.tsx'), 'utf8');
  assert.match(armorySrc, /findAutoMergeGroups/);
  assert.match(armorySrc, /t\.armory\.autoMergeConfirm/);
});



