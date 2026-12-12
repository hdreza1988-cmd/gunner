import assert from 'node:assert/strict';
import test from 'node:test';
import { getStageConfig } from '../src/data/stages';
import { instantiateEquipment } from '../src/data/equipment';
import { createInitialSaveData } from '../src/systems/persistence';
import {
  applyImmediateLoot,
  buildStageResult,
  settleStageCompletion,
} from '../src/systems/rewardSettlement';

test('normal, elite, boss kills, ruin unlock, and world event rewards credit exactly once on victory', () => {
  const initial = createInitialSaveData();
  const baseCoins = initial.coins;
  const baseGems = initial.gems;
  const baseScore = initial.competitiveScore;
  const baseMaterials = initial.craftingMaterials;

  // Give player 1 shelter key for ruin test
  let save = { ...initial, keys: { ...initial.keys, shelter: 1 } };

  // 1. Live kill rewards (credited during gameplay via onCollectLoot)
  save = applyImmediateLoot(save, { coins: 15, score: 25, kills: 1 });
  save = applyImmediateLoot(save, { coins: 50, score: 110, kills: 1, elites: 1, key: 'vault' });
  const bossDrop = instantiateEquipment('assault_vest', 'Epic', 1);
  save = applyImmediateLoot(save, { coins: 220, score: 500, kills: 1, bosses: 1, item: bossDrop });

  // 2. Ruin opened during stage
  const ruinItem = instantiateEquipment('classified_helmet', 'Legendary', 1);
  save = applyImmediateLoot(save, {
    coins: 160,
    gems: 6,
    materials: 8,
    item: ruinItem,
    ruinOpenedId: 'ruin_test_1_0',
    ruinKeyUsed: 'shelter',
  });

  // 3. World event completed during stage
  save = applyImmediateLoot(save, {
    coins: 95,
    gems: 3,
    score: 230,
    materials: 2,
    eventCompletedId: 'evt_test_0_1',
  });

  const sessionCoins = 15 + 50 + 220 + 160 + 95;
  const sessionGems = 6 + 3;
  const sessionScore = 25 + 110 + 500 + 230;
  const sessionMaterials = 8 + 2;

  assert.equal(save.coins, baseCoins + sessionCoins);
  assert.equal(save.gems, baseGems + sessionGems);
  assert.equal(save.competitiveScore, baseScore + sessionScore);
  assert.equal(save.craftingMaterials, baseMaterials + sessionMaterials);
  assert.equal(save.keys.shelter, 0);
  assert.equal(save.keys.vault, 1);
  assert.equal(save.records.totalKills, 3);
  assert.equal(save.records.totalElitesKilled, 1);
  assert.equal(save.records.totalBossesDefeated, 1);

  // Build stage result (combining already-credited session totals + uncredited stage bonus)
  const stageConfig = getStageConfig(1);
  const result = buildStageResult({
    stageConfig,
    save,
    victory: true,
    completionTimeSec: 120,
    remainingTimeSec: 150,
    session: {
      coins: sessionCoins,
      gems: sessionGems,
      score: sessionScore,
      materials: sessionMaterials,
      kills: 3,
      elites: 1,
      bossDefeated: true,
      damageDealt: 1850,
      damageReceived: 45,
      lootFound: [bossDrop, ruinItem],
    },
  });

  // StageResultsModal total should equal session + uncredited bonus
  assert.equal(result.coinsEarned, sessionCoins + result.stageBonusCoins);
  assert.equal(result.gemsEarned, sessionGems + result.stageBonusGems);
  assert.equal(result.scoreEarned, sessionScore + result.stageBonusScore);
  assert.equal(result.materialsEarned, sessionMaterials + result.stageBonusMaterials);

  // Settle completion ONCE: only stageBonus* is added to SaveData
  const settled = settleStageCompletion(save, result);
  assert.equal(settled.coins, baseCoins + result.coinsEarned);
  assert.equal(settled.gems, baseGems + result.gemsEarned);
  assert.equal(settled.competitiveScore, baseScore + result.scoreEarned);
  assert.equal(settled.craftingMaterials, baseMaterials + result.materialsEarned);
  assert.equal(settled.records.totalDamageDealt, 1850);
  assert.equal(settled.records.totalStagesCompleted, 1);
  assert.equal(settled.highestCompletedStage, 1);
  assert.equal(settled.currentStage, 2);
});

