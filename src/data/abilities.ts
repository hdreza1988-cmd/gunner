import { AbilityConfig, AbilityId, CharacterUpgradeKey, TempUpgradeOption } from '../types/game';

export const ABILITIES_CATALOG: Record<AbilityId, AbilityConfig> = {
  grenade: {
    id: 'grenade',
    name: 'M67 Frag Grenade',
    description: 'Hurls a high-explosive fragmentation grenade at the locked target for heavy area damage.',
    cooldown: 9,
    unlockCostCoins: 0,
    maxLevel: 5,
  },
  medkit: {
    id: 'medkit',
    name: 'Tactical Medkit',
    description: 'Administers battlefield trauma care, instantly restoring health and clearing shock.',
    cooldown: 16,
    unlockCostCoins: 0,
    maxLevel: 5,
  },
  drone: {
    id: 'drone',
    name: 'MQ-4 Combat Drone',
    description: 'Deploys an autonomous gun drone that orbits you and fires burst rounds at nearby hostiles.',
    cooldown: 20,
    unlockCostCoins: 550,
    maxLevel: 5,
  },
  airstrike: {
    id: 'airstrike',
    name: 'Precision Air Strike',
    description: 'Calls in a 3-shell artillery barrage across the primary threat zone.',
    cooldown: 24,
    unlockCostCoins: 950,
    maxLevel: 5,
  },
  adrenaline: {
    id: 'adrenaline',
    name: 'Combat Adrenaline',
    description: 'Injects combat stimulant boosting movement speed, fire rate, and reload speed for 7s.',
    cooldown: 18,
    unlockCostCoins: 700,
    maxLevel: 5,
  },
};

export const CHARACTER_UPGRADE_CONFIG: Record<
  CharacterUpgradeKey,
  { label: string; unit: string; perLevel: number; maxLevel: number; baseCost: number }
> = {
  maxHealth: { label: 'Vitality Training', unit: 'HP', perLevel: 14, maxLevel: 15, baseCost: 75 },
  attackDamage: { label: 'Marksmanship Conditioning', unit: '% DMG', perLevel: 4, maxLevel: 15, baseCost: 95 },
  movementSpeed: { label: 'Field Endurance', unit: '% SPD', perLevel: 3, maxLevel: 12, baseCost: 85 },
  fireRate: { label: 'Trigger Discipline', unit: '% ROF', perLevel: 3, maxLevel: 12, baseCost: 95 },
  reloadSpeed: { label: 'Tactical Sleight', unit: '% RLD', perLevel: 4, maxLevel: 10, baseCost: 80 },
  magazineCapacity: { label: 'Ammo Pouches', unit: 'ROUNDS', perLevel: 1, maxLevel: 6, baseCost: 130 },
  armor: { label: 'Subdermal Kevlar', unit: 'ARM', perLevel: 3, maxLevel: 15, baseCost: 90 },
  critChance: { label: 'Weakpoint Optics', unit: '% CRIT', perLevel: 2, maxLevel: 10, baseCost: 110 },
};

export function getCharacterUpgradeCost(key: CharacterUpgradeKey, currentLevel: number): number {
  const cfg = CHARACTER_UPGRADE_CONFIG[key];
  return Math.round(cfg.baseCost * Math.pow(1.32, currentLevel));
}

export const TEMP_UPGRADE_POOL: TempUpgradeOption[] = [
  {
    id: 'tmp_hollow_point',
    title: 'Hollow-Point Rounds',
    description: '+18% Attack Damage for the rest of this stage.',
    modifiers: { attackDamagePct: 0.18 },
  },
  {
    id: 'tmp_rapid_bolt',
    title: 'Overclocked Bolt',
    description: '+18% Fire Rate for the rest of this stage.',
    modifiers: { fireRatePct: 0.18 },
  },
  {
    id: 'tmp_field_triage',
    title: 'Emergency Field Triage',
    description: 'Restore 45% Max Health immediately and +20 Max Health this stage.',
    modifiers: { maxHealth: 20 },
    healPct: 0.45,
  },
  {
    id: 'tmp_sleight_of_hand',
    title: 'Mag-Well Lubricant',
    description: '+28% Reload Speed & +2 Magazine Capacity this stage.',
    modifiers: { reloadSpeedPct: 0.28, magazineBonus: 2 },
  },
  {
    id: 'tmp_sprint_serums',
    title: 'Sprint Stims',
    description: '+16% Movement Speed & +5% Accuracy this stage.',
    modifiers: { movementSpeedPct: 0.16, accuracyBonus: 0.05 },
  },
  {
    id: 'tmp_reactive_plates',
    title: 'Reactive Armor Plates',
    description: '+18 Armor and +8% Damage Reduction this stage.',
    modifiers: { armor: 18, damageReduction: 0.08 },
  },
  {
    id: 'tmp_deadeye',
    title: 'Deadeye Targeting Chip',
    description: '+14% Critical Hit Chance & +8% Damage this stage.',
    modifiers: { critChanceBonus: 0.14, attackDamagePct: 0.08 },
  },
];
