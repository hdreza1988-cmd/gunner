import assert from 'node:assert/strict';
import test from 'node:test';
import {
  RESCUE_HOLD_DURATION_SEC,
  RESCUE_ZONE_RADIUS,
  SUPPLY_HOLD_DURATION_SEC,
  SUPPLY_ZONE_RADIUS,
  advanceTimedEventState,
  buildEventCompletionReward,
  createActiveEventState,
  getAmbushSpawnIds,
  openWarehouseCache,
} from '../src/game/worldEvents';
import { DEFAULT_AVATAR_ID } from '../src/data/avatars';
import { createBuildingInteriorLayout } from '../src/game/buildingInteriors';
import { createInitialSaveData, migrateSaveData } from '../src/systems/persistence';
import { computePlayerStats } from '../src/systems/statCalculator';
import { generateChunk } from '../src/systems/worldGenerator';
import { BuildingData, WorldEventData } from '../src/types/game';

test('migrateSaveData safely upgrades legacy saves missing completedWorldEvents and building fields', () => {
  const fresh = createInitialSaveData();
  const legacyRaw = { ...fresh } as Record<string, unknown>;
  delete legacyRaw.completedWorldEvents;
  delete legacyRaw.openedRuins;
  delete legacyRaw.lootedBuildingContainers;
  delete legacyRaw.clearedBuildings;

  const migrated = migrateSaveData(legacyRaw);
  assert.deepEqual(migrated.completedWorldEvents, []);
  assert.deepEqual(migrated.openedRuins, []);
  assert.deepEqual(migrated.lootedBuildingContainers, []);
  assert.deepEqual(migrated.clearedBuildings, []);
  assert.equal(migrated.avatarId, DEFAULT_AVATAR_ID);

  const withValidAvatar = migrateSaveData({ ...fresh, avatarId: 'nova_alien' });
  assert.equal(withValidAvatar.avatarId, 'nova_alien');

  const withInvalidAvatar = migrateSaveData({ ...fresh, avatarId: 'nonexistent_avatar' });
  assert.equal(withInvalidAvatar.avatarId, DEFAULT_AVATAR_ID);
});

test('computePlayerStats computes positive overall, attack, defense, and strike power metrics', () => {
  const save = createInitialSaveData();
  const stats = computePlayerStats(save);
  assert.ok(stats.totalPower > 0);
  assert.ok(stats.attackPower > 0);
  assert.ok(stats.defensePower > 0);
  assert.ok(stats.strikePower > 0);
});

test('generateChunk spawns guaranteed enterable building in (0,-1) and builds deterministic interior layout', () => {
  const seed = 424242;
  const chunk = generateChunk(seed, 0, -1, 'forest', new Set(), new Set(), new Set(), new Set());
  assert.ok(chunk.building, 'Expected guaranteed building in chunk (0,-1)');
  const building: BuildingData = chunk.building;
  assert.equal(building.cleared, false);

  const revisited = generateChunk(
    seed,
    0,
    -1,
    'forest',
    new Set(),
    new Set(),
    new Set(),
    new Set([building.id])
  );
  assert.equal(revisited.building?.cleared, true);

  const looted = new Set([`${building.id}_node_0`]);
  const layout = createBuildingInteriorLayout(building, looted, 2);
  assert.equal(layout.floorW, 576);
  assert.equal(layout.floorH, 448);
  assert.ok(layout.walls.length >= 4);
  assert.ok(layout.lootNodes.length >= 3);
  assert.equal(layout.lootNodes[0].collected, true);
  assert.equal(layout.lootNodes[1].collected, false);
});

