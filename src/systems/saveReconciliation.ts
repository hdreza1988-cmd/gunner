import { DEFAULT_AVATAR_ID, isValidAvatarId } from '../data/avatars';
import { SaveData, TutorialStepId } from '../types/game';
import { createInitialSaveData, migrateSaveData } from './persistence';

export function sanitizeCallsign(raw?: string | null): string {
  const cleaned = (raw ?? '').trim().slice(0, 24);
  return cleaned.length >= 1 ? cleaned : 'Vanguard-01';
}

export function sanitizeAvatarId(raw?: string | null): string {
  return isValidAvatarId(raw) && raw ? raw : DEFAULT_AVATAR_ID;
}

export function isTransientFirestoreError(error: unknown): boolean {
  const raw =
    error instanceof Error
      ? `${(error as { code?: string }).code ?? ''} ${error.message}`
      : String(error ?? '');
  const lower = raw.toLowerCase();
  return (
    lower.includes('unavailable') ||
    lower.includes('offline') ||
    lower.includes('failed to get document because the client is offline') ||
    lower.includes('deadline-exceeded') ||
    lower.includes('network-request-failed') ||
    lower.includes('network error') ||
    lower.includes('timeout')
  );
}

function compareProgressRank(a: SaveData, b: SaveData): number {
  const metricsA = [
    a.highestCompletedStage ?? 0,
    a.records?.totalStagesCompleted ?? 0,
    a.competitiveScore ?? 0,
    a.records?.totalKills ?? 0,
    a.updatedAt ?? 0,
  ];
  const metricsB = [
    b.highestCompletedStage ?? 0,
    b.records?.totalStagesCompleted ?? 0,
    b.competitiveScore ?? 0,
    b.records?.totalKills ?? 0,
    b.updatedAt ?? 0,
  ];
  for (let i = 0; i < metricsA.length; i++) {
    if (metricsA[i] !== metricsB[i]) {
      return metricsA[i] - metricsB[i];
    }
  }
  return 0;
}

function mergeDistinctStrings(a: string[] | undefined, b: string[] | undefined): string[] {
  return Array.from(new Set([...(a ?? []), ...(b ?? [])]));
}

export function reconcileCloudAndLocalSave(
  cloudSave: SaveData | null,
  localUidSave: SaveData | null,
  guestSave: SaveData | null,
  userDisplayName?: string | null
): { resolved: SaveData; shouldUploadToCloud: boolean } {
  if (cloudSave && localUidSave) {
    const cmp = compareProgressRank(localUidSave, cloudSave);
    const primary = cmp > 0 ? localUidSave : cloudSave;
    const secondary = cmp > 0 ? cloudSave : localUidSave;

    const mergedOwnedWeapons = { ...secondary.ownedWeapons };
    for (const [wid, w] of Object.entries(primary.ownedWeapons)) {
      const other = mergedOwnedWeapons[wid];
      if (!other || w.level >= other.level) {
        mergedOwnedWeapons[wid] = w;
      }
    }

    const mergedInventoryMap = new Map(
      [...secondary.inventory, ...primary.inventory].map((item) => [item.instanceId, item])
    );

    const resolved: SaveData = migrateSaveData({
      ...primary,
      callsign:
        primary.callsign === 'Vanguard-01' && secondary.callsign !== 'Vanguard-01'
          ? secondary.callsign
          : primary.callsign,
      highestCompletedStage: Math.max(
        cloudSave.highestCompletedStage,
        localUidSave.highestCompletedStage
      ),
      competitiveScore: Math.max(cloudSave.competitiveScore, localUidSave.competitiveScore),
      ownedWeapons: mergedOwnedWeapons,
      inventory: Array.from(mergedInventoryMap.values()).slice(0, 120),
      openedRuins: mergeDistinctStrings(cloudSave.openedRuins, localUidSave.openedRuins),
      discoveredRuins: mergeDistinctStrings(cloudSave.discoveredRuins, localUidSave.discoveredRuins),
      completedWorldEvents: mergeDistinctStrings(
        cloudSave.completedWorldEvents,
        localUidSave.completedWorldEvents
      ),
      lootedBuildingContainers: mergeDistinctStrings(
        cloudSave.lootedBuildingContainers,
        localUidSave.lootedBuildingContainers
      ),
      clearedBuildings: mergeDistinctStrings(cloudSave.clearedBuildings, localUidSave.clearedBuildings),
      completedTutorials: mergeDistinctStrings(
        cloudSave.completedTutorials,
        localUidSave.completedTutorials
      ) as TutorialStepId[],
      records: {
        ...primary.records,
        totalKills: Math.max(cloudSave.records.totalKills, localUidSave.records.totalKills),
        totalElitesKilled: Math.max(
          cloudSave.records.totalElitesKilled,
          localUidSave.records.totalElitesKilled
        ),
        totalBossesDefeated: Math.max(
          cloudSave.records.totalBossesDefeated,
          localUidSave.records.totalBossesDefeated
        ),
        totalDamageDealt: Math.max(
          cloudSave.records.totalDamageDealt,
          localUidSave.records.totalDamageDealt
        ),
        totalStagesCompleted: Math.max(
          cloudSave.records.totalStagesCompleted,
          localUidSave.records.totalStagesCompleted
        ),
      },
    });

    return {
      resolved,
      shouldUploadToCloud: cmp > 0,
    };
  }

  if (cloudSave) {
    return {
      resolved: migrateSaveData(cloudSave),
      shouldUploadToCloud: false,
    };
  }

  if (localUidSave) {
    return {
      resolved: migrateSaveData(localUidSave),
      shouldUploadToCloud: true,
    };
  }

  const base = guestSave ? migrateSaveData(guestSave) : createInitialSaveData();
  const preferredCallsign =
    base.callsign === 'Vanguard-01' && userDisplayName
      ? sanitizeCallsign(userDisplayName)
      : sanitizeCallsign(base.callsign);

  return {
    resolved: {
      ...base,
      callsign: preferredCallsign,
      avatarId: sanitizeAvatarId(base.avatarId),
    },
    shouldUploadToCloud: true,
  };
}
