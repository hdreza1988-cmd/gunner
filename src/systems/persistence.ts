import { DEFAULT_AVATAR_ID, isValidAvatarId } from '../data/avatars';
import { instantiateEquipment } from '../data/equipment';
import { generateMissionsForPeriod, getMissionCycleKey } from '../data/missions';
import { createInitialOwnedWeapon } from '../data/weapons';
import { TRANSLATION_BUNDLES, detectDeviceLanguage } from '../i18n';
import { GameSettings, MissionPeriod, SaveData } from '../types/game';

const DB_NAME = 'MilitarySurvivalDB';
const DB_VERSION = 1;
const STORE_NAME = 'player_save';
const SAVE_KEY = 'primary_profile';
const PREF_LS_KEY = 'military_survival_prefs_v1';

function getProfileStorageKey(uid?: string | null): string {
  return uid ? `profile_${uid}` : SAVE_KEY;
}

function getLocalStorageKey(uid?: string | null): string {
  return uid ? `${PREF_LS_KEY}_${uid}` : PREF_LS_KEY;
}

export function getDefaultSettings(): GameSettings {
  const isTouchLikely = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
  return {
    language: detectDeviceLanguage(),
    targetPriority: 'nearest',
    mobileMode: isTouchLikely ? 'joystick' : 'joystick',
    mobileLayout: {
      joystickX: 14,
      joystickY: 75,
      fireX: 86,
      fireY: 74,
      scale: 1.0,
      opacity: 0.78,
      sensitivity: 1.0,
      swapped: false,
    },
    graphicsQuality: 'high',
    shadowsEnabled: true,
    weatherEffectsEnabled: true,
    musicVolume: 0.35,
    weaponVolume: 0.65,
    environmentVolume: 0.55,
    uiVolume: 0.5,
    muted: false,
    cameraZoom: 1.0,
  };
}

