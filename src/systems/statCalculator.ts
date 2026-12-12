import { CHARACTER_UPGRADE_CONFIG } from '../data/abilities';
import { EQUIPMENT_SETS } from '../data/equipment';
import { WEAPONS_CATALOG, createInitialOwnedWeapon } from '../data/weapons';
import {
  ComputedPlayerStats,
  EquipmentItem,
  EquipmentSetId,
  EquipmentSlot,
  SaveData,
  StatModifiers,
  TempUpgradeOption,
} from '../types/game';

function mergeModifiers(target: StatModifiers, mod?: StatModifiers) {
  if (!mod) return;
  target.maxHealth = (target.maxHealth ?? 0) + (mod.maxHealth ?? 0);
  target.armor = (target.armor ?? 0) + (mod.armor ?? 0);
  target.damageReduction = (target.damageReduction ?? 0) + (mod.damageReduction ?? 0);
  target.attackDamagePct = (target.attackDamagePct ?? 0) + (mod.attackDamagePct ?? 0);
  target.attackDamageFlat = (target.attackDamageFlat ?? 0) + (mod.attackDamageFlat ?? 0);
  target.movementSpeedPct = (target.movementSpeedPct ?? 0) + (mod.movementSpeedPct ?? 0);
  target.fireRatePct = (target.fireRatePct ?? 0) + (mod.fireRatePct ?? 0);
  target.reloadSpeedPct = (target.reloadSpeedPct ?? 0) + (mod.reloadSpeedPct ?? 0);
  target.magazineBonus = (target.magazineBonus ?? 0) + (mod.magazineBonus ?? 0);
  target.accuracyBonus = (target.accuracyBonus ?? 0) + (mod.accuracyBonus ?? 0);
  target.critChanceBonus = (target.critChanceBonus ?? 0) + (mod.critChanceBonus ?? 0);
  target.detectionRangeBonus = (target.detectionRangeBonus ?? 0) + (mod.detectionRangeBonus ?? 0);
}

export function getEffectiveWeaponStats(save: SaveData) {
  const cfg = WEAPONS_CATALOG[save.equippedWeaponId] ?? WEAPONS_CATALOG.m9_service;
  const owned = save.ownedWeapons[cfg.id] ?? createInitialOwnedWeapon(cfg.id);
  const up = owned.upgrades;

  const damage = Math.round(cfg.damage * (1 + up.damage * 0.11));
  const fireRate = Number((cfg.fireRate * (1 + up.fireRate * 0.08)).toFixed(2));
  const magazineCapacity = cfg.magazineCapacity + up.magazine * (cfg.category === 'Pistol' ? 1 : cfg.category === 'Sniper Rifle' ? 1 : 2);
  const reloadTime = Number(Math.max(0.55, cfg.reloadTime / (1 + up.reloadSpeed * 0.09)).toFixed(2));
  const accuracy = Number(Math.min(0.99, cfg.accuracy + up.accuracy * 0.015).toFixed(3));
  const critChance = Number(Math.min(0.75, cfg.critChance + up.special * 0.025).toFixed(3));

  const weaponPower = Math.round(
    damage * fireRate * 1.4 +
      magazineCapacity * 3 +
      accuracy * 65 +
      critChance * 210 +
      cfg.effectiveRange * 0.12 +
      (cfg.pellets ? (cfg.pellets - 1) * 28 : 0)
  );

  return {
    cfg,
    owned,
    damage,
    fireRate,
    magazineCapacity,
    reloadTime,
    accuracy,
    critChance,
    weaponPower,
  };
}