test('failure settlement grants salvage stipend without double-crediting session coins or gems', () => {
  const initial = createInitialSaveData();
  const baseCoins = initial.coins;
  const baseGems = initial.gems;
  const baseMaterials = initial.craftingMaterials;

  const saveAfterLoot = applyImmediateLoot(initial, { coins: 400, gems: 5, score: 300, kills: 10 });
  const stageConfig = getStageConfig(2);

  const result = buildStageResult({
    stageConfig,
    save: saveAfterLoot,
    victory: false,
    failureReason: 'killed',
    completionTimeSec: 90,
    remainingTimeSec: 200,
    session: {
      coins: 400,
      gems: 5,
      score: 300,
      materials: 0,
      kills: 10,
      elites: 0,
      bossDefeated: false,
      damageDealt: 900,
      damageReceived: 220,
      lootFound: [],
    },
  });

  // Failure stipend for Stage 2 = 20 + 2*12 = 44 coins, 2 materials, 0 gems, 0 score
  assert.equal(result.stageBonusCoins, 44);
  assert.equal(result.stageBonusGems, 0);
  assert.equal(result.stageBonusScore, 0);
  assert.equal(result.stageBonusMaterials, 2);

  const settled = settleStageCompletion(saveAfterLoot, result);
  assert.equal(settled.coins, baseCoins + 400 + 44);
  assert.equal(settled.gems, baseGems + 5);
  assert.equal(settled.competitiveScore, initial.competitiveScore + 300);
  assert.equal(settled.craftingMaterials, baseMaterials + 2);
  assert.equal(settled.records.totalStagesCompleted, 0);
});

test('idempotent guards block duplicate ruin unlock or world event reward settlement', () => {
  const initial = createInitialSaveData();
  const withKey = { ...initial, keys: { ...initial.keys, vault: 1 } };

  const once = applyImmediateLoot(withKey, {
    coins: 160,
    gems: 6,
    materials: 8,
    ruinOpenedId: 'ruin_99',
    ruinKeyUsed: 'vault',
  });
  const twice = applyImmediateLoot(once, {
    coins: 160,
    gems: 6,
    materials: 8,
    ruinOpenedId: 'ruin_99',
    ruinKeyUsed: 'vault',
  });
  assert.deepEqual(twice, once);

  const evOnce = applyImmediateLoot(once, {
    coins: 120,
    score: 200,
    eventCompletedId: 'evt_77',
  });
  const evTwice = applyImmediateLoot(evOnce, {
    coins: 120,
    score: 200,
    eventCompletedId: 'evt_77',
  });
  assert.deepEqual(evTwice, evOnce);

  const bldgOnce = applyImmediateLoot(evOnce, {
    coins: 95,
    gems: 3,
    materials: 5,
    score: 120,
    buildingContainerId: 'bldg_42_0_-1_node_0',
    buildingClearedId: 'bldg_42_0_-1',
  });
  assert.equal(bldgOnce.coins, evOnce.coins + 95);
  assert.equal(bldgOnce.gems, evOnce.gems + 3);
  assert.equal(bldgOnce.craftingMaterials, evOnce.craftingMaterials + 5);
  assert.equal(bldgOnce.competitiveScore, evOnce.competitiveScore + 120);
  assert.ok(bldgOnce.lootedBuildingContainers.includes('bldg_42_0_-1_node_0'));
  assert.ok(bldgOnce.clearedBuildings.includes('bldg_42_0_-1'));

  const bldgTwice = applyImmediateLoot(bldgOnce, {
    coins: 95,
    gems: 3,
    materials: 5,
    score: 120,
    buildingContainerId: 'bldg_42_0_-1_node_0',
    buildingClearedId: 'bldg_42_0_-1',
  });
  assert.deepEqual(bldgTwice, bldgOnce);
});
