import {
  GoogleAuthProvider,
  User,
  signInWithCredential,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { DEFAULT_AVATAR_ID, isValidAvatarId } from '../data/avatars';
import { OperationType, auth, db, googleProvider, handleFirestoreError } from '../firebase';
import { LeaderboardEntry, SaveData } from '../types/game';
import { createInitialSaveData, migrateSaveData, persistSaveData } from './persistence';
import { computePlayerStats } from './statCalculator';

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

export function sanitizeCallsign(raw?: string | null): string {
  const cleaned = (raw ?? '').trim().slice(0, 24);
  return cleaned.length >= 1 ? cleaned : 'Vanguard-01';
}

export function sanitizeAvatarId(raw?: string | null): string {
  return isValidAvatarId(raw) && raw ? raw : DEFAULT_AVATAR_ID;
}

function buildCompactCloudSaveData(save: SaveData): SaveData {
  // Keep inventory bounded for safe <= 1MB Firestore document sizing while keeping all equipped/locked/recent items
  const eqSet = new Set(Object.values(save.equippedSlots).filter(Boolean));
  const prioritized = [
    ...save.inventory.filter((it) => eqSet.has(it.instanceId) || it.locked),
    ...save.inventory.filter((it) => !eqSet.has(it.instanceId) && !it.locked),
  ].slice(0, 120);

  return stripUndefinedDeep({
    ...save,
    callsign: sanitizeCallsign(save.callsign),
    avatarId: sanitizeAvatarId(save.avatarId),
    inventory: prioritized,
  });
}

function buildMetrics(save: SaveData) {
  const stats = computePlayerStats(save);
  return {
    callsign: sanitizeCallsign(save.callsign),
    avatarId: sanitizeAvatarId(save.avatarId),
    playerId: (save.playerId || 'OP-000000').slice(0, 32),
    highestCompletedStage: Math.max(0, Math.min(1000, Math.round(save.highestCompletedStage))),
    competitiveScore: Math.max(0, Math.min(100000000, Math.round(save.competitiveScore))),
    overallPower: Math.max(0, Math.min(10000000, Math.round(stats.totalPower))),
    attackPower: Math.max(0, Math.min(10000000, Math.round(stats.attackPower))),
    defensePower: Math.max(0, Math.min(10000000, Math.round(stats.defensePower))),
    strikePower: Math.max(0, Math.min(10000000, Math.round(stats.strikePower))),
    totalKills: Math.max(0, Math.min(100000000, Math.round(save.records.totalKills))),
    totalBossesDefeated: Math.max(0, Math.min(10000000, Math.round(save.records.totalBossesDefeated))),
  };
}

export async function signInWithGoogleAccount(): Promise<User> {
  if (Capacitor.getPlatform() === 'android') {
    const result = await FirebaseAuthentication.signInWithGoogle({
      useCredentialManager: true,
    });

    const idToken = result.credential?.idToken;

    if (!idToken) {
      throw new Error('Google Sign-In did not return an ID token.');
    }

    const credential = GoogleAuthProvider.credential(idToken);
    const userCredential = await signInWithCredential(auth, credential);

    return userCredential.user;
  }

  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export async function syncPlayerAndLeaderboard(user: User, save: SaveData): Promise<void> {
  const uid = user.uid;
  const metrics = buildMetrics(save);
  const compactSave = buildCompactCloudSaveData(save);

  const playerPath = `players/${uid}`;
  const playerRef = doc(db, 'players', uid);
  let playerExists = false;
  try {
    const playerSnap = await getDoc(playerRef);
    playerExists = playerSnap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, playerPath);
  }

  try {
    if (!playerExists) {
      await setDoc(playerRef, {
        uid,
        callsign: metrics.callsign,
        avatarId: metrics.avatarId,
        playerId: metrics.playerId,
        highestCompletedStage: metrics.highestCompletedStage,
        competitiveScore: metrics.competitiveScore,
        overallPower: metrics.overallPower,
        attackPower: metrics.attackPower,
        defensePower: metrics.defensePower,
        strikePower: metrics.strikePower,
        saveData: compactSave,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(playerRef, {
        callsign: metrics.callsign,
        avatarId: metrics.avatarId,
        playerId: metrics.playerId,
        highestCompletedStage: metrics.highestCompletedStage,
        competitiveScore: metrics.competitiveScore,
        overallPower: metrics.overallPower,
        attackPower: metrics.attackPower,
        defensePower: metrics.defensePower,
        strikePower: metrics.strikePower,
        saveData: compactSave,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, playerExists ? OperationType.UPDATE : OperationType.CREATE, playerPath);
  }

  const lbPath = `leaderboards/${uid}`;
  const lbRef = doc(db, 'leaderboards', uid);
  let lbExists = false;
  try {
    const lbSnap = await getDoc(lbRef);
    lbExists = lbSnap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, lbPath);
  }

  try {
    if (!lbExists) {
      await setDoc(lbRef, {
        uid,
        callsign: metrics.callsign,
        avatarId: metrics.avatarId,
        isPublic: true,
        competitiveScore: metrics.competitiveScore,
        highestCompletedStage: metrics.highestCompletedStage,
        overallPower: metrics.overallPower,
        attackPower: metrics.attackPower,
        defensePower: metrics.defensePower,
        strikePower: metrics.strikePower,
        totalKills: metrics.totalKills,
        totalBossesDefeated: metrics.totalBossesDefeated,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(lbRef, {
        callsign: metrics.callsign,
        avatarId: metrics.avatarId,
        competitiveScore: metrics.competitiveScore,
        highestCompletedStage: metrics.highestCompletedStage,
        overallPower: metrics.overallPower,
        attackPower: metrics.attackPower,
        defensePower: metrics.defensePower,
        strikePower: metrics.strikePower,
        totalKills: metrics.totalKills,
        totalBossesDefeated: metrics.totalBossesDefeated,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, lbExists ? OperationType.UPDATE : OperationType.CREATE, lbPath);
  }
}

export async function loadOrInitializeCloudProfile(
  user: User,
  guestSave?: SaveData | null
): Promise<SaveData> {
  const uid = user.uid;
  const playerPath = `players/${uid}`;
  const playerRef = doc(db, 'players', uid);

  let existingCloudSave: SaveData | null = null;
  try {
    const snap = await getDoc(playerRef);
    if (snap.exists()) {
      const data = snap.data();
      if (data?.saveData && typeof data.saveData === 'object') {
        const migrated = migrateSaveData(data.saveData as Partial<SaveData>);
        existingCloudSave = {
          ...migrated,
          callsign: sanitizeCallsign((data.callsign as string) || migrated.callsign),
          avatarId: sanitizeAvatarId((data.avatarId as string) || migrated.avatarId),
        };
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, playerPath);
  }

  if (existingCloudSave) {
    await persistSaveData(existingCloudSave, uid);
    // Keep leaderboard entry synchronized
    syncPlayerAndLeaderboard(user, existingCloudSave).catch(() => {});
    return existingCloudSave;
  }

  // First-time sign-in for this Firebase account: create fresh profile or carry over active local session if on first launch
  const base = guestSave ? migrateSaveData(guestSave) : createInitialSaveData();
  const preferredCallsign =
    base.callsign === 'Vanguard-01' && user.displayName
      ? sanitizeCallsign(user.displayName)
      : sanitizeCallsign(base.callsign);

  const initialized: SaveData = {
    ...base,
    callsign: preferredCallsign,
    avatarId: sanitizeAvatarId(base.avatarId),
  };

  await persistSaveData(initialized, uid);
  await syncPlayerAndLeaderboard(user, initialized);
  return initialized;
}

export async function fetchGlobalLeaderboard(maxRows = 50): Promise<LeaderboardEntry[]> {
  const path = 'leaderboards';
  try {
    const q = query(
      collection(db, path),
      where('competitiveScore', '>=', 0),
      orderBy('competitiveScore', 'desc'),
      limit(maxRows)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const ts = data.updatedAt instanceof Timestamp ? data.updatedAt.toMillis() : Date.now();
      return {
        uid: String(data.uid ?? d.id),
        callsign: sanitizeCallsign(data.callsign as string),
        avatarId: sanitizeAvatarId(data.avatarId as string),
        isPublic: Boolean(data.isPublic ?? true),
        competitiveScore: Number(data.competitiveScore ?? 0),
        highestCompletedStage: Number(data.highestCompletedStage ?? 0),
        overallPower: Number(data.overallPower ?? 0),
        attackPower: Number(data.attackPower ?? 0),
        defensePower: Number(data.defensePower ?? 0),
        strikePower: Number(data.strikePower ?? 0),
        totalKills: Number(data.totalKills ?? 0),
        totalBossesDefeated: Number(data.totalBossesDefeated ?? 0),
        updatedAtMs: ts,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
