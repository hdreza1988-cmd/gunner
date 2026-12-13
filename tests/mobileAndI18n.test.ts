import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { CAMPAIGN_REGIONS, LEVELS_PER_REGION, buildCampaignStageConfig, isRegionUnlocked, isStageUnlocked } from '../src/data/campaign';
import { instantiateEquipment, previewFusionResult } from '../src/data/equipment';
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
  ENVIRONMENT_PROFILES,
  SEASON_ENVIRONMENTS,
  selectNextWaveEnvironment,
} from '../src/systems/environmentSystem';
import { createInitialSaveData, migrateSaveData } from '../src/systems/persistence';
import { MAX_INVENTORY_SLOTS, applyImmediateLoot, hasInventoryCapacity } from '../src/systems/rewardSettlement';
import { hasCompletedTutorial, markTutorialCompleted } from '../src/systems/tutorialSystem';
import { SeasonEnvironmentType } from '../src/types/game';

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
