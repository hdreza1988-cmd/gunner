import { User, onAuthStateChanged } from 'firebase/auth';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArmoryModal } from './components/ArmoryModal';
import { CampaignMapModal } from './components/CampaignMapModal';
import { CombatHUD } from './components/CombatHUD';
import { MobileControls } from './components/MobileControls';
import { MissionsModal } from './components/MissionsModal';
import { OnlineModal } from './components/OnlineModal';
import { PortraitFallback } from './components/PortraitFallback';
import { ProfileModal } from './components/ProfileModal';
import { SettingsModal } from './components/SettingsModal';
import { StageResultsModal } from './components/StageResultsModal';
import { StoreModal } from './components/StoreModal';
import { TempUpgradeModal } from './components/TempUpgradeModal';
import { TitleArmoryActions, TitleScreen, TitleSettingsActions, TitleStoreActions } from './components/TitleScreen';
import { ABILITIES_CATALOG, CHARACTER_UPGRADE_CONFIG, TEMP_UPGRADE_POOL, getCharacterUpgradeCost } from './data/abilities';
import { EQUIPMENT_TEMPLATES, RARITY_ORDER, instantiateEquipment, previewFusionResult } from './data/equipment';
import { StorePackage } from './data/packages';
import { WEAPONS_CATALOG, WEAPON_UPGRADE_LABELS, createInitialOwnedWeapon, getWeaponUpgradeCost } from './data/weapons';
import { auth } from './firebase';
import { GameBridge, PhaserGameScene } from './game/PhaserGameScene';
import { PhaserHost } from './game/PhaserHost';
import { applyDocumentLocale, detectDeviceLanguage, getTranslations } from './i18n';
import { audioSystem } from './systems/audioSystem';
import {
  handleGoogleRedirectResult,
  loadOrInitializeCloudProfile,
  sanitizeAvatarId,
  sanitizeCallsign,
  signInWithGoogleAccount,
  signOutAccount,
  syncPlayerAndLeaderboard,
} from './systems/cloudSync';
import { isMobileLikeViewport, tryEnterImmersiveFullscreen } from './systems/orientation';
import { loadSaveData, persistSaveData, readExistingSaveData, resetSaveData } from './systems/persistence';
import { applyImmediateLoot, incrementSaveMissions, settleStageCompletion } from './systems/rewardSettlement';
import { markTutorialCompleted } from './systems/tutorialSystem';
import {
  AbilityId,
  CharacterUpgradeKey,
  EquipmentItem,
  GameNotification,
  GameScreen,
  GameSettings,
  HudSnapshot,
  KeyType,
  MissionMetric,
  NotificationIconKind,
  Rarity,
  SaveData,
  StageResult,
  TargetPriority,
  TempUpgradeOption,
  TutorialStepId,
  WeaponUpgradeKey,
} from './types/game';

function rollRarity(weights: Array<{ rarity: Rarity; weight: number }>): Rarity {
  const total = weights.reduce((s, w) => s + w.weight, 0);
  let r = Math.random() * total;
  for (const w of weights) {
    r -= w.weight;
    if (r <= 0) return w.rarity;
  }
  return weights[0].rarity;
}

function buildSyncFingerprint(s: SaveData): string {
  return JSON.stringify({
    callsign: s.callsign,
    avatarId: s.avatarId,
    currentStage: s.currentStage,
    highestCompletedStage: s.highestCompletedStage,
    coins: s.coins,
    gems: s.gems,
    competitiveScore: s.competitiveScore,
    craftingMaterials: s.craftingMaterials,
    equippedWeaponId: s.equippedWeaponId,
    equippedSlots: s.equippedSlots,
    invLen: s.inventory.length,
    ownedWeapons: s.ownedWeapons,
    characterUpgrades: s.characterUpgrades,
    abilities: s.abilities,
    equippedAbilities: s.equippedAbilities,
    openedRuins: s.openedRuins.length,
    completedWorldEvents: s.completedWorldEvents.length,
    clearedBuildings: s.clearedBuildings.length,
    records: s.records,
    settings: s.settings,
  });
}

