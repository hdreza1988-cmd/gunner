import { Rarity } from '../types/game';

export interface StorePackage {
  id: string;
  name: string;
  category: 'Weapon Package' | 'Equipment Package' | 'Elite Package' | 'Coin Package' | 'Special Package' | 'Military Set Package';
  gemCost: number;
  description: string;
  guaranteedText: string;
  oddsDisclosure: Array<{ label: string; chancePct: number }>;
  rewardType: 'weapon_crate' | 'equipment_crate' | 'elite_crate' | 'coins' | 'special_crate' | 'set_crate';
  coinAmount?: number;
  materialsBonus: number;
  rarityWeights: Array<{ rarity: Rarity; weight: number }>;
}

export const STORE_PACKAGES: StorePackage[] = [
  {
    id: 'pkg_weapon_crate',
    name: 'Tactical Ordnance Crate',
    category: 'Weapon Package',
    gemCost: 35,
    description: 'Delivers Rare+ firearm blueprints, weapon components, and salvage parts.',
    guaranteedText: 'Guaranteed: 1 Rare+ Equipment Piece + 12 Crafting Materials + 250 Coins',
    oddsDisclosure: [
      { label: 'Rare Equipment', chancePct: 68 },
      { label: 'Epic Equipment', chancePct: 26 },
      { label: 'Legendary Equipment', chancePct: 6 },
    ],
    rewardType: 'weapon_crate',
    materialsBonus: 12,
    rarityWeights: [
      { rarity: 'Rare', weight: 68 },
      { rarity: 'Epic', weight: 26 },
      { rarity: 'Legendary', weight: 6 },
    ],
  },
  {
    id: 'pkg_equipment_crate',
    name: 'Field Armor Requisition',
    category: 'Equipment Package',
    gemCost: 28,
    description: 'Two guaranteed modular armor pieces across Helmet, Vest, Pants, Gloves, or Boots.',
    guaranteedText: 'Guaranteed: 2 Uncommon+ Equipment Pieces + 8 Crafting Materials',
    oddsDisclosure: [
      { label: 'Uncommon', chancePct: 45 },
      { label: 'Rare', chancePct: 40 },
      { label: 'Epic', chancePct: 13 },
      { label: 'Legendary', chancePct: 2 },
    ],
    rewardType: 'equipment_crate',
    materialsBonus: 8,
    rarityWeights: [
      { rarity: 'Uncommon', weight: 45 },
      { rarity: 'Rare', weight: 40 },
      { rarity: 'Epic', weight: 13 },
      { rarity: 'Legendary', weight: 2 },
    ],
  },
  {
    id: 'pkg_elite_crate',
    name: 'Spec-Ops Elite Drop',
    category: 'Elite Package',
    gemCost: 75,
    description: 'High-tier requisition containing Epic or Legendary tactical gear and a Ruin Key.',
    guaranteedText: 'Guaranteed: 1 Epic+ Piece + 1 Random Ruin Key + 20 Crafting Materials',
    oddsDisclosure: [
      { label: 'Epic', chancePct: 72 },
      { label: 'Legendary', chancePct: 24 },
      { label: 'Mythic', chancePct: 4 },
    ],
    rewardType: 'elite_crate',
    materialsBonus: 20,
    rarityWeights: [
      { rarity: 'Epic', weight: 72 },
      { rarity: 'Legendary', weight: 24 },
      { rarity: 'Mythic', weight: 4 },
    ],
  },
  {
    id: 'pkg_coin_bundle',
    name: 'Quartermaster Coin Reserve',
    category: 'Coin Package',
    gemCost: 20,
    description: 'Convert Gems into standard operational Coins for weapon and soldier upgrades.',
    guaranteedText: 'Guaranteed: 1,400 Coins + 5 Crafting Materials (Never grants Competitive Score)',
    oddsDisclosure: [{ label: '1,400 Coins (Fixed)', chancePct: 100 }],
    rewardType: 'coins',
    coinAmount: 1400,
    materialsBonus: 5,
    rarityWeights: [{ rarity: 'Common', weight: 100 }],
  },
  {
    id: 'pkg_special_classified',
    name: 'Classified Black-Ops Cache',
    category: 'Special Package',
    gemCost: 110,
    description: 'Contains Classified Vault equipment and high-grade materials.',
    guaranteedText: 'Guaranteed: 1 Classified/Epic+ Gear + 1 Classified Key + 30 Materials',
    oddsDisclosure: [
      { label: 'Epic', chancePct: 55 },
      { rarity: 'Legendary', label: 'Legendary', chancePct: 37 } as unknown as { label: string; chancePct: number },
      { label: 'Mythic', chancePct: 8 },
    ],
    rewardType: 'special_crate',
    materialsBonus: 30,
    rarityWeights: [
      { rarity: 'Epic', weight: 55 },
      { rarity: 'Legendary', weight: 37 },
      { rarity: 'Mythic', weight: 8 },
    ],
  },
  {
    id: 'pkg_military_set',
    name: 'Complete Tactical Set Pack',
    category: 'Military Set Package',
    gemCost: 140,
    description: 'Delivers 3 matched-set armor pieces (Assault, Recon, or Heavy) to jumpstart set bonuses.',
    guaranteedText: 'Guaranteed: 3 Matching-Set Rare+ Equipment Pieces + 25 Materials',
    oddsDisclosure: [
      { label: 'Rare Set Piece', chancePct: 60 },
      { label: 'Epic Set Piece', chancePct: 32 },
      { label: 'Legendary Set Piece', chancePct: 8 },
    ],
    rewardType: 'set_crate',
    materialsBonus: 25,
    rarityWeights: [
      { rarity: 'Rare', weight: 60 },
      { rarity: 'Epic', weight: 32 },
      { rarity: 'Legendary', weight: 8 },
    ],
  },
];
