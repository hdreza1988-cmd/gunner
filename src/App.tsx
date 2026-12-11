import { useCallback, useEffect, useRef, useState } from 'react';
import { ArmoryModal } from './components/ArmoryModal';
import { CombatHUD } from './components/CombatHUD';
import { MobileControls } from './components/MobileControls';
import { MissionsModal } from './components/MissionsModal';
import { OnlineModal } from './components/OnlineModal';
import { PortraitFallback } from './components/PortraitFallback';
import { SettingsModal } from './components/SettingsModal';
import { StageResultsModal } from './components/StageResultsModal';
import { StoreModal } from './components/StoreModal';
import { TempUpgradeModal } from './components/TempUpgradeModal';
import { TitleScreen } from './components/TitleScreen';
import { ABILITIES_CATALOG, CHARACTER_UPGRADE_CONFIG, TEMP_UPGRADE_POOL, getCharacterUpgradeCost } from './data/abilities';
import { EQUIPMENT_TEMPLATES, RARITY_ORDER, instantiateEquipment, previewFusionResult } from './data/equipment';
import { StorePackage } from './data/packages';
import { WEAPONS_CATALOG, WEAPON_UPGRADE_LABELS, createInitialOwnedWeapon, getWeaponUpgradeCost } from './data/weapons';
import { GameBridge, PhaserGameScene } from './game/PhaserGameScene';
import { PhaserHost } from './game/PhaserHost';
import { applyDocumentLocale, detectDeviceLanguage, getTranslations } from './i18n';
import { audioSystem } from './systems/audioSystem';
import { loadSaveData, persistSaveData, resetSaveData } from './systems/persistence';
import {
  AbilityId,
  CharacterUpgradeKey,
  EquipmentItem,
  GameScreen,
  GameSettings,
  HudSnapshot,
  KeyType,
  LanguageCode,
  MissionMetric,
  Rarity,
  SaveData,
  StageResult,
  TargetPriority,
  TempUpgradeOption,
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

export default function App() {
  const [save, setSave] = useState<SaveData | null>(null);
  const saveRef = useRef<SaveData | null>(null);
  const sceneRef = useRef<PhaserGameScene | null>(null);

  const [screen, setScreen] = useState<GameScreen>('TITLE_MENU');
  const [selectedStage, setSelectedStage] = useState(1);
  const [activePanel, setActivePanel] = useState<'armory' | 'store' | 'missions' | 'online' | 'settings' | null>(null);

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [toast, setToast] = useState<{ message: string; tone: 'info' | 'loot' | 'warning' } | null>(null);
  const [checkpointOptions, setCheckpointOptions] = useState<TempUpgradeOption[] | null>(null);
  const [stageResult, setStageResult] = useState<StageResult | null>(null);

  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const initialLang = detectDeviceLanguage();
    applyDocumentLocale(initialLang);
    loadSaveData().then((loaded) => {
      saveRef.current = loaded;
      setSave(loaded);
      setSelectedStage(loaded.currentStage);
      audioSystem.updateSettings(loaded.settings);
      applyDocumentLocale(loaded.settings.language);
    });
  }, []);

  useEffect(() => {
    if (save?.settings.language) {
      applyDocumentLocale(save.settings.language);
    }
  }, [save?.settings.language]);

  const commitSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSave((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      saveRef.current = next;
      audioSystem.updateSettings(next.settings);
      persistSaveData(next).catch(() => {});
      return next;
    });
  }, []);

  const incrementMissions = useCallback((prev: SaveData, updates: Partial<Record<MissionMetric, number>>): SaveData => {
    const nextMissions = prev.missions.map((m) => {
      const add = updates[m.metric];
      if (!add) return m;
      return { ...m, progress: Math.min(m.target, m.progress + add) };
    });
    return { ...prev, missions: nextMissions };
  }, []);

  const showToast = useCallback((message: string, tone: 'info' | 'loot' | 'warning' = 'info') => {
    setToast({ message, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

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
      setScreen('STAGE_RESULTS');
      commitSave((prev) => {
        const nextStage = result.victory ? Math.max(prev.highestCompletedStage, result.stageNumber) : prev.highestCompletedStage;
        const prevFast = prev.records.fastestStageClearSec[result.stageNumber];
        const prevBest = prev.records.bestStageScore[result.stageNumber] ?? 0;

        let next: SaveData = {
          ...prev,
          highestCompletedStage: nextStage,
          currentStage: result.victory ? result.stageNumber + 1 : prev.currentStage,
          coins: prev.coins + (result.victory ? result.coinsEarned : Math.round(result.coinsEarned * 0.35)),
          gems: prev.gems + result.gemsEarned,
          competitiveScore: prev.competitiveScore + (result.victory ? result.scoreEarned : 0),
          craftingMaterials: prev.craftingMaterials + result.materialsEarned,
          records: {
            ...prev.records,
            totalDamageDealt: prev.records.totalDamageDealt + result.damageDealt,
            totalStagesCompleted: prev.records.totalStagesCompleted + (result.victory ? 1 : 0),
            fastestStageClearSec: result.victory
              ? {
                  ...prev.records.fastestStageClearSec,
                  [result.stageNumber]: prevFast ? Math.min(prevFast, result.completionTimeSec) : result.completionTimeSec,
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
        if (result.victory) {
          next = incrementMissions(next, { stages_completed: 1 });
        }
        return next;
      });
    },
    onCollectLoot: (payload) => {
      commitSave((prev) => {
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

        let next: SaveData = {
          ...prev,
          coins: prev.coins + (payload.coins ?? 0),
          gems: prev.gems + (payload.gems ?? 0),
          competitiveScore: prev.competitiveScore + (payload.score ?? 0),
          craftingMaterials: prev.craftingMaterials + (payload.materials ?? 0),
          keys: nextKeys,
          keyPityCounter: nextPity,
          inventory: payload.item ? [payload.item, ...prev.inventory] : prev.inventory,
          openedRuins: payload.ruinOpenedId && !prev.openedRuins.includes(payload.ruinOpenedId)
            ? [...prev.openedRuins, payload.ruinOpenedId]
            : prev.openedRuins,
          discoveredRuins: payload.ruinDiscoveredId && !prev.discoveredRuins.includes(payload.ruinDiscoveredId)
            ? [...prev.discoveredRuins, payload.ruinDiscoveredId]
            : prev.discoveredRuins,
          records: {
            ...prev.records,
            totalKills: prev.records.totalKills + (payload.kills ?? 0),
            totalElitesKilled: prev.records.totalElitesKilled + (payload.elites ?? 0),
            totalBossesDefeated: prev.records.totalBossesDefeated + (payload.bosses ?? 0),
            totalDamageDealt: prev.records.totalDamageDealt + (payload.damageDealt ?? 0),
          },
        };

        next = incrementMissions(next, {
          kills: payload.kills,
          elites_killed: payload.elites,
          bosses_killed: payload.bosses,
          coins_earned: payload.coins,
          ruins_opened: payload.ruinOpenedId ? 1 : undefined,
          equipment_collected: payload.item ? 1 : undefined,
        });
        return next;
      });
    },
    onToast: showToast,
  };

  const handleStartMission = useCallback(
    (stageNum = selectedStage) => {
      if (!saveRef.current) return;
      audioSystem.playUiClick(680);
      commitSave((prev) => ({ ...prev, currentStage: stageNum }));
      setStageResult(null);
      setCheckpointOptions(null);
      setActivePanel(null);
      setScreen('PLAYING');
      // If Phaser is already mounted, restart stage on next frame
      window.setTimeout(() => {
        sceneRef.current?.startNewStage(stageNum);
      }, 40);
    },
    [selectedStage, commitSave]
  );

  if (!save) {
    const initLang = detectDeviceLanguage();
    const initT = getTranslations(initLang);
    return (
      <div dir={initT.meta.dir} className="w-full h-full bg-[#0B0E11] flex items-center justify-center text-stone-300 text-sm">
        <PortraitFallback language={initLang} />
        {initT.common.initializing}
      </div>
    );
  }

  const t = getTranslations(save.settings.language);

  return (
    <div dir={t.meta.dir} className="relative w-full h-full overflow-hidden bg-[#0B0E11]">
      <PortraitFallback language={save.settings.language} />

      {screen === 'TITLE_MENU' && (
        <TitleScreen
          save={save}
          selectedStage={selectedStage}
          onSelectStage={setSelectedStage}
          onStartMission={() => handleStartMission(selectedStage)}
          onOpenPanel={(panel) => {
            audioSystem.playUiClick();
            setActivePanel(panel);
          }}
          onChangeLanguage={(language: LanguageCode) => {
            audioSystem.playUiClick();
            commitSave((prev) => ({
              ...prev,
              settings: { ...prev.settings, language },
            }));
          }}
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
                onMoveVector={(vx, vy) => sceneRef.current?.setMobileMove(vx, vy)}
                onFireHeld={(held) => sceneRef.current?.setTouchFire(held)}
              />
              <CombatHUD
                hud={hud}
                save={save}
                toast={toast}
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
            <div className="fixed inset-0 z-30 bg-black/75 flex items-center justify-center p-4 safe-area-overlay">
              <div className="w-full max-w-sm bg-[#14191F] border border-stone-700 rounded-md p-6 space-y-4">
                <h2 className="font-display text-2xl font-bold text-stone-100 text-center">{t.pause.title}</h2>
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      sceneRef.current?.setSimulationPaused(false);
                      setScreen('PLAYING');
                    }}
                    className="w-full py-2.5 rounded bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold text-sm cursor-pointer"
                  >
                    {t.pause.resume}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivePanel('armory')}
                    className="w-full py-2.5 rounded bg-stone-800 hover:bg-stone-700 text-stone-100 font-semibold text-sm cursor-pointer"
                  >
                    {t.pause.armory}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivePanel('settings')}
                    className="w-full py-2.5 rounded bg-stone-800 hover:bg-stone-700 text-stone-100 font-semibold text-sm cursor-pointer"
                  >
                    {t.pause.settings}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setScreen('TITLE_MENU');
                      setHud(null);
                    }}
                    className="w-full py-2.5 rounded bg-red-950/70 hover:bg-red-900 border border-red-800 text-red-200 font-semibold text-sm cursor-pointer"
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
          onEquipItem={(item) => {
            audioSystem.playUiClick(760);
            commitSave((prev) => ({
              ...prev,
              equippedSlots: { ...prev.equippedSlots, [item.slot]: item.instanceId },
            }));
          }}
          onToggleLock={(instanceId) => {
            audioSystem.playUiClick();
            commitSave((prev) => ({
              ...prev,
              inventory: prev.inventory.map((it) => (it.instanceId === instanceId ? { ...it, locked: !it.locked } : it)),
            }));
          }}
          onSalvageItem={(instanceId) => {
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
          }}
          onFuseItems={(ids) => {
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
          }}
          onEquipWeapon={(weaponId) => {
            audioSystem.playUiClick(760);
            commitSave((prev) => ({ ...prev, equippedWeaponId: weaponId }));
          }}
          onUpgradeWeapon={(weaponId, key: WeaponUpgradeKey) => {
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
          }}
          onUpgradeCharacter={(key: CharacterUpgradeKey) => {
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
          }}
          onUnlockAbility={(id: AbilityId) => {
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
          }}
          onUpgradeAbility={(id: AbilityId) => {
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
          }}
          onEquipAbility={(slot, id) => {
            audioSystem.playUiClick();
            commitSave((prev) => {
              const next: [AbilityId, AbilityId] = [...prev.equippedAbilities] as [AbilityId, AbilityId];
              next[slot] = id;
              return { ...prev, equippedAbilities: next };
            });
          }}
        />
      )}

      {activePanel === 'store' && (
        <StoreModal
          save={save}
          onClose={() => setActivePanel(null)}
          onBuyWeapon={(weaponId) => {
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
          }}
          onBuyEquipment={(templateId) => {
            const tpl = EQUIPMENT_TEMPLATES.find((t) => t.templateId === templateId);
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
          }}
          onBuyPackage={(pkg: StorePackage) => {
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
          }}
          onBuyKey={(keyType, gemCost) => {
            commitSave((prev) => {
              if (prev.gems < gemCost) return prev;
              audioSystem.playLootChime();
              return {
                ...prev,
                gems: prev.gems - gemCost,
                keys: { ...prev.keys, [keyType]: (prev.keys[keyType] ?? 0) + 1 },
              };
            });
          }}
        />
      )}

      {activePanel === 'missions' && (
        <MissionsModal
          save={save}
          onClose={() => setActivePanel(null)}
          onClaimMission={(missionId) => {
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
          }}
        />
      )}

      {activePanel === 'online' && <OnlineModal save={save} onClose={() => setActivePanel(null)} />}

      {activePanel === 'settings' && (
        <SettingsModal
          save={save}
          onClose={() => setActivePanel(null)}
          onUpdateSettings={(nextSettings: GameSettings) => {
            commitSave((prev) => ({ ...prev, settings: nextSettings }));
            window.setTimeout(() => sceneRef.current?.refreshPlayerAppearanceAndStats(), 0);
          }}
          onUpdateCallsign={(callsign) => {
            audioSystem.playUiClick();
            commitSave((prev) => ({ ...prev, callsign }));
          }}
          onResetSave={() => {
            resetSaveData().then((fresh) => {
              saveRef.current = fresh;
              setSave(fresh);
              setSelectedStage(1);
              setActivePanel(null);
              setScreen('TITLE_MENU');
            });
          }}
        />
      )}
    </div>
  );
}
