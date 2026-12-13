import {
  EquipmentItem,
  KeyType,
  MissionMetric,
  SaveData,
  StageConfig,
  StageResult,
} from '../types/game';

export const MAX_INVENTORY_SLOTS = 60;

export function hasInventoryCapacity(save: SaveData, incomingCount = 1): boolean {
  return save.inventory.length + incomingCount <= MAX_INVENTORY_SLOTS;
}

export interface ImmediateLootPayload {
  coins?: number;
  gems?: number;
  score?: number;
  materials?: number;
  key?: KeyType;
  item?: EquipmentItem;
  ruinOpenedId?: string;
  ruinKeyUsed?: KeyType;
  ruinDiscoveredId?: string;
  eventCompletedId?: string;
  buildingContainerId?: string;
  buildingClearedId?: string;
  kills?: number;
  elites?: number;
  bosses?: number;
  damageDealt?: number;
}

export interface SessionCreditedTotals {
  coins: number;
  gems: number;
  score: number;
  materials: number;
  kills: number;
  elites: number;
  bossDefeated: boolean;
  damageDealt: number;
  damageReceived: number;
  lootFound: EquipmentItem[];
}

export function incrementSaveMissions(
  prev: SaveData,
  updates: Partial<Record<MissionMetric, number>>
): SaveData {
  const nextMissions = prev.missions.map((m) => {
    const add = updates[m.metric];
    if (!add) return m;
    return { ...m, progress: Math.min(m.target, m.progress + add) };
  });
  return { ...prev, missions: nextMissions };
}

/**
 * Credits rewards earned IMMEDIATELY during live gameplay (enemy kills, ruin unlocks,
 * world event completion). Guarded idempotently for ruins and world events so repeated
 * calls for the same ruinOpenedId or eventCompletedId never double-pay.
 */
export function applyImmediateLoot(prev: SaveData, payload: ImmediateLootPayload): SaveData {
  // Idempotent guards against duplicate ruin or world event settlement
  if (payload.ruinOpenedId && prev.openedRuins.includes(payload.ruinOpenedId)) {
    return prev;
  }
  if (payload.eventCompletedId && prev.completedWorldEvents.includes(payload.eventCompletedId)) {
    return prev;
  }
  if (payload.buildingContainerId && prev.lootedBuildingContainers.includes(payload.buildingContainerId)) {
    return prev;
  }

  const nextKeys = { ...prev.keys };
  let nextPity = prev.keyPityCounter;
  if (payload.key) {
    nextKeys[payload.key] = (nextKeys[payload.key] ?? 0) + 1;
    nextPity = 0;
  } else if (payload.elites || payload.bosses) {
    nextPity += 1;
  }
  if (payload.ruinKeyUsed) {
    nextKeys[payload.ruinKeyUsed] = Math.max(0, (nextKeys[payload.ruinKeyUsed] ?? 0) - 1);
  }

  const coinsDelta = Math.max(0, Math.round(payload.coins ?? 0));
  const gemsDelta = Math.max(0, Math.round(payload.gems ?? 0));
  const scoreDelta = Math.max(0, Math.round(payload.score ?? 0));
  const materialsDelta = Math.max(0, Math.round(payload.materials ?? 0));

  const canFitItem = Boolean(payload.item && prev.inventory.length < MAX_INVENTORY_SLOTS);
  const nextInventory = canFitItem && payload.item ? [payload.item, ...prev.inventory] : prev.inventory;

  let next: SaveData = {
    ...prev,
    coins: prev.coins + coinsDelta,
    gems: prev.gems + gemsDelta,
    competitiveScore: prev.competitiveScore + scoreDelta,
    craftingMaterials: prev.craftingMaterials + materialsDelta,
    keys: nextKeys,
    keyPityCounter: nextPity,
    inventory: nextInventory,
    openedRuins:
      payload.ruinOpenedId && !prev.openedRuins.includes(payload.ruinOpenedId)
        ? [...prev.openedRuins, payload.ruinOpenedId]
        : prev.openedRuins,
    discoveredRuins:
      payload.ruinDiscoveredId && !prev.discoveredRuins.includes(payload.ruinDiscoveredId)
        ? [...prev.discoveredRuins, payload.ruinDiscoveredId]
        : prev.discoveredRuins,
    completedWorldEvents:
      payload.eventCompletedId && !prev.completedWorldEvents.includes(payload.eventCompletedId)
        ? [...prev.completedWorldEvents, payload.eventCompletedId]
        : prev.completedWorldEvents,
    lootedBuildingContainers:
      payload.buildingContainerId && !prev.lootedBuildingContainers.includes(payload.buildingContainerId)
        ? [...prev.lootedBuildingContainers, payload.buildingContainerId]
        : prev.lootedBuildingContainers,
    clearedBuildings:
      payload.buildingClearedId && !prev.clearedBuildings.includes(payload.buildingClearedId)
        ? [...prev.clearedBuildings, payload.buildingClearedId]
        : prev.clearedBuildings,
    records: {
      ...prev.records,
      totalKills: prev.records.totalKills + (payload.kills ?? 0),
      totalElitesKilled: prev.records.totalElitesKilled + (payload.elites ?? 0),
      totalBossesDefeated: prev.records.totalBossesDefeated + (payload.bosses ?? 0),
      totalDamageDealt: prev.records.totalDamageDealt + (payload.damageDealt ?? 0),
    },
  };

  next = incrementSaveMissions(next, {
    kills: payload.kills,
    elites_killed: payload.elites,
    bosses_killed: payload.bosses,
    coins_earned: coinsDelta || undefined,
    damage_dealt: payload.damageDealt || undefined,
    ruins_opened: payload.ruinOpenedId ? 1 : undefined,
    equipment_collected: canFitItem ? 1 : undefined,
  });

  return next;
}

