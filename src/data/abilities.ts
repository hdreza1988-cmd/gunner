import { AbilityConfig, AbilityId, CharacterUpgradeKey, TempUpgradeOption } from '../types/game';

export const ABILITIES_CATALOG: Record<AbilityId, AbilityConfig> = {
  grenade: {
    id: 'grenade',
    name: 'Plasma Pulse Bomb',
    description: 'Hurls an unstable plasma charge at the locked target for heavy area damage.',
    cooldown: 9,
    unlockCostCoins: 0,
    maxLevel: 5,
  },
  medkit: {
    id: 'medkit',
    name: 'Nano-Repair Gel',
    description: 'Injects regenerative bio-nanites, instantly restoring health and clearing shock.',
    cooldown: 16,
    unlockCostCoins: 0,
    maxLevel: 5,
  },
  drone: {
    id: 'drone',
    name: 'Xeno-Scout Drone',
    description: 'Deploys an autonomous hover saucer that orbits you and blasts nearby hostiles.',
    cooldown: 20,
    unlockCostCoins: 550,
    maxLevel: 5,
  },
  airstrike: {
    id: 'airstrike',
    name: 'Orbital Ion Strike',
    description: 'Calls in a 3-beam orbital plasma barrage across the primary threat zone.',
    cooldown: 24,
    unlockCostCoins: 950,
    maxLevel: 5,
  },
  adrenaline: {
    id: 'adrenaline',
    name: 'Bio-Surge Overclock',
    description: 'Boosts alien movement speed, fire rate, and recharge speed for 7s.',
    cooldown: 18,
    unlockCostCoins: 700,
    maxLevel: 5,
  },
};

export const CHARACTER_UPGRADE_CONFIG: Record<
  CharacterUpgradeKey,
  { label: string; unit: string; perLevel: number; maxLevel: number; baseCost: number }
> = {
  maxHealth: { label: 'Alien Vitality', unit: 'HP', perLevel: 14, maxLevel: 15, baseCost: 75 },
  attackDamage: { label: 'Plasma Amplification', unit: '% DMG', perLevel: 4, maxLevel: 15, baseCost: 95 },
  movementSpeed: { label: 'Zero-G Agility', unit: '% SPD', perLevel: 3, maxLevel: 12, baseCost: 85 },
  fireRate: { label: 'Synapse Reflex', unit: '% ROF', perLevel: 3, maxLevel: 12, baseCost: 95 },
  reloadSpeed: { label: 'Core Cooling', unit: '% RLD', perLevel: 4, maxLevel: 10, baseCost: 80 },
  magazineCapacity: { label: 'Energy Cells', unit: 'CELLS', perLevel: 1, maxLevel: 6, baseCost: 130 },
  armor: { label: 'Bio-Shield Plating', unit: 'SHLD', perLevel: 3, maxLevel: 15, baseCost: 90 },
  critChance: { label: 'Xeno Optic Targeting', unit: '% CRIT', perLevel: 2, maxLevel: 10, baseCost: 110 },
};

export function getCharacterUpgradeCost(key: CharacterUpgradeKey, currentLevel: number): number {
  const cfg = CHARACTER_UPGRADE_CONFIG[key];
  return Math.round(cfg.baseCost * Math.pow(1.32, currentLevel));
}

export const TEMP_UPGRADE_POOL: TempUpgradeOption[] = [
  {
    id: 'tmp_hollow_point',
    title: 'Superheated Plasma Coils',
    description: '+18% Attack Damage for the rest of this sector.',
    modifiers: { attackDamagePct: 0.18 },
  },
  {
    id: 'tmp_rapid_bolt',
    title: 'Overclocked Emitter',
    description: '+18% Fire Rate for the rest of this sector.',
    modifiers: { fireRatePct: 0.18 },
  },
  {
    id: 'tmp_field_triage',
    title: 'Emergency Bio-Gel',
    description: 'Restore 45% Max Health immediately and +20 Max Health this sector.',
    modifiers: { maxHealth: 20 },
    healPct: 0.45,
  },
  {
    id: 'tmp_sleight_of_hand',
    title: 'Cryo-Vent Coolant',
    description: '+28% Recharge Speed & +2 Energy Capacity this sector.',
    modifiers: { reloadSpeedPct: 0.28, magazineBonus: 2 },
  },
  {
    id: 'tmp_sprint_serums',
    title: 'Ion Thruster Boost',
    description: '+16% Movement Speed & +5% Accuracy this sector.',
    modifiers: { movementSpeedPct: 0.16, accuracyBonus: 0.05 },
  },
  {
    id: 'tmp_reactive_plates',
    title: 'Deflector Shield Matrix',
    description: '+18 Shield and +8% Damage Reduction this sector.',
    modifiers: { armor: 18, damageReduction: 0.08 },
  },
  {
    id: 'tmp_deadeye',
    title: 'Holo-Lock Targeting Chip',
    description: '+14% Critical Hit Chance & +8% Damage this sector.',
    modifiers: { critChanceBonus: 0.14, attackDamagePct: 0.08 },
  },
];