export default function App() {
  const [save, setSave] = useState<SaveData | null>(null);
  const saveRef = useRef<SaveData | null>(null);
  const sceneRef = useRef<PhaserGameScene | null>(null);

  const [screen, setScreen] = useState<GameScreen>('TITLE_MENU');
  const [selectedStage, setSelectedStage] = useState(1);
  const [activePanel, setActivePanel] = useState<'profile' | 'armory' | 'store' | 'missions' | 'online' | 'settings' | 'campaign' | null>(null);

  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const authUidRef = useRef<string | null>(null);
  const resolvedUidRef = useRef<string | null>(null);
  const syncTimerRef = useRef<number | null>(null);
  const lastSyncedFingerprintRef = useRef<string>('');

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [notifications, setNotifications] = useState<GameNotification[]>([]);
  const [activeTutorial, setActiveTutorial] = useState<TutorialStepId | null>(null);
  const [checkpointOptions, setCheckpointOptions] = useState<TempUpgradeOption[] | null>(null);
  const [stageResult, setStageResult] = useState<StageResult | null>(null);

  const notifDedupRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | null = null;
    const initialLang = detectDeviceLanguage();
    applyDocumentLocale(initialLang);

    (async () => {
      try {
        await handleGoogleRedirectResult();
      } catch (err) {
        if (!cancelled) {
          setCloudError(err instanceof Error ? err.message : String(err));
        }
      }

      if (typeof auth.authStateReady === 'function') {
        try {
          await auth.authStateReady();
        } catch {
          // Proceed cleanly to onAuthStateChanged if authStateReady rejects
        }
      }

      const initialUser = auth.currentUser;
      const bootUid = initialUser?.uid ?? null;
      const bootSave = bootUid
        ? (await readExistingSaveData(bootUid)) ?? (await loadSaveData(null))
        : await loadSaveData(null);

      if (cancelled) return;
      saveRef.current = bootSave;
      setSave(bootSave);
      setSelectedStage(bootSave.currentStage);
      audioSystem.updateSettings(bootSave.settings);
      applyDocumentLocale(bootSave.settings.language);

      let prevUid: string | null = bootUid;
      if (initialUser) {
        setAuthUser(initialUser);
        authUidRef.current = initialUser.uid;
      }

      unsubscribe = onAuthStateChanged(auth, async (user) => {
        if (cancelled) return;
        setAuthUser(user);
        const nextUid = user?.uid ?? null;
        authUidRef.current = nextUid;

        if (user) {
          // Do not mark resolvedUidRef until cloud/UID reconciliation succeeds, preventing guest clobbering
          if (resolvedUidRef.current !== nextUid) {
            resolvedUidRef.current = null;
          }
          setCloudSyncing(true);
          setCloudError(null);
          try {
            const guestBaseline = prevUid === null ? saveRef.current : null;
            const loaded = await loadOrInitializeCloudProfile(user, guestBaseline);
            if (cancelled) return;
            resolvedUidRef.current = nextUid;
            saveRef.current = loaded;
            setSave(loaded);
            setSelectedStage(loaded.currentStage);
            audioSystem.updateSettings(loaded.settings);
            applyDocumentLocale(loaded.settings.language);
            lastSyncedFingerprintRef.current = buildSyncFingerprint(loaded);
          } catch (err) {
            if (!cancelled) {
              const fallbackUidSave = await readExistingSaveData(nextUid);
              if (fallbackUidSave) {
                resolvedUidRef.current = nextUid;
                saveRef.current = fallbackUidSave;
                setSave(fallbackUidSave);
                setSelectedStage(fallbackUidSave.currentStage);
                audioSystem.updateSettings(fallbackUidSave.settings);
                applyDocumentLocale(fallbackUidSave.settings.language);
              }
              setCloudError(err instanceof Error ? err.message : String(err));
            }
          } finally {
            if (!cancelled) setCloudSyncing(false);
          }
        } else if (prevUid !== null) {
          resolvedUidRef.current = null;
          const guestSave = await loadSaveData(null);
          if (cancelled) return;
          saveRef.current = guestSave;
          setSave(guestSave);
          setSelectedStage(guestSave.currentStage);
          audioSystem.updateSettings(guestSave.settings);
          applyDocumentLocale(guestSave.settings.language);
          lastSyncedFingerprintRef.current = '';
        }
        prevUid = nextUid;
      });
    })();

    return () => {
      cancelled = true;
      if (unsubscribe) unsubscribe();
      if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (save?.settings.language) {
      applyDocumentLocale(save.settings.language);
    }
  }, [save?.settings.language]);

  const hasSave = Boolean(save);
  useEffect(() => {
    if (!hasSave) {
      audioSystem.setMusicMode('off');
      audioSystem.setEnvironmentAudio(null, false);
      return;
    }
    if (screen === 'TITLE_MENU') {
      audioSystem.setMusicMode('title');
      audioSystem.setEnvironmentAudio(null, false);
    } else if (screen === 'PLAYING') {
      audioSystem.setMusicMode('combat');
    } else {
      audioSystem.setMusicMode('off');
      audioSystem.setEnvironmentAudio(null, false);
    }
    return () => {
      audioSystem.setMusicMode('off');
      audioSystem.setEnvironmentAudio(null, false);
    };
  }, [hasSave, screen]);

  const flushCloudSync = useCallback(async (nextSave: SaveData) => {
    const activeUser = auth.currentUser;
    if (!activeUser || resolvedUidRef.current !== activeUser.uid) return;
    if (syncTimerRef.current) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    lastSyncedFingerprintRef.current = buildSyncFingerprint(nextSave);
    setCloudSyncing(true);
    setCloudError(null);
    try {
      await syncPlayerAndLeaderboard(activeUser, nextSave);
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : String(err));
    } finally {
      setCloudSyncing(false);
    }
  }, []);

  const commitSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSave((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      saveRef.current = next;
      audioSystem.updateSettings(next.settings);

      const activeUid = authUidRef.current;
      const resolvedUid = resolvedUidRef.current;
      // Only write under a Firebase UID once that UID's cloud/local profile has cleanly reconciled
      const persistTargetUid = activeUid && resolvedUid === activeUid ? activeUid : activeUid ? undefined : null;
      if (persistTargetUid !== undefined) {
        persistSaveData(next, persistTargetUid).catch(() => {});
      }

      if (activeUid && resolvedUid === activeUid && auth.currentUser) {
        const fp = buildSyncFingerprint(next);
        if (fp !== lastSyncedFingerprintRef.current) {
          if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
          syncTimerRef.current = window.setTimeout(() => {
            const activeUser = auth.currentUser;
            const latest = saveRef.current;
            if (!activeUser || !latest || resolvedUidRef.current !== activeUser.uid) return;
            lastSyncedFingerprintRef.current = buildSyncFingerprint(latest);
            setCloudSyncing(true);
            syncPlayerAndLeaderboard(activeUser, latest)
              .then(() => setCloudError(null))
              .catch((err) => setCloudError(err instanceof Error ? err.message : String(err)))
              .finally(() => setCloudSyncing(false));
          }, 1600);
        }
      }
      return next;
    });
  }, []);

  const incrementMissions = useCallback((prev: SaveData, updates: Partial<Record<MissionMetric, number>>): SaveData => {
    return incrementSaveMissions(prev, updates);
  }, []);

  const handleMobileMove = useCallback((vx: number, vy: number) => {
    sceneRef.current?.setMobileMove(vx, vy);
  }, []);

  const handleTouchFire = useCallback((held: boolean) => {
    sceneRef.current?.setTouchFire(held);
  }, []);

  const showToast = useCallback(
    (
      message: string,
      tone: 'info' | 'loot' | 'warning' = 'info',
      icon: NotificationIconKind = tone === 'warning' ? 'warning' : tone === 'loot' ? 'loot' : 'info',
      dedupeKey?: string
    ) => {
      const key = dedupeKey || `${tone}:${icon}:${message}`;
      const now = Date.now();
      const last = notifDedupRef.current.get(key) ?? 0;
      if (now - last < 3200) return;
      notifDedupRef.current.set(key, now);

      const id = `${key}_${now}`;
      const note: GameNotification = { id, dedupeKey: key, message, tone, icon, createdAt: now };
      setNotifications((prev) => [...prev.filter((n) => n.dedupeKey !== key).slice(-1), note]);
      window.setTimeout(() => {
        setNotifications((prev) => prev.filter((n) => n.id !== id));
      }, 2600);
    },
    []
  );

  // Esc key to pause/resume during gameplay
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activePanel) {
          setActivePanel(null);
          return;
        }
        if (screen === 'PLAYING' && !checkpointOptions && !stageResult) {
          sceneRef.current?.setSimulationPaused(true);
          setScreen('PAUSED');
        } else if (screen === 'PAUSED') {
          sceneRef.current?.setSimulationPaused(false);
          setScreen('PLAYING');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, activePanel, checkpointOptions, stageResult]);

  const bridge: GameBridge = {
    getSaveData: () => saveRef.current!,
    onHudUpdate: (snapshot) => setHud(snapshot),
    onCheckpointChoices: () => {
      const shuffled = [...TEMP_UPGRADE_POOL].sort(() => Math.random() - 0.5).slice(0, 3);
      setCheckpointOptions(shuffled);
    },
    onStageFinished: (result) => {
      setStageResult(result);
      setActiveTutorial(null);
      setNotifications([]);
      setScreen('STAGE_RESULTS');
      if (saveRef.current) {
        const settled = settleStageCompletion(saveRef.current, result);
        saveRef.current = settled;
        commitSave(() => settled);
        flushCloudSync(settled).catch(() => {});
      } else {
        commitSave((prev) => settleStageCompletion(prev, result));
      }
    },
    onCollectLoot: (payload) => {
      commitSave((prev) => applyImmediateLoot(prev, payload));
    },
    onToast: showToast,
    onTutorialHint: (stepId) => setActiveTutorial(stepId),
    onCompleteTutorial: (stepId) => {
      commitSave((prev) => markTutorialCompleted(prev, stepId));
    },
  };

  const handleStartMission = useCallback(
    (stageNum = selectedStage) => {
      if (!saveRef.current) return;
      audioSystem.playUiClick(680);
      if (isMobileLikeViewport()) {
        tryEnterImmersiveFullscreen().catch(() => {});
      }
      saveRef.current = { ...saveRef.current, currentStage: stageNum };
      commitSave((prev) => ({ ...prev, currentStage: stageNum }));
      setStageResult(null);
      setCheckpointOptions(null);
      setNotifications([]);
      setActiveTutorial(null);
      setActivePanel(null);
      setScreen('PLAYING');
      // Only restart directly if Phaser is already mounted and active (e.g. from Stage Results).
      // When transitioning from TITLE_MENU, PhaserHost mounts fresh and create() starts currentStage.
      if (sceneRef.current?.isSceneActive()) {
        sceneRef.current.startNewStage(stageNum);
      }
    },
    [selectedStage, commitSave]
  );

  if (!save) {
    const initLang = detectDeviceLanguage();
    const initT = getTranslations(initLang);
    return (
      <div dir={initT.meta.dir} className="w-full h-full bg-[#091326] flex items-center justify-center text-cyan-200 text-sm">
        <PortraitFallback language={initLang} />
        {initT.common.initializing}
      </div>
    );
  }

  const armoryActions: TitleArmoryActions = {
    onEquipItem: (item) => {
      audioSystem.playUiClick(760);
      commitSave((prev) => ({
        ...prev,
        equippedSlots: { ...prev.equippedSlots, [item.slot]: item.instanceId },
      }));
    },
    onToggleLock: (instanceId) => {
      audioSystem.playUiClick();
      commitSave((prev) => ({
        ...prev,
        inventory: prev.inventory.map((it) => (it.instanceId === instanceId ? { ...it, locked: !it.locked } : it)),
      }));
    },
    onSalvageItem: (instanceId) => {
      audioSystem.playUiClick(480);
      commitSave((prev) => {
        const target = prev.inventory.find((i) => i.instanceId === instanceId);
        if (!target || target.locked || Object.values(prev.equippedSlots).includes(instanceId)) return prev;
        const rarityIdx = RARITY_ORDER.indexOf(target.rarity) + 1;
        return {
          ...prev,
          coins: prev.coins + rarityIdx * 35,
          craftingMaterials: prev.craftingMaterials + rarityIdx * 3,
          inventory: prev.inventory.filter((i) => i.instanceId !== instanceId),
        };
      });
    },
    onFuseItems: (ids) => {
      commitSave((prev) => {
        const eqSet = new Set(Object.values(prev.equippedSlots).filter(Boolean));
        const items = ids.map((id) => prev.inventory.find((x) => x.instanceId === id)).filter((x): x is EquipmentItem => Boolean(x));
        if (items.length !== 3 || items.some((x) => x.locked || eqSet.has(x.instanceId))) return prev;
        const forged = previewFusionResult(items);
        if (!forged) return prev;
        audioSystem.playLootChime();
        return {
          ...prev,
          inventory: [forged, ...prev.inventory.filter((x) => !ids.includes(x.instanceId))],
        };
      });
    },
    onEquipWeapon: (weaponId) => {
      audioSystem.playUiClick(760);
      commitSave((prev) => ({ ...prev, equippedWeaponId: weaponId }));
    },
    onUpgradeWeapon: (weaponId, key: WeaponUpgradeKey) => {
      commitSave((prev) => {
        const owned = prev.ownedWeapons[weaponId];
        if (!owned) return prev;
        const curLvl = owned.upgrades[key] ?? 0;
        if (curLvl >= WEAPON_UPGRADE_LABELS[key].maxLevel) return prev;
        const cost = getWeaponUpgradeCost(key, curLvl);
        if (prev.coins < cost) return prev;
        audioSystem.playLootChime();
        const next = {
          ...prev,
          coins: prev.coins - cost,
          ownedWeapons: {
            ...prev.ownedWeapons,
            [weaponId]: {
              ...owned,
              level: owned.level + 1,
              upgrades: { ...owned.upgrades, [key]: curLvl + 1 },
            },
          },
        };
        return incrementMissions(next, { weapons_upgraded: 1 });
      });
    },
    onUpgradeCharacter: (key: CharacterUpgradeKey) => {
      commitSave((prev) => {
        const cur = prev.characterUpgrades[key] ?? 0;
        if (cur >= CHARACTER_UPGRADE_CONFIG[key].maxLevel) return prev;
        const cost = getCharacterUpgradeCost(key, cur);
        if (prev.coins < cost) return prev;
        audioSystem.playLootChime();
        const next = {
          ...prev,
          coins: prev.coins - cost,
          characterUpgrades: { ...prev.characterUpgrades, [key]: cur + 1 },
        };
        return incrementMissions(next, { weapons_upgraded: 1 });
      });
    },
    onUnlockAbility: (id: AbilityId) => {
      commitSave((prev) => {
        const cfg = ABILITIES_CATALOG[id];
        if (prev.abilities[id].unlocked || prev.coins < cfg.unlockCostCoins) return prev;
        audioSystem.playLootChime();
        return {
          ...prev,
          coins: prev.coins - cfg.unlockCostCoins,
          abilities: { ...prev.abilities, [id]: { ...prev.abilities[id], unlocked: true } },
        };
      });
    },
    onUpgradeAbility: (id: AbilityId) => {
      commitSave((prev) => {
        const cur = prev.abilities[id];
        const cost = 220 * cur.level;
        if (!cur.unlocked || cur.level >= ABILITIES_CATALOG[id].maxLevel || prev.coins < cost) return prev;
        audioSystem.playLootChime();
        return {
          ...prev,
          coins: prev.coins - cost,
          abilities: { ...prev.abilities, [id]: { ...cur, level: cur.level + 1 } },
        };
      });
    },
    onEquipAbility: (slot, id) => {
      audioSystem.playUiClick();
      commitSave((prev) => {
        const next: [AbilityId, AbilityId] = [...prev.equippedAbilities] as [AbilityId, AbilityId];
        next[slot] = id;
        return { ...prev, equippedAbilities: next };
      });
    },
  };

  const storeActions: TitleStoreActions = {
    onBuyWeapon: (weaponId) => {
      const cfg = WEAPONS_CATALOG[weaponId];
      if (!cfg) return;
      commitSave((prev) => {
        if (prev.ownedWeapons[weaponId]) return prev;
        if (cfg.purchaseCostGems) {
          if (prev.gems < cfg.purchaseCostGems) return prev;
          audioSystem.playLootChime();
          return {
            ...prev,
            gems: prev.gems - cfg.purchaseCostGems,
            equippedWeaponId: weaponId,
            ownedWeapons: { ...prev.ownedWeapons, [weaponId]: createInitialOwnedWeapon(weaponId) },
          };
        }
        if (prev.coins < cfg.purchaseCostCoins) return prev;
        audioSystem.playLootChime();
        return {
          ...prev,
          coins: prev.coins - cfg.purchaseCostCoins,
          equippedWeaponId: weaponId,
          ownedWeapons: { ...prev.ownedWeapons, [weaponId]: createInitialOwnedWeapon(weaponId) },
        };
      });
    },
    onBuyEquipment: (templateId) => {
      const tpl = EQUIPMENT_TEMPLATES.find((item) => item.templateId === templateId);
      if (!tpl) return;
      commitSave((prev) => {
        if (prev.coins < tpl.purchaseCostCoins) return prev;
        const item = instantiateEquipment(tpl.templateId, 'Common', 1);
        audioSystem.playLootChime();
        const next = {
          ...prev,
          coins: prev.coins - tpl.purchaseCostCoins,
          inventory: [item, ...prev.inventory],
        };
        return incrementMissions(next, { equipment_collected: 1 });
      });
    },
    onBuyPackage: (pkg: StorePackage) => {
      if (!saveRef.current || saveRef.current.gems < pkg.gemCost) return null;
      const loc = getTranslations(saveRef.current.settings.language);
      const created: EquipmentItem[] = [];
      let summary = `${pkg.materialsBonus} ${loc.common.materials}`;

      if (pkg.rewardType === 'coins' && pkg.coinAmount) {
        summary = `+${pkg.coinAmount.toLocaleString()} ${loc.common.coins} · +${pkg.materialsBonus} ${loc.common.materials}`;
        commitSave((prev) => ({
          ...prev,
          gems: prev.gems - pkg.gemCost,
          coins: prev.coins + pkg.coinAmount!,
          craftingMaterials: prev.craftingMaterials + pkg.materialsBonus,
        }));
        audioSystem.playLootChime();
        return { summary, items: [] };
      }

      const normalTemplates = EQUIPMENT_TEMPLATES.filter((e) => !e.ruinExclusive);
      const count = pkg.rewardType === 'equipment_crate' ? 2 : pkg.rewardType === 'set_crate' ? 3 : 1;
      const setChoices = ['assault', 'recon', 'heavy'] as const;
      const pickedSet = setChoices[Math.floor(Math.random() * setChoices.length)];

      for (let i = 0; i < count; i++) {
        const rarity = rollRarity(pkg.rarityWeights);
        const pool =
          pkg.rewardType === 'set_crate'
            ? normalTemplates.filter((e) => e.setId === pickedSet)
            : pkg.rewardType === 'special_crate'
              ? EQUIPMENT_TEMPLATES
              : normalTemplates;
        const tpl = pool[Math.floor(Math.random() * pool.length)];
        created.push(instantiateEquipment(tpl.templateId, rarity, Math.max(1, saveRef.current.highestCompletedStage)));
      }

      let bonusKey: KeyType | null = null;
      if (pkg.rewardType === 'elite_crate') bonusKey = 'vault';
      if (pkg.rewardType === 'special_crate') bonusKey = 'classified';

      summary = `${created.length}× · +${pkg.materialsBonus} ${loc.common.materials}${
        bonusKey ? ` · +1 ${loc.enums.keys[bonusKey]}` : ''
      }`;
      commitSave((prev) => {
        const nextKeys = { ...prev.keys };
        if (bonusKey) nextKeys[bonusKey] = (nextKeys[bonusKey] ?? 0) + 1;
        const next = {
          ...prev,
          gems: prev.gems - pkg.gemCost,
          coins: prev.coins + (pkg.rewardType === 'weapon_crate' ? 250 : 0),
          craftingMaterials: prev.craftingMaterials + pkg.materialsBonus,
          keys: nextKeys,
          inventory: [...created, ...prev.inventory],
        };
        return incrementMissions(next, { equipment_collected: created.length });
      });
      audioSystem.playLootChime();
      return { summary, items: created };
    },
    onBuyKey: (keyType, gemCost) => {
      commitSave((prev) => {
        if (prev.gems < gemCost) return prev;
        audioSystem.playLootChime();
        return {
          ...prev,
          gems: prev.gems - gemCost,
          keys: { ...prev.keys, [keyType]: (prev.keys[keyType] ?? 0) + 1 },
        };
      });
    },
  };

  const handleClaimMission = (missionId: string) => {
    commitSave((prev) => {
      const m = prev.missions.find((x) => x.id === missionId);
      if (!m || m.claimed || m.progress < m.target) return prev;
      audioSystem.playLootChime();
      return {
        ...prev,
        coins: prev.coins + m.rewardCoins,
        gems: prev.gems + m.rewardGems,
        competitiveScore: prev.competitiveScore + m.rewardScore,
        craftingMaterials: prev.craftingMaterials + m.rewardMaterials,
        missions: prev.missions.map((x) => (x.id === missionId ? { ...x, claimed: true } : x)),
      };
    });
  };

  const settingsActions: TitleSettingsActions = {
    onUpdateSettings: (nextSettings: GameSettings) => {
      if (saveRef.current) {
        saveRef.current = { ...saveRef.current, settings: nextSettings };
      }
      commitSave((prev) => ({ ...prev, settings: nextSettings }));
      if (sceneRef.current?.isSceneActive()) {
        sceneRef.current.refreshPlayerAppearanceAndStats();
      }
    },
    onResetSave: () => {
      resetSaveData(authUidRef.current).then((fresh) => {
        sceneRef.current = null;
        saveRef.current = fresh;
        setSave(fresh);
        setSelectedStage(1);
        setActivePanel(null);
        setScreen('TITLE_MENU');
        if (auth.currentUser) {
          flushCloudSync(fresh).catch(() => {});
        }
      });
    },
  };

  const t = getTranslations(save.settings.language);

  return (
    <div dir={t.meta.dir} className="relative w-full h-full overflow-hidden bg-[#091326]">
      <PortraitFallback language={save.settings.language} />

      {screen === 'TITLE_MENU' && (
        <TitleScreen
          save={save}
          currentUid={authUser?.uid ?? null}
          selectedStage={selectedStage}
          onSelectStage={setSelectedStage}
          onStartMission={() => handleStartMission(selectedStage)}
          onOpenCampaignMap={() => {
            audioSystem.playUiClick();
            setActivePanel('campaign');
          }}
          onOpenPanel={(panel) => {
            audioSystem.playUiClick();
            setActivePanel(panel);
          }}
          armoryActions={armoryActions}
          storeActions={storeActions}
          onClaimMission={handleClaimMission}
          settingsActions={settingsActions}
        />
      )}

      {(screen === 'PLAYING' || screen === 'PAUSED' || screen === 'STAGE_RESULTS') && (
        <div className="relative w-full h-full">
          <PhaserHost
            bridge={bridge}
            onSceneReady={(scene) => {
              sceneRef.current = scene;
            }}
          />

          {hud && screen === 'PLAYING' && (
            <>
              <MobileControls
                settings={save.settings}
                onMoveVector={handleMobileMove}
                onFireHeld={handleTouchFire}
              />
              <CombatHUD
                hud={hud}
                save={save}
                notifications={notifications}
                activeTutorial={activeTutorial}
                onDismissTutorial={() => setActiveTutorial(null)}
                onPause={() => {
                  sceneRef.current?.setSimulationPaused(true);
                  setScreen('PAUSED');
                }}
                onToggleMute={() => {
                  commitSave((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, muted: !prev.settings.muted },
                  }));
                }}
                onCyclePriority={(next: TargetPriority) => {
                  audioSystem.playUiClick(740);
                  commitSave((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, targetPriority: next },
                  }));
                }}
                onUseAbility={(slot) => sceneRef.current?.triggerAbilitySlot(slot)}
                onInteract={() => sceneRef.current?.triggerInteract()}
              />
            </>
          )}

          {/* Checkpoint Temp Upgrade Modal */}
          {checkpointOptions && (
            <TempUpgradeModal
              language={save.settings.language}
              options={checkpointOptions}
              onSelect={(opt) => {
                setCheckpointOptions(null);
                sceneRef.current?.applyTempUpgrade(opt);
              }}
            />
          )}

          {/* Pause Overlay */}
          {screen === 'PAUSED' && !activePanel && (
            <div className="fixed inset-0 z-30 bg-[#050a14]/80 flex items-center justify-center p-4 safe-area-overlay">
              <div className="w-full max-w-sm scifi-panel scifi-chamfer border-2 border-cyan-500/55 rounded-xl p-6 space-y-4">
                <h2 className="font-display text-2xl font-bold text-cyan-300 text-center">{t.pause.title}</h2>
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      sceneRef.current?.setSimulationPaused(false);
                      setScreen('PLAYING');
                    }}
                    className="w-full py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 border-2 border-slate-950 shadow-[0_3px_0_#083344] font-bold text-sm cursor-pointer"
                  >
                    {t.pause.resume}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivePanel('armory')}
                    className="w-full py-2.5 rounded-xl bg-[#091326] hover:bg-[#16284a] border-2 border-cyan-500/35 text-slate-100 font-semibold text-sm cursor-pointer"
                  >
                    {t.pause.armory}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivePanel('settings')}
                    className="w-full py-2.5 rounded-xl bg-[#091326] hover:bg-[#16284a] border-2 border-cyan-500/35 text-slate-100 font-semibold text-sm cursor-pointer"
                  >
                    {t.pause.settings}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sceneRef.current = null;
                      setScreen('TITLE_MENU');
                      setHud(null);
                    }}
                    className="w-full py-2.5 rounded-xl bg-rose-950/75 hover:bg-rose-900 border-2 border-rose-500/55 text-rose-100 font-semibold text-sm cursor-pointer"
                  >
                    {t.pause.abort}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Stage Results */}
          {screen === 'STAGE_RESULTS' && stageResult && (
            <StageResultsModal
              language={save.settings.language}
              result={stageResult}
              onContinueNext={() => {
                const next = stageResult.stageNumber + 1;
                setSelectedStage(next);
                handleStartMission(next);
              }}
              onRetryStage={() => handleStartMission(stageResult.stageNumber)}
              onReturnBase={() => {
                sceneRef.current = null;
                setStageResult(null);
                setSelectedStage(stageResult.victory ? stageResult.stageNumber + 1 : stageResult.stageNumber);
                setScreen('TITLE_MENU');
                setHud(null);
              }}
            />
          )}
        </div>
      )}

      {/* Command Modals */}
      {activePanel === 'armory' && (
        <ArmoryModal
          save={save}
          onClose={() => {
            setActivePanel(null);
            sceneRef.current?.refreshPlayerAppearanceAndStats();
          }}
          {...armoryActions}
        />
      )}

      {activePanel === 'store' && (
        <StoreModal
          save={save}
          onClose={() => setActivePanel(null)}
          {...storeActions}
        />
      )}

      {activePanel === 'missions' && (
        <MissionsModal
          save={save}
          onClose={() => setActivePanel(null)}
          onClaimMission={handleClaimMission}
        />
      )}

      {activePanel === 'profile' && (
        <ProfileModal
          save={save}
          authUser={authUser}
          authBusy={authBusy}
          cloudSyncing={cloudSyncing}
          cloudError={cloudError}
          onClose={() => setActivePanel(null)}
          onSelectAvatar={(avatarId) => {
            audioSystem.playUiClick(740);
            const cleanedAvatar = sanitizeAvatarId(avatarId);
            if (saveRef.current) {
              const next = { ...saveRef.current, avatarId: cleanedAvatar };
              saveRef.current = next;
              commitSave(() => next);
              flushCloudSync(next).catch(() => {});
            } else {
              commitSave((prev) => ({ ...prev, avatarId: cleanedAvatar }));
            }
          }}
          onUpdateCallsign={(callsign) => {
            audioSystem.playUiClick();
            const cleaned = sanitizeCallsign(callsign);
            if (saveRef.current) {
              const next = { ...saveRef.current, callsign: cleaned };
              saveRef.current = next;
              commitSave(() => next);
              flushCloudSync(next).catch(() => {});
            } else {
              commitSave((prev) => ({ ...prev, callsign: cleaned }));
            }
          }}
          onSignInGoogle={async () => {
            setAuthBusy(true);
            setCloudError(null);
            try {
              await signInWithGoogleAccount();
            } catch (err) {
              setCloudError(err instanceof Error ? err.message : String(err));
            } finally {
              setAuthBusy(false);
            }
          }}
          onSignOut={async () => {
            if (syncTimerRef.current) {
              window.clearTimeout(syncTimerRef.current);
              syncTimerRef.current = null;
            }
            setAuthBusy(true);
            setCloudError(null);
            try {
              await signOutAccount();
            } catch (err) {
              setCloudError(err instanceof Error ? err.message : String(err));
            } finally {
              setAuthBusy(false);
            }
          }}
          onSyncNow={() => {
            if (saveRef.current) {
              flushCloudSync(saveRef.current).catch(() => {});
            }
          }}
        />
      )}

      {activePanel === 'online' && (
        <OnlineModal
          save={save}
          currentUid={authUser?.uid ?? null}
          onClose={() => setActivePanel(null)}
          onOpenProfile={() => setActivePanel('profile')}
        />
      )}

      {activePanel === 'settings' && (
        <SettingsModal
          save={save}
          onClose={() => setActivePanel(null)}
          {...settingsActions}
        />
      )}

      {activePanel === 'campaign' && (
        <CampaignMapModal
          save={save}
          selectedStage={selectedStage}
          onSelectStage={(stage) => {
            audioSystem.playUiClick();
            setSelectedStage(stage);
          }}
          onLaunchStage={(stage) => {
            setSelectedStage(stage);
            handleStartMission(stage);
          }}
          onClose={() => setActivePanel(null)}
        />
      )}
    </div>
  );
}