/**
 * Builds the StageResult combining ALREADY-CREDITED session totals (for UI summary)
 * and UNCREDITED stage completion rewards (for settlement upon stage finish).
 * Failure uses an explicit stage-based salvage stipend rather than a percentage of
 * already-credited rewards, eliminating duplicate failure payouts.
 */
export function buildStageResult(params: {
  stageConfig: StageConfig;
  save: SaveData;
  victory: boolean;
  failureReason?: StageResult['failureReason'];
  completionTimeSec: number;
  remainingTimeSec: number;
  session: SessionCreditedTotals;
}): StageResult {
  const { stageConfig, save, victory, failureReason, completionTimeSec, remainingTimeSec, session } = params;
  const remaining = Math.max(0, Math.round(remainingTimeSec));
  const ratio = stageConfig.timeLimitSeconds > 0 ? remaining / stageConfig.timeLimitSeconds : 0;

  const speedBonusScore = victory ? Math.round(ratio * 450) : 0;
  const speedBonusCoins = victory ? Math.round(ratio * 140) : 0;

  // Uncredited completion-only deltas
  const stageBonusCoins = victory
    ? stageConfig.rewardCoins + speedBonusCoins
    : 20 + stageConfig.stageNumber * 12;
  const stageBonusGems = victory ? stageConfig.rewardGems : 0;
  const stageBonusScore = victory ? stageConfig.rewardScore + speedBonusScore : 0;
  const stageBonusMaterials = victory ? 6 + stageConfig.stageNumber * 2 : 2;

  // Complete stage totals displayed to the player on StageResultsModal
  const coinsEarned = session.coins + stageBonusCoins;
  const gemsEarned = session.gems + stageBonusGems;
  const scoreEarned = session.score + stageBonusScore;
  const materialsEarned = session.materials + stageBonusMaterials;

  const prevBestScore = save.records.bestStageScore[stageConfig.stageNumber] ?? 0;

  return {
    stageNumber: stageConfig.stageNumber,
    stageName: stageConfig.name,
    victory,
    failureReason,
    completionTimeSec: Math.max(0, Math.round(completionTimeSec)),
    remainingTimeSec: remaining,
    enemiesKilled: session.kills,
    elitesKilled: session.elites,
    bossDefeated: session.bossDefeated,
    damageDealt: session.damageDealt,
    damageReceived: session.damageReceived,
    coinsEarned,
    gemsEarned,
    scoreEarned,
    speedBonusScore,
    speedBonusCoins,
    materialsEarned,
    stageBonusCoins,
    stageBonusGems,
    stageBonusScore,
    stageBonusMaterials,
    lootFound: session.lootFound,
    newBestStage: victory && stageConfig.stageNumber > save.highestCompletedStage,
    newBestScore: victory && scoreEarned > prevBestScore,
  };
}

/**
 * Credits ONLY the uncredited stage-completion rewards (stageBonus*) to persistent SaveData.
 * Previously credited session loot (kills, ruins, events) is never re-added here.
 */
export function settleStageCompletion(prev: SaveData, result: StageResult): SaveData {
  const nextHighest = result.victory
    ? Math.max(prev.highestCompletedStage, result.stageNumber)
    : prev.highestCompletedStage;
  const prevFast = prev.records.fastestStageClearSec[result.stageNumber];
  const prevBest = prev.records.bestStageScore[result.stageNumber] ?? 0;

  let next: SaveData = {
    ...prev,
    highestCompletedStage: nextHighest,
    currentStage: result.victory ? result.stageNumber + 1 : prev.currentStage,
    coins: prev.coins + Math.max(0, result.stageBonusCoins),
    gems: prev.gems + Math.max(0, result.stageBonusGems),
    competitiveScore: prev.competitiveScore + (result.victory ? Math.max(0, result.stageBonusScore) : 0),
    craftingMaterials: prev.craftingMaterials + Math.max(0, result.stageBonusMaterials),
    records: {
      ...prev.records,
      totalDamageDealt: prev.records.totalDamageDealt + result.damageDealt,
      totalStagesCompleted: prev.records.totalStagesCompleted + (result.victory ? 1 : 0),
      fastestStageClearSec: result.victory
        ? {
            ...prev.records.fastestStageClearSec,
            [result.stageNumber]: prevFast
              ? Math.min(prevFast, result.completionTimeSec)
              : result.completionTimeSec,
          }
        : prev.records.fastestStageClearSec,
      bestStageScore: result.victory
        ? {
            ...prev.records.bestStageScore,
            [result.stageNumber]: Math.max(prevBest, result.scoreEarned),
          }
        : prev.records.bestStageScore,
    },
  };

  next = incrementSaveMissions(next, {
    stages_completed: result.victory ? 1 : undefined,
    coins_earned: result.stageBonusCoins > 0 ? result.stageBonusCoins : undefined,
    damage_dealt: result.damageDealt > 0 ? result.damageDealt : undefined,
  });

  return next;
}
