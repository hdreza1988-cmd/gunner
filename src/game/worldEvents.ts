import { instantiateEquipment } from '../data/equipment';
import { EquipmentItem, WorldEventData } from '../types/game';

export const SUPPLY_HOLD_DURATION_SEC = 3.0;
export const SUPPLY_ZONE_RADIUS = 115;

export const AMBUSH_TRIGGER_RADIUS = 135;

export const RESCUE_HOLD_DURATION_SEC = 10.0;
export const RESCUE_ZONE_RADIUS = 170;

export interface WarehouseCacheNode {
  index: number;
  x: number;
  y: number;
  opened: boolean;
}

export interface ActiveWorldEventState {
  event: WorldEventData;
  elapsed: number;
  duration: number;
  inZone: boolean;
  /** Ambush / rescue wave tracking */
  ambushSpawnedCount: number;
  rescueWave1Spawned: boolean;
  rescueWave2Spawned: boolean;
  /** Warehouse 3-container tracking */
  caches: WarehouseCacheNode[];
}

export interface WorldEventRewardSummary {
  coins: number;
  score: number;
  gems: number;
  materials: number;
  healAmount: number;
  refillAmmo: boolean;
  keyDropChance: number;
  guaranteedItem?: EquipmentItem;
}

export function createActiveEventState(event: WorldEventData): ActiveWorldEventState {
  const caches: WarehouseCacheNode[] =
    event.type === 'equipment_warehouse'
      ? [
          { index: 0, x: event.x, y: event.y, opened: false },
          { index: 1, x: event.x - 78, y: event.y + 42, opened: false },
          { index: 2, x: event.x + 78, y: event.y + 42, opened: false },
        ]
      : [];

  return {
    event,
    elapsed: 0,
    duration:
      event.type === 'supply_drop'
        ? SUPPLY_HOLD_DURATION_SEC
        : event.type === 'survivor_rescue'
          ? RESCUE_HOLD_DURATION_SEC
          : 0,
    inZone: true,
    ambushSpawnedCount: 0,
    rescueWave1Spawned: false,
    rescueWave2Spawned: false,
    caches,
  };
}

export function getAmbushSpawnIds(stageNumber: number): string[] {
  const ids = ['scout', 'grunt', 'grunt', 'sniper_trooper'];
  if (stageNumber >= 2) {
    ids.push(stageNumber >= 4 ? 'elite_commander' : 'heavy_trooper');
  } else {
    ids.push('scout');
  }
  return ids;
}

export function getRescueWaveIds(waveNum: 1 | 2, stageNumber: number): string[] {
  if (waveNum === 1) {
    return ['scout', 'grunt'];
  }
  return stageNumber >= 3 ? ['grunt', 'sniper_trooper', 'heavy_trooper'] : ['scout', 'grunt', 'grunt'];
}

export function advanceTimedEventState(
  state: ActiveWorldEventState,
  dt: number,
  distanceToCenter: number
): {
  completed: boolean;
  triggerRescueWave1: boolean;
  triggerRescueWave2: boolean;
  inZone: boolean;
} {
  if (state.event.type === 'supply_drop') {
    const inZone = distanceToCenter <= SUPPLY_ZONE_RADIUS;
    state.inZone = inZone;
    if (inZone) {
      state.elapsed = Math.min(state.duration, state.elapsed + dt);
    }
    return {
      completed: state.elapsed >= state.duration,
      triggerRescueWave1: false,
      triggerRescueWave2: false,
      inZone,
    };
  }

  if (state.event.type === 'survivor_rescue') {
    const inZone = distanceToCenter <= RESCUE_ZONE_RADIUS;
    state.inZone = inZone;
    let triggerWave1 = false;
    let triggerWave2 = false;
    if (inZone) {
      state.elapsed = Math.min(state.duration, state.elapsed + dt);
      if (!state.rescueWave1Spawned && state.elapsed >= 1.0) {
        state.rescueWave1Spawned = true;
        triggerWave1 = true;
      }
      if (!state.rescueWave2Spawned && state.elapsed >= 5.5) {
        state.rescueWave2Spawned = true;
        triggerWave2 = true;
      }
    }
    return {
      completed: state.elapsed >= state.duration,
      triggerRescueWave1: triggerWave1,
      triggerRescueWave2: triggerWave2,
      inZone,
    };
  }

  return {
    completed: false,
    triggerRescueWave1: false,
    triggerRescueWave2: false,
    inZone: false,
  };
}

export function openWarehouseCache(
  state: ActiveWorldEventState,
  cacheIndex: number
): {
  newlyOpened: boolean;
  openedCount: number;
  totalCount: number;
  allOpened: boolean;
} {
  const node = state.caches.find((c) => c.index === cacheIndex);
  if (!node || node.opened) {
    const openedCount = state.caches.filter((c) => c.opened).length;
    return {
      newlyOpened: false,
      openedCount,
      totalCount: state.caches.length,
      allOpened: state.caches.length > 0 && openedCount === state.caches.length,
    };
  }
  node.opened = true;
  const openedCount = state.caches.filter((c) => c.opened).length;
  return {
    newlyOpened: true,
    openedCount,
    totalCount: state.caches.length,
    allOpened: openedCount === state.caches.length,
  };
}

export function buildEventCompletionReward(
  event: WorldEventData,
  stageNumber: number
): WorldEventRewardSummary {
  switch (event.type) {
    case 'supply_drop':
      return {
        coins: event.rewardCoins,
        score: event.rewardScore,
        gems: 0,
        materials: 4,
        healAmount: 35,
        refillAmmo: true,
        keyDropChance: 0,
      };
    case 'ambush':
      return {
        coins: event.rewardCoins + 45,
        score: event.rewardScore + 120,
        gems: 0,
        materials: 3,
        healAmount: 15,
        refillAmmo: false,
        keyDropChance: 0.35,
      };
    case 'survivor_rescue':
      return {
        coins: event.rewardCoins + 25,
        score: event.rewardScore + 90,
        gems: 3,
        materials: 2,
        healAmount: 30,
        refillAmmo: false,
        keyDropChance: 0,
      };
    case 'equipment_warehouse': {
      const pool = ['assault_helmet', 'assault_vest', 'recon_gloves', 'recon_boots', 'heavy_vest', 'heavy_pants'];
      const tpl = pool[(event.rewardCoins + stageNumber) % pool.length];
      const item = instantiateEquipment(tpl, stageNumber >= 4 ? 'Epic' : 'Rare', Math.max(1, stageNumber));
      return {
        coins: event.rewardCoins,
        score: event.rewardScore,
        gems: 0,
        materials: 6,
        healAmount: 0,
        refillAmmo: false,
        keyDropChance: 0,
        guaranteedItem: item,
      };
    }
  }
}