export function computePlayerStats(
  save: SaveData,
  tempUpgrades: TempUpgradeOption[] = [],
  adrenalineActive = false,
  overrideSlots?: Record<EquipmentSlot, string | null>
): ComputedPlayerStats {
  const slots = overrideSlots ?? save.equippedSlots;
  const mods: StatModifiers = {};

  // Character permanent upgrades
  const cu = save.characterUpgrades;
  mods.maxHealth = cu.maxHealth * CHARACTER_UPGRADE_CONFIG.maxHealth.perLevel;
  mods.attackDamagePct = (cu.attackDamage * CHARACTER_UPGRADE_CONFIG.attackDamage.perLevel) / 100;
  mods.movementSpeedPct = (cu.movementSpeed * CHARACTER_UPGRADE_CONFIG.movementSpeed.perLevel) / 100;
  mods.fireRatePct = (cu.fireRate * CHARACTER_UPGRADE_CONFIG.fireRate.perLevel) / 100;
  mods.reloadSpeedPct = (cu.reloadSpeed * CHARACTER_UPGRADE_CONFIG.reloadSpeed.perLevel) / 100;
  mods.magazineBonus = cu.magazineCapacity * CHARACTER_UPGRADE_CONFIG.magazineCapacity.perLevel;
  mods.armor = cu.armor * CHARACTER_UPGRADE_CONFIG.armor.perLevel;
  mods.critChanceBonus = (cu.critChance * CHARACTER_UPGRADE_CONFIG.critChance.perLevel) / 100;

  // Equipped 5 items
  const setCounts: Record<EquipmentSetId, number> = {
    assault: 0,
    recon: 0,
    heavy: 0,
    freelance: 0,
  };

  let equipmentPower = 0;
  const itemById = new Map(save.inventory.map((it) => [it.instanceId, it]));

  (Object.keys(slots) as EquipmentSlot[]).forEach((slot) => {
    const id = slots[slot];
    if (!id) return;
    const item = itemById.get(id);
    if (!item) return;
    mergeModifiers(mods, item.primaryStat);
    mergeModifiers(mods, item.secondaryStat);
    setCounts[item.setId] = (setCounts[item.setId] ?? 0) + 1;
    equipmentPower += item.powerRating;
  });

  // Set Bonuses
  const activeSets: ComputedPlayerStats['activeSets'] = [];
  (Object.keys(setCounts) as EquipmentSetId[]).forEach((setId) => {
    const count = setCounts[setId];
    if (count < 2) return;
    const def = EQUIPMENT_SETS[setId];
    const unlockedTiers: number[] = [];
    const activeEffects: string[] = [];

    if (count >= 2) {
      unlockedTiers.push(2);
      mergeModifiers(mods, def.tiers[2].modifiers);
      activeEffects.push(def.tiers[2].label);
    }
    if (count >= 3) {
      unlockedTiers.push(3);
      mergeModifiers(mods, def.tiers[3].modifiers);
      activeEffects.push(def.tiers[3].label);
    }
    if (count >= 4) {
      unlockedTiers.push(4);
      mergeModifiers(mods, def.tiers[4].modifiers);
      activeEffects.push(def.tiers[4].label);
    }
    if (count >= 5) {
      unlockedTiers.push(5);
      mergeModifiers(mods, def.tiers[5].modifiers);
      activeEffects.push(def.tiers[5].label);
    }

    equipmentPower += unlockedTiers.length * 32;
    activeSets.push({
      setId,
      name: def.name,
      count,
      unlockedTiers,
      activeEffects,
    });
  });

  // Temporary Stage Upgrades
  for (const tmp of tempUpgrades) {
    mergeModifiers(mods, tmp.modifiers);
  }

  // Adrenaline active buff
  if (adrenalineActive) {
    mods.movementSpeedPct = (mods.movementSpeedPct ?? 0) + 0.28;
    mods.fireRatePct = (mods.fireRatePct ?? 0) + 0.25;
    mods.reloadSpeedPct = (mods.reloadSpeedPct ?? 0) + 0.3;
  }

  const wep = getEffectiveWeaponStats(save);

  const maxHealth = Math.round(110 + (mods.maxHealth ?? 0));
  const armor = Math.round(6 + (mods.armor ?? 0));
  const damageReduction = Number(Math.min(0.68, (mods.damageReduction ?? 0) + armor / (armor + 140)).toFixed(3));
  const attackDamage = Math.round((wep.damage + (mods.attackDamageFlat ?? 0)) * (1 + (mods.attackDamagePct ?? 0)));
  const movementSpeed = Math.round(215 * (1 + (mods.movementSpeedPct ?? 0)));
  const fireRate = Number((wep.fireRate * (1 + (mods.fireRatePct ?? 0))).toFixed(2));
  const reloadTime = Number(Math.max(0.42, wep.reloadTime / (1 + (mods.reloadSpeedPct ?? 0))).toFixed(2));
  const magazineCapacity = Math.max(1, wep.magazineCapacity + (mods.magazineBonus ?? 0));
  const accuracy = Number(Math.min(0.99, wep.accuracy + (mods.accuracyBonus ?? 0)).toFixed(3));
  const critChance = Number(Math.min(0.8, wep.critChance + (mods.critChanceBonus ?? 0)).toFixed(3));
  const detectionRange = Math.round(520 + (mods.detectionRangeBonus ?? 0));

  const attackPower = Math.round(
    attackDamage * fireRate * 1.45 + wep.cfg.effectiveRange * 0.1 + magazineCapacity * 2
  );
  const defensePower = Math.round(maxHealth * 1.15 + armor * 6.5 + damageReduction * 260);
  const strikePower = Math.round(
    attackDamage *
      (1 + critChance * 1.8) *
      (wep.cfg.pellets ? 1 + (wep.cfg.pellets - 1) * 0.25 : 1) *
      (1 + (wep.cfg.piercing ?? 0) * 0.18) *
      (accuracy + 0.35) *
      3.2
  );

  const totalPower = Math.round(wep.weaponPower + equipmentPower + maxHealth * 0.45 + armor * 2 + attackDamage * 1.6);

  return {
    maxHealth,
    armor,
    damageReduction,
    attackDamage,
    movementSpeed,
    fireRate,
    reloadTime,
    magazineCapacity,
    accuracy,
    critChance,
    effectiveRange: wep.cfg.effectiveRange,
    detectionRange,
    weaponPower: wep.weaponPower,
    equipmentPower,
    attackPower,
    defensePower,
    strikePower,
    totalPower,
    activeSets,
  };
}

