import { EquipmentItem, EquipmentSetId, EquipmentSlot, EquipmentTemplate, Rarity, StatModifiers } from '../types/game';

export const RARITY_ORDER: Rarity[] = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Mythic'];

export const RARITY_MULTIPLIERS: Record<Rarity, number> = {
  Common: 1.0,
  Uncommon: 1.25,
  Rare: 1.55,
  Epic: 1.95,
  Legendary: 2.5,
  Mythic: 3.2,
};

export const RARITY_COLORS: Record<Rarity, string> = {
  Common: '#9CA3AF',
  Uncommon: '#10B981',
  Rare: '#38BDF8',
  Epic: '#A855F7',
  Legendary: '#F59E0B',
  Mythic: '#EF4444',
};

export interface SetBonusDefinition {
  id: EquipmentSetId;
  name: string;
  tagline: string;
  tint: number;
  tiers: {
    2: { label: string; modifiers: StatModifiers };
    3: { label: string; modifiers: StatModifiers };
    4: { label: string; modifiers: StatModifiers };
    5: { label: string; modifiers: StatModifiers; specialEffect: string };
  };
}

export const EQUIPMENT_SETS: Record<EquipmentSetId, SetBonusDefinition> = {
  assault: {
    id: 'assault',
    name: 'Vanguard Assault Set',
    tagline: 'High-tempo firepower, rapid trigger cycling, and lethal critical strikes.',
    tint: 0xd97706,
    tiers: {
      2: { label: '+10% Attack Damage', modifiers: { attackDamagePct: 0.1 } },
      3: { label: '+12% Fire Rate', modifiers: { fireRatePct: 0.12 } },
      4: { label: '+10% Critical Hit Chance', modifiers: { critChanceBonus: 0.1 } },
      5: {
        label: 'Full Set: Execution Protocol (+18% Damage & Crits restore 4 HP)',
        modifiers: { attackDamagePct: 0.18 },
        specialEffect: 'assault_vampiric_crits',
      },
    },
  },
  recon: {
    id: 'recon',
    name: 'Ghost Recon Set',
    tagline: 'Superior battlefield mobility, extended radar detection, and rapid reloads.',
    tint: 0x38bdf8,
    tiers: {
      2: { label: '+10% Movement Speed', modifiers: { movementSpeedPct: 0.1 } },
      3: { label: '+6% Accuracy & +120px Radar Detection', modifiers: { accuracyBonus: 0.06, detectionRangeBonus: 120 } },
      4: { label: '+18% Reload Speed', modifiers: { reloadSpeedPct: 0.18 } },
      5: {
        label: 'Full Set: Phantom Stride (+14% Speed & +12% Dodge/Damage Reduction)',
        modifiers: { movementSpeedPct: 0.14, damageReduction: 0.12 },
        specialEffect: 'recon_phantom_stride',
      },
    },
  },
  heavy: {
    id: 'heavy',
    name: 'Bastion Heavy Armor Set',
    tagline: 'Maximum ballistic plating, trauma resistance, and front-line survivability.',
    tint: 0x6b7a58,
    tiers: {
      2: { label: '+18 Armor', modifiers: { armor: 18 } },
      3: { label: '+45 Maximum Health', modifiers: { maxHealth: 45 } },
      4: { label: '+12% Damage Reduction', modifiers: { damageReduction: 0.12 } },
      5: {
        label: 'Full Set: Juggernaut Plating (+60 HP, +20 Armor & Passive Regen)',
        modifiers: { maxHealth: 60, armor: 20 },
        specialEffect: 'heavy_regen_plating',
      },
    },
  },
  freelance: {
    id: 'freelance',
    name: 'Standard Field Issue',
    tagline: 'Reliable standalone tactical gear.',
    tint: 0x64748b,
    tiers: {
      2: { label: '+15 Maximum Health', modifiers: { maxHealth: 15 } },
      3: { label: '+5% Attack Damage', modifiers: { attackDamagePct: 0.05 } },
      4: { label: '+8 Armor', modifiers: { armor: 8 } },
      5: {
        label: '+10% All-Around Mobility',
        modifiers: { movementSpeedPct: 0.1 },
        specialEffect: 'freelance_versatility',
      },
    },
  },
};

