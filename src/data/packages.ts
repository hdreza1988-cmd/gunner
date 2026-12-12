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
    name: 'Plasma Weapon Pod',
    category: 'Weapon Package',
    gemCost: 35,
    description: 'Delivers Rare+ xenotech gear blueprints and alloy parts.',
    guaranteedText: 'Guaranteed: 1 Rare+ Gear Piece + 12 Alloys + 250 Credits',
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
    name: 'Colony Exo-Armor Pod',
    category: 'Equipment Package',
    gemCost: 28,
    description: 'Two guaranteed modular exo-armor pieces across Visor, Exo-Suit, Greaves, Gauntlets, or Thrusters.',
    guaranteedText: 'Guaranteed: 2 Uncommon+ Gear Pieces + 8 Alloys',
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
    name: 'Nova Elite Supply Drop',
    category: 'Elite Package',
    gemCost: 75,
    description: 'High-tier drop containing Epic or Legendary exo-gear and a Vault Key.',
    guaranteedText: 'Guaranteed: 1 Epic+ Piece + 1 Vault Key + 20 Alloys',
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
    name: 'Starbase Credit Cache',
    category: 'Coin Package',
    gemCost: 20,
    description: 'Convert Gems into standard Credits for plasma weapon and evolution upgrades.',
    guaranteedText: 'Guaranteed: 1,400 Credits + 5 Alloys (Never grants Competitive Score)',
    oddsDisclosure: [{ label: '1,400 Coins (Fixed)', chancePct: 100 }],
    rewardType: 'coins',
    coinAmount: 1400,
    materialsBonus: 5,
    rarityWeights: [{ rarity: 'Common', weight: 100 }],
  },
  {
    id: 'pkg_special_classified',
    name: 'Omega Relic Vault Cache',
    category: 'Special Package',
    gemCost: 110,
    description: 'Contains Omega Vault armor and high-grade rare alloys.',
    guaranteedText: 'Guaranteed: 1 Classified/Epic+ Gear + 1 Omega Key + 30 Alloys',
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
    name: 'Complete Exo-Set Pod',
    category: 'Military Set Package',
    gemCost: 140,
    description: 'Delivers 3 matched-set armor pieces (Nova, Phantom, or Bastion) to trigger set bonuses.',
    guaranteedText: 'Guaranteed: 3 Matching-Set Rare+ Gear Pieces + 25 Alloys',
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