export function createInitialSaveData(): SaveData {
  const starterHelmet = instantiateEquipment('std_helmet', 'Common', 1);
  const starterVest = instantiateEquipment('std_vest', 'Common', 1);
  const starterBoots = instantiateEquipment('std_boots', 'Common', 1);

  const dailyKey = getMissionCycleKey('daily');
  const weeklyKey = getMissionCycleKey('weekly');
  const monthlyKey = getMissionCycleKey('monthly');

  return {
    playerId: `OP-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
    callsign: 'Vanguard-01',
    avatarId: DEFAULT_AVATAR_ID,
    worldSeed: 847291,
    currentStage: 1,
    highestCompletedStage: 0,
    coins: 250,
    gems: 25,
    competitiveScore: 0,
    craftingMaterials: 10,
    keys: {
      shelter: 1,
      weapon_storage: 0,
      vault: 0,
      classified: 0,
    },
    keyPityCounter: 0,
    equippedWeaponId: 'm9_service',
    ownedWeapons: {
      m9_service: createInitialOwnedWeapon('m9_service'),
    },
    equippedSlots: {
      helmet: starterHelmet.instanceId,
      vest: starterVest.instanceId,
      pants: null,
      gloves: null,
      boots: starterBoots.instanceId,
    },
    inventory: [starterHelmet, starterVest, starterBoots],
    characterUpgrades: {
      maxHealth: 0,
      attackDamage: 0,
      movementSpeed: 0,
      fireRate: 0,
      reloadSpeed: 0,
      magazineCapacity: 0,
      armor: 0,
      critChance: 0,
    },
    abilities: {
      grenade: { id: 'grenade', unlocked: true, level: 1 },
      medkit: { id: 'medkit', unlocked: true, level: 1 },
      drone: { id: 'drone', unlocked: false, level: 1 },
      airstrike: { id: 'airstrike', unlocked: false, level: 1 },
      adrenaline: { id: 'adrenaline', unlocked: false, level: 1 },
    },
    equippedAbilities: ['grenade', 'medkit'],
    openedRuins: [],
    discoveredRuins: [],
    completedWorldEvents: [],
    lootedBuildingContainers: [],
    clearedBuildings: [],
    completedTutorials: [],
    missionsCycleKeys: {
      daily: dailyKey,
      weekly: weeklyKey,
      monthly: monthlyKey,
    },
    missions: [
      ...generateMissionsForPeriod('daily', 1),
      ...generateMissionsForPeriod('weekly', 1),
      ...generateMissionsForPeriod('monthly', 1),
    ],
    records: {
      totalKills: 0,
      totalElitesKilled: 0,
      totalBossesDefeated: 0,
      totalDamageDealt: 0,
      totalStagesCompleted: 0,
      fastestStageClearSec: {},
      bestStageScore: {},
    },
    settings: getDefaultSettings(),
    updatedAt: Date.now(),
  };
}

export function refreshMissionCycles(save: SaveData): SaveData {
  const periods: MissionPeriod[] = ['daily', 'weekly', 'monthly'];
  let changed = false;
  let nextMissions = [...save.missions];
  const nextKeys = { ...save.missionsCycleKeys };

  for (const period of periods) {
    const currentKey = getMissionCycleKey(period);
    if (nextKeys[period] !== currentKey) {
      changed = true;
      nextKeys[period] = currentKey;
      nextMissions = nextMissions.filter((m) => m.period !== period).concat(generateMissionsForPeriod(period, Math.max(1, save.highestCompletedStage)));
    }
  }

  if (!changed) return save;
  return {
    ...save,
    missionsCycleKeys: nextKeys,
    missions: nextMissions,
  };
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function migrateSaveData(raw: Partial<SaveData>): SaveData {
  const base = createInitialSaveData();
  const defaults = getDefaultSettings();
  const rawLang = raw.settings?.language;
  const validLanguage = rawLang && rawLang in TRANSLATION_BUNDLES ? rawLang : defaults.language;

  const validAvatarId = isValidAvatarId(raw.avatarId) ? raw.avatarId! : DEFAULT_AVATAR_ID;

  const merged: SaveData = {
    ...base,
    ...raw,
    avatarId: validAvatarId,
    openedRuins: Array.isArray(raw.openedRuins) ? raw.openedRuins : base.openedRuins,
    discoveredRuins: Array.isArray(raw.discoveredRuins) ? raw.discoveredRuins : base.discoveredRuins,
    completedWorldEvents: Array.isArray(raw.completedWorldEvents) ? raw.completedWorldEvents : base.completedWorldEvents,
    lootedBuildingContainers: Array.isArray(raw.lootedBuildingContainers)
      ? raw.lootedBuildingContainers
      : base.lootedBuildingContainers,
    clearedBuildings: Array.isArray(raw.clearedBuildings) ? raw.clearedBuildings : base.clearedBuildings,
    completedTutorials: Array.isArray(raw.completedTutorials) ? raw.completedTutorials : base.completedTutorials,
    records: {
      ...base.records,
      ...(raw.records ?? {}),
    },
    settings: {
      ...defaults,
      ...(raw.settings ?? {}),
      language: validLanguage,
      mobileLayout: {
        ...defaults.mobileLayout,
        ...(raw.settings?.mobileLayout ?? {}),
      },
    },
  };
  return refreshMissionCycles(merged);
}

export async function readExistingSaveData(uid?: string | null): Promise<SaveData | null> {
  const storeKey = getProfileStorageKey(uid);
  const lsKey = getLocalStorageKey(uid);
  let idbCandidate: SaveData | null = null;
  try {
    const db = await openDatabase();
    const raw = await new Promise<SaveData | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(storeKey);
      req.onsuccess = () => resolve(req.result as SaveData | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (raw && raw.playerId) {
      idbCandidate = migrateSaveData(raw);
    }
  } catch {
    // IndexedDB unavailable or blocked; fall through to localStorage backup
  }

  let lsCandidate: SaveData | null = null;
  try {
    const ls = typeof localStorage !== 'undefined' ? localStorage.getItem(lsKey) : null;
    if (ls) {
      const parsed = JSON.parse(ls) as Partial<SaveData>;
      if (parsed && parsed.playerId) {
        lsCandidate = migrateSaveData(parsed);
      }
    }
  } catch {
    // ignore malformed backup
  }

  if (idbCandidate && lsCandidate) {
    return (lsCandidate.updatedAt ?? 0) > (idbCandidate.updatedAt ?? 0) &&
      lsCandidate.highestCompletedStage >= idbCandidate.highestCompletedStage &&
      lsCandidate.competitiveScore >= idbCandidate.competitiveScore
      ? lsCandidate
      : idbCandidate;
  }
  return idbCandidate ?? lsCandidate;
}

export async function loadSaveData(uid?: string | null): Promise<SaveData> {
  const existing = await readExistingSaveData(uid);
  if (existing) return existing;
  const fresh = createInitialSaveData();
  await persistSaveData(fresh, uid);
  return fresh;
}

export async function persistSaveData(save: SaveData, uid?: string | null): Promise<void> {
  const storeKey = getProfileStorageKey(uid);
  const lsKey = getLocalStorageKey(uid);
  const stamped: SaveData = { ...save, updatedAt: Date.now() };
  try {
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(lsKey, JSON.stringify(stamped));
      } catch {
        localStorage.setItem(lsKey, JSON.stringify({ settings: stamped.settings, updatedAt: stamped.updatedAt }));
      }
    }
  } catch {
    // ignore quota
  }
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(stamped, storeKey);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    db.close();
  } catch {
    // Fallback already mirrored to localStorage above
  }
}

export async function resetSaveData(uid?: string | null): Promise<SaveData> {
  const fresh = createInitialSaveData();
  await persistSaveData(fresh, uid);
  return fresh;
}