export const EQUIPMENT_TEMPLATES: EquipmentTemplate[] = [
  // Standard / Freelance
  {
    templateId: 'std_helmet',
    name: 'PASGT Field Helmet',
    slot: 'helmet',
    setId: 'freelance',
    description: 'Standard Kevlar helmet offering baseline ballistic protection.',
    baseStats: { armor: 6, damageReduction: 0.02, detectionRangeBonus: 30 },
    purchaseCostCoins: 140,
    visualTint: 0x5c6650,
  },
  {
    templateId: 'std_vest',
    name: 'Modular Plate Carrier',
    slot: 'vest',
    setId: 'freelance',
    description: 'Lightweight chest rig fitted with composite trauma plates.',
    baseStats: { armor: 10, maxHealth: 20, damageReduction: 0.03 },
    purchaseCostCoins: 180,
    visualTint: 0x4b5542,
  },
  {
    templateId: 'std_pants',
    name: 'Tactical Cargo Trousers',
    slot: 'pants',
    setId: 'freelance',
    description: 'Reinforced ripstop field pants with knee protection.',
    baseStats: { maxHealth: 18, damageReduction: 0.02, movementSpeedPct: 0.02 },
    purchaseCostCoins: 150,
    visualTint: 0x3f4738,
  },
  {
    templateId: 'std_gloves',
    name: 'Mechanix Shooter Gloves',
    slot: 'gloves',
    setId: 'freelance',
    description: 'Tactile grip gloves improving magazine handling.',
    baseStats: { reloadSpeedPct: 0.06, accuracyBonus: 0.02 },
    purchaseCostCoins: 130,
    visualTint: 0x374151,
  },
  {
    templateId: 'std_boots',
    name: 'All-Terrain Combat Boots',
    slot: 'boots',
    setId: 'freelance',
    description: 'Shock-absorbing tactical boots for sustained field marches.',
    baseStats: { movementSpeedPct: 0.06 },
    purchaseCostCoins: 140,
    visualTint: 0x292524,
  },

  // Vanguard Assault Set
  {
    templateId: 'assault_helmet',
    name: 'Vanguard Ballistic Visor',
    slot: 'helmet',
    setId: 'assault',
    description: 'Targeting-HUD integrated assault helmet.',
    baseStats: { armor: 8, critChanceBonus: 0.04, detectionRangeBonus: 45 },
    purchaseCostCoins: 360,
    visualTint: 0xb45309,
  },
  {
    templateId: 'assault_vest',
    name: 'Vanguard Striker Rig',
    slot: 'vest',
    setId: 'assault',
    description: 'Aggressive ammo-chest rig amplifying offensive fire.',
    baseStats: { armor: 12, maxHealth: 24, attackDamagePct: 0.08 },
    purchaseCostCoins: 420,
    visualTint: 0x92400e,
  },
  {
    templateId: 'assault_pants',
    name: 'Vanguard Combat Greaves',
    slot: 'pants',
    setId: 'assault',
    description: 'Articulated combat trousers built for rapid breach maneuvers.',
    baseStats: { maxHealth: 22, attackDamagePct: 0.05, movementSpeedPct: 0.03 },
    purchaseCostCoins: 350,
    visualTint: 0x78350f,
  },
  {
    templateId: 'assault_gloves',
    name: 'Vanguard Trigger Gauntlets',
    slot: 'gloves',
    setId: 'assault',
    description: 'Recoil-damping gloves engineered for rapid cyclic fire.',
    baseStats: { fireRatePct: 0.09, reloadSpeedPct: 0.08, critChanceBonus: 0.03 },
    purchaseCostCoins: 340,
    visualTint: 0xd97706,
  },
  {
    templateId: 'assault_boots',
    name: 'Vanguard Breacher Boots',
    slot: 'boots',
    setId: 'assault',
    description: 'High-traction assault boots built for forward momentum.',
    baseStats: { movementSpeedPct: 0.08, fireRatePct: 0.04 },
    purchaseCostCoins: 340,
    visualTint: 0x451a03,
  },

  // Ghost Recon Set
  {
    templateId: 'recon_helmet',
    name: 'Ghost Optics Helmet',
    slot: 'helmet',
    setId: 'recon',
    description: 'Thermal & acoustic sensor array helmet with wide radar sweep.',
    baseStats: { armor: 6, detectionRangeBonus: 90, accuracyBonus: 0.03 },
    purchaseCostCoins: 360,
    visualTint: 0x0284c7,
  },
  {
    templateId: 'recon_vest',
    name: 'Ghost Ultralight Carrier',
    slot: 'vest',
    setId: 'recon',
    description: 'Carbon-weave chest carrier minimizing encumbrance.',
    baseStats: { armor: 9, maxHealth: 20, movementSpeedPct: 0.06, damageReduction: 0.03 },
    purchaseCostCoins: 400,
    visualTint: 0x0369a1,
  },
  {
    templateId: 'recon_pants',
    name: 'Ghost Stealth Trousers',
    slot: 'pants',
    setId: 'recon',
    description: 'Low-profile tactical pants tailored for sprint agility.',
    baseStats: { maxHealth: 18, movementSpeedPct: 0.06, damageReduction: 0.03 },
    purchaseCostCoins: 340,
    visualTint: 0x0c4a6e,
  },
  {
    templateId: 'recon_gloves',
    name: 'Ghost Precision Gloves',
    slot: 'gloves',
    setId: 'recon',
    description: 'Micro-textured sniper gloves for instant reloads and tight groupings.',
    baseStats: { reloadSpeedPct: 0.12, accuracyBonus: 0.05 },
    purchaseCostCoins: 330,
    visualTint: 0x38bdf8,
  },
  {
    templateId: 'recon_boots',
    name: 'Ghost Featherweight Boots',
    slot: 'boots',
    setId: 'recon',
    description: 'Silent rubber-composite boots maximizing field speed.',
    baseStats: { movementSpeedPct: 0.12 },
    purchaseCostCoins: 340,
    visualTint: 0x1e293b,
  },

  // Bastion Heavy Armor Set
  {
    templateId: 'heavy_helmet',
    name: 'Bastion EOD Helmet',
    slot: 'helmet',
    setId: 'heavy',
    description: 'Reinforced titanium blast helmet with ballistic collar.',
    baseStats: { armor: 15, damageReduction: 0.06, maxHealth: 20 },
    purchaseCostCoins: 390,
    visualTint: 0x4d7c0f,
  },
  {
    templateId: 'heavy_vest',
    name: 'Bastion Juggernaut Armor',
    slot: 'vest',
    setId: 'heavy',
    description: 'Multi-layered ceramic plate vest engineered for heavy firefights.',
    baseStats: { armor: 22, maxHealth: 50, damageReduction: 0.07 },
    purchaseCostCoins: 460,
    visualTint: 0x3f6212,
  },
  {
    templateId: 'heavy_pants',
    name: 'Bastion Armored Leggings',
    slot: 'pants',
    setId: 'heavy',
    description: 'Kevlar-lined heavy trousers absorbing shrapnel and impacts.',
    baseStats: { maxHealth: 40, armor: 12, damageReduction: 0.05 },
    purchaseCostCoins: 380,
    visualTint: 0x365314,
  },
  {
    templateId: 'heavy_gloves',
    name: 'Bastion Reinforced Gauntlets',
    slot: 'gloves',
    setId: 'heavy',
    description: 'Armored knuckles and stabilized wrist braces.',
    baseStats: { armor: 8, reloadSpeedPct: 0.06, damageReduction: 0.03 },
    purchaseCostCoins: 350,
    visualTint: 0x65a30d,
  },
  {
    templateId: 'heavy_boots',
    name: 'Bastion Steel-Toe Boots',
    slot: 'boots',
    setId: 'heavy',
    description: 'Anchored tactical boots providing steady footing under fire.',
    baseStats: { armor: 10, maxHealth: 24, movementSpeedPct: 0.04 },
    purchaseCostCoins: 350,
    visualTint: 0x1a2e05,
  },

  // Ruin-Exclusive Classified Pieces
  {
    templateId: 'classified_helmet',
    name: 'Aegis Classified Neuro-Helm',
    slot: 'helmet',
    setId: 'recon',
    description: 'Classified ruin artifact linking ballistic telemetry with threat optics.',
    baseStats: { armor: 14, detectionRangeBonus: 140, critChanceBonus: 0.06, damageReduction: 0.05 },
    purchaseCostCoins: 0,
    ruinExclusive: true,
    visualTint: 0x0ea5e9,
  },
  {
    templateId: 'classified_vest',
    name: 'Titan-X Classified Exo-Vest',
    slot: 'vest',
    setId: 'heavy',
    description: 'Prototype composite exo-plate recovered from subterranean xeno vaults.',
    baseStats: { armor: 28, maxHealth: 65, damageReduction: 0.09, attackDamagePct: 0.06 },
    purchaseCostCoins: 0,
    ruinExclusive: true,
    visualTint: 0x22c55e,
  },
];