test('generateChunk omits completed world events on revisit or stage restart', () => {
  const seed = 424242;
  // Find a deterministic chunk coordinate containing a world event
  let foundEvent: WorldEventData | null = null;
  let foundCoords: [number, number] = [0, 0];
  for (let cx = -4; cx <= 4 && !foundEvent; cx++) {
    for (let cy = -4; cy <= 4 && !foundEvent; cy++) {
      const chunk = generateChunk(seed, cx, cy, 'forest', new Set(), new Set(), new Set());
      if (chunk.event) {
        foundEvent = chunk.event;
        foundCoords = [cx, cy];
      }
    }
  }
  assert.ok(foundEvent, 'Expected at least one chunk event within search radius');

  // Re-generating same chunk with completed event ID omitted
  const completedSet = new Set([foundEvent.id]);
  const revisited = generateChunk(seed, foundCoords[0], foundCoords[1], 'forest', new Set(), new Set(), completedSet);
  assert.equal(revisited.event, null);
});

test('each of the 4 world event types runs its own distinct mechanical rules', () => {
  // 1. Supply Drop: pauses outside radius, completes at 3.0s inside radius, refills ammo
  const supplyEv: WorldEventData = {
    id: 'evt_sup',
    type: 'supply_drop',
    title: 'Supply Drop',
    x: 200,
    y: 200,
    expiresAt: 0,
    completed: false,
    rewardCoins: 80,
    rewardScore: 150,
  };
  const supState = createActiveEventState(supplyEv);
  const outStep = advanceTimedEventState(supState, 1.5, SUPPLY_ZONE_RADIUS + 40);
  assert.equal(outStep.inZone, false);
  assert.equal(supState.elapsed, 0);
  const inStep1 = advanceTimedEventState(supState, 1.5, 40);
  assert.equal(inStep1.inZone, true);
  assert.equal(inStep1.completed, false);
  const inStep2 = advanceTimedEventState(supState, SUPPLY_HOLD_DURATION_SEC, 40);
  assert.equal(inStep2.completed, true);
  const supReward = buildEventCompletionReward(supplyEv, 2);
  assert.equal(supReward.refillAmmo, true);
  assert.ok(supReward.healAmount > 0);

  // 2. Ambush: spawns squad of 5 hostiles + extra coins/key chance
  const ambushEv: WorldEventData = { ...supplyEv, id: 'evt_amb', type: 'ambush' };
  const squad = getAmbushSpawnIds(3);
  assert.equal(squad.length, 5);
  const ambReward = buildEventCompletionReward(ambushEv, 3);
  assert.equal(ambReward.keyDropChance, 0.35);
  assert.ok(ambReward.coins > ambushEv.rewardCoins);

  // 3. Survivor Rescue: 10s defense zone with two triggered raider mini-waves + gems reward
  const rescueEv: WorldEventData = { ...supplyEv, id: 'evt_res', type: 'survivor_rescue' };
  const rescueState = createActiveEventState(rescueEv);
  const r1 = advanceTimedEventState(rescueState, 1.2, RESCUE_ZONE_RADIUS - 10);
  assert.equal(r1.triggerRescueWave1, true);
  assert.equal(r1.triggerRescueWave2, false);
  const r2 = advanceTimedEventState(rescueState, 4.5, RESCUE_ZONE_RADIUS - 10);
  assert.equal(r2.triggerRescueWave1, false);
  assert.equal(r2.triggerRescueWave2, true);
  const r3 = advanceTimedEventState(rescueState, RESCUE_HOLD_DURATION_SEC, RESCUE_ZONE_RADIUS - 10);
  assert.equal(r3.completed, true);
  const resReward = buildEventCompletionReward(rescueEv, 2);
  assert.equal(resReward.gems, 3);

  // 4. Equipment Warehouse: requires looting all 3 containers & yields guaranteed gear
  const whEv: WorldEventData = { ...supplyEv, id: 'evt_wh', type: 'equipment_warehouse' };
  const whState = createActiveEventState(whEv);
  assert.equal(whState.caches.length, 3);
  assert.equal(openWarehouseCache(whState, 0).allOpened, false);
  assert.equal(openWarehouseCache(whState, 1).allOpened, false);
  const third = openWarehouseCache(whState, 2);
  assert.equal(third.openedCount, 3);
  assert.equal(third.allOpened, true);
  const whReward = buildEventCompletionReward(whEv, 2);
  assert.ok(whReward.guaranteedItem);
  assert.ok(whReward.materials >= 6);
});