export interface EquipmentComparisonResult {
  currentStats: ComputedPlayerStats;
  previewStats: ComputedPlayerStats;
  deltas: {
    maxHealth: number;
    armor: number;
    attackDamage: number;
    movementSpeed: number;
    fireRate: number;
    reloadTime: number;
    accuracy: number;
    critChance: number;
    totalPower: number;
  };
  lostSetBonuses: string[];
  gainedSetBonuses: string[];
}

export function compareEquipmentReplace(save: SaveData, candidate: EquipmentItem): EquipmentComparisonResult {
  const currentStats = computePlayerStats(save);
  const previewSlots: Record<EquipmentSlot, string | null> = {
    ...save.equippedSlots,
    [candidate.slot]: candidate.instanceId,
  };
  const previewStats = computePlayerStats(save, [], false, previewSlots);

  const currentEffects = new Set(currentStats.activeSets.flatMap((s) => s.activeEffects.map((e) => `${s.name}: ${e}`)));
  const previewEffects = new Set(previewStats.activeSets.flatMap((s) => s.activeEffects.map((e) => `${s.name}: ${e}`)));

  const lostSetBonuses = [...currentEffects].filter((e) => !previewEffects.has(e));
  const gainedSetBonuses = [...previewEffects].filter((e) => !currentEffects.has(e));

  return {
    currentStats,
    previewStats,
    deltas: {
      maxHealth: previewStats.maxHealth - currentStats.maxHealth,
      armor: previewStats.armor - currentStats.armor,
      attackDamage: previewStats.attackDamage - currentStats.attackDamage,
      movementSpeed: previewStats.movementSpeed - currentStats.movementSpeed,
      fireRate: Number((previewStats.fireRate - currentStats.fireRate).toFixed(2)),
      reloadTime: Number((previewStats.reloadTime - currentStats.reloadTime).toFixed(2)),
      accuracy: Number(((previewStats.accuracy - currentStats.accuracy) * 100).toFixed(1)),
      critChance: Number(((previewStats.critChance - currentStats.critChance) * 100).toFixed(1)),
      totalPower: previewStats.totalPower - currentStats.totalPower,
    },
    lostSetBonuses,
    gainedSetBonuses,
  };
}