function scaleModifiers(mods: StatModifiers, factor: number): StatModifiers {
  const result: StatModifiers = {};
  for (const [k, v] of Object.entries(mods)) {
    if (typeof v === 'number') {
      const key = k as keyof StatModifiers;
      if (key === 'maxHealth' || key === 'armor' || key === 'magazineBonus' || key === 'detectionRangeBonus' || key === 'attackDamageFlat') {
        result[key] = Math.round(v * factor);
      } else {
        result[key] = Number((v * factor).toFixed(4));
      }
    }
  }
  return result;
}

export function computeItemPowerRating(primary: StatModifiers, secondary: StatModifiers, rarity: Rarity, level: number): number {
  const sum = (s: StatModifiers) =>
    (s.maxHealth ?? 0) * 1.1 +
    (s.armor ?? 0) * 2.5 +
    (s.damageReduction ?? 0) * 420 +
    (s.attackDamagePct ?? 0) * 350 +
    (s.movementSpeedPct ?? 0) * 240 +
    (s.fireRatePct ?? 0) * 300 +
    (s.reloadSpeedPct ?? 0) * 200 +
    (s.accuracyBonus ?? 0) * 260 +
    (s.critChanceBonus ?? 0) * 320 +
    (s.detectionRangeBonus ?? 0) * 0.25;

  const base = sum(primary) + sum(secondary);
  const rarityIdx = RARITY_ORDER.indexOf(rarity) + 1;
  return Math.max(10, Math.round(base + rarityIdx * 18 + level * 9));
}

const SECONDARY_POOL: Array<() => StatModifiers> = [
  () => ({ maxHealth: 10 }),
  () => ({ armor: 5 }),
  () => ({ attackDamagePct: 0.03 }),
  () => ({ movementSpeedPct: 0.03 }),
  () => ({ fireRatePct: 0.03 }),
  () => ({ reloadSpeedPct: 0.05 }),
  () => ({ critChanceBonus: 0.02 }),
];

export function instantiateEquipment(
  templateId: string,
  rarity: Rarity = 'Common',
  level = 1,
  rng: () => number = Math.random
): EquipmentItem {
  const tpl = EQUIPMENT_TEMPLATES.find((t) => t.templateId === templateId) ?? EQUIPMENT_TEMPLATES[0];
  const rMult = RARITY_MULTIPLIERS[rarity];
  const lMult = 1 + (level - 1) * 0.08;
  const primaryStat = scaleModifiers(tpl.baseStats, rMult * lMult);
  const secPick = SECONDARY_POOL[Math.floor(rng() * SECONDARY_POOL.length)]();
  const secondaryStat = scaleModifiers(secPick, rMult * 0.85 * lMult);
  const powerRating = computeItemPowerRating(primaryStat, secondaryStat, rarity, level);

  return {
    instanceId: `eq_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    templateId: tpl.templateId,
    name: tpl.name,
    slot: tpl.slot,
    setId: tpl.setId,
    rarity,
    level,
    primaryStat,
    secondaryStat,
    powerRating,
    locked: false,
    visualTint: tpl.visualTint,
    acquiredAt: Date.now(),
  };
}

export function getNextRarity(rarity: Rarity): Rarity | null {
  const idx = RARITY_ORDER.indexOf(rarity);
  if (idx < 0 || idx >= RARITY_ORDER.length - 1) return null;
  return RARITY_ORDER[idx + 1];
}

let fusionSeq = 0;

export function previewFusionResult(items: EquipmentItem[]): EquipmentItem | null {
  if (items.length !== 3) return null;
  const [a, b, c] = items;
  if (a.templateId !== b.templateId || a.templateId !== c.templateId) return null;
  if (a.rarity !== b.rarity || a.rarity !== c.rarity) return null;

  const nextRarity = getNextRarity(a.rarity) ?? a.rarity;
  const nextLevel = nextRarity === a.rarity ? Math.max(a.level, b.level, c.level) + 1 : Math.max(a.level, b.level, c.level);
  const tpl = EQUIPMENT_TEMPLATES.find((t) => t.templateId === a.templateId) ?? EQUIPMENT_TEMPLATES[0];
  const rMult = RARITY_MULTIPLIERS[nextRarity];
  const lMult = 1 + (nextLevel - 1) * 0.08;
  const primaryStat = scaleModifiers(tpl.baseStats, rMult * lMult);

  // Merge best secondary stats cleanly so fusion is strictly non-decreasing
  const combinedSec: StatModifiers = {};
  for (const item of items) {
    for (const [k, v] of Object.entries(item.secondaryStat)) {
      if (typeof v === 'number') {
        const key = k as keyof StatModifiers;
        combinedSec[key] = Math.max(combinedSec[key] ?? 0, Number((v * 1.18).toFixed(4)));
      }
    }
  }
  // Cap to at most 2 strongest keys
  const topKeys = Object.entries(combinedSec)
    .sort((x, y) => Number(y[1]) - Number(x[1]))
    .slice(0, 2);
  const secondaryStat: StatModifiers = Object.fromEntries(topKeys);
  const powerRating = Math.max(
    Math.max(a.powerRating, b.powerRating, c.powerRating) + 12,
    computeItemPowerRating(primaryStat, secondaryStat, nextRarity, nextLevel)
  );

  fusionSeq += 1;
  return {
    instanceId: `eq_fus_${Date.now().toString(36)}_${fusionSeq.toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    templateId: a.templateId,
    name: tpl.name,
    slot: tpl.slot,
    setId: tpl.setId,
    rarity: nextRarity,
    level: nextLevel,
    primaryStat,
    secondaryStat,
    powerRating,
    locked: false,
    visualTint: tpl.visualTint,
    acquiredAt: Date.now(),
  };
}

export interface AutoMergeGroup {
  templateId: string;
  rarity: Rarity;
  itemIds: [string, string, string];
  items: [EquipmentItem, EquipmentItem, EquipmentItem];
  preview: EquipmentItem;
  costCoins: number;
}

export function findAutoMergeGroups(
  inventory: EquipmentItem[],
  equippedSlots: Partial<Record<EquipmentSlot, string | null>>
): AutoMergeGroup[] {
  const equippedSet = new Set(Object.values(equippedSlots).filter(Boolean) as string[]);
  const eligible = inventory.filter((item) => !item.locked && !equippedSet.has(item.instanceId));

  const grouped = new Map<string, EquipmentItem[]>();
  for (const item of eligible) {
    const key = `${item.templateId}::${item.rarity}`;
    const list = grouped.get(key) ?? [];
    list.push(item);
    grouped.set(key, list);
  }

  const sortedEntries = [...grouped.entries()].sort(([, aList], [, bList]) => {
    const ra = RARITY_ORDER.indexOf(aList[0].rarity);
    const rb = RARITY_ORDER.indexOf(bList[0].rarity);
    if (ra !== rb) return ra - rb;
    return aList[0].templateId.localeCompare(bList[0].templateId);
  });

  const usedIds = new Set<string>();
  const batches: AutoMergeGroup[] = [];

  for (const [, list] of sortedEntries) {
    const sorted = [...list].sort((a, b) => a.powerRating - b.powerRating || a.acquiredAt - b.acquiredAt);
    for (let i = 0; i + 2 < sorted.length; i += 3) {
      const a = sorted[i];
      const b = sorted[i + 1];
      const c = sorted[i + 2];
      if (usedIds.has(a.instanceId) || usedIds.has(b.instanceId) || usedIds.has(c.instanceId)) continue;
      const preview = previewFusionResult([a, b, c]);
      if (!preview) continue;
      usedIds.add(a.instanceId);
      usedIds.add(b.instanceId);
      usedIds.add(c.instanceId);
      batches.push({
        templateId: a.templateId,
        rarity: a.rarity,
        itemIds: [a.instanceId, b.instanceId, c.instanceId],
        items: [a, b, c],
        preview,
        costCoins: 0,
      });
    }
  }

  return batches;
}
