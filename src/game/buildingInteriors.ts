import { instantiateEquipment } from '../data/equipment';
import { BuildingData, EquipmentItem, KeyType, Rarity } from '../types/game';
import { ObstacleRect, createRng } from '../systems/worldGenerator';

export const INTERIOR_ORIGIN_X = 0;
export const INTERIOR_ORIGIN_Y = -120000;
export const INTERIOR_ROOM_W = 576;
export const INTERIOR_ROOM_H = 448;

export interface InteriorLootNode {
  id: string;
  index: number;
  kind: 'chest' | 'console' | 'cryopod';
  x: number;
  y: number;
  collected: boolean;
  rewardCoins: number;
  rewardGems: number;
  rewardMaterials: number;
  rewardScore: number;
  guaranteedItem?: EquipmentItem;
  bonusKey?: KeyType;
}

export interface InteriorDecorProp {
  kind: 'console' | 'cryopod' | 'crate';
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface BuildingInteriorLayout {
  building: BuildingData;
  floorX: number;
  floorY: number;
  floorW: number;
  floorH: number;
  spawnX: number;
  spawnY: number;
  exitPadX: number;
  exitPadY: number;
  exitTriggerRadius: number;
  walls: ObstacleRect[];
  decor: InteriorDecorProp[];
  lootNodes: InteriorLootNode[];
}

function hashId(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createBuildingInteriorLayout(
  building: BuildingData,
  lootedContainers: Set<string>,
  stageNumber: number
): BuildingInteriorLayout {
  const ox = INTERIOR_ORIGIN_X;
  const oy = INTERIOR_ORIGIN_Y;
  const hw = INTERIOR_ROOM_W / 2; // 288
  const hh = INTERIOR_ROOM_H / 2; // 224
  const rng = createRng(hashId(building.id) ^ (stageNumber * 977));

  const walls: ObstacleRect[] = [
    // North perimeter bulkhead
    {
      id: 'int_wall_n',
      x: ox,
      y: oy - hh - 16,
      w: INTERIOR_ROOM_W + 64,
      h: 40,
      kind: 'building_solid',
      blocksBullets: true,
      tint: 0xffffff,
    },
    // South perimeter bulkhead
    {
      id: 'int_wall_s',
      x: ox,
      y: oy + hh + 16,
      w: INTERIOR_ROOM_W + 64,
      h: 40,
      kind: 'building_solid',
      blocksBullets: true,
      tint: 0xffffff,
    },
    // West perimeter bulkhead
    {
      id: 'int_wall_w',
      x: ox - hw - 16,
      y: oy,
      w: 40,
      h: INTERIOR_ROOM_H + 64,
      kind: 'building_solid',
      blocksBullets: true,
      tint: 0xffffff,
    },
    // East perimeter bulkhead
    {
      id: 'int_wall_e',
      x: ox + hw + 16,
      y: oy,
      w: 40,
      h: INTERIOR_ROOM_H + 64,
      kind: 'building_solid',
      blocksBullets: true,
      tint: 0xffffff,
    },
  ];

  // Decorative background/corner equipment kept far from center/spawn corridors so player can never trap
  const decor: InteriorDecorProp[] = [
    { kind: 'cryopod', x: ox - 210, y: oy - 135, w: 58, h: 72 },
    { kind: 'cryopod', x: ox + 210, y: oy - 135, w: 58, h: 72 },
  ];
  if (building.buildingType === 'colony_lab') {
    decor.push({ kind: 'console', x: ox, y: oy - 150, w: 88, h: 52 });
  }

  for (let i = 0; i < decor.length; i++) {
    const d = decor[i];
    walls.push({
      id: `int_decor_${i}`,
      x: d.x,
      y: d.y,
      w: d.w,
      h: d.h,
      kind: 'building_solid',
      blocksBullets: true,
      tint: 0xffffff,
    });
  }

  // Curated 3-4 interactable containers with generous open aisles
  const nodeTemplates: Array<{ kind: InteriorLootNode['kind']; dx: number; dy: number }> =
    building.buildingType === 'cryo_bunker'
      ? [
          { kind: 'chest', dx: 0, dy: -115 },
          { kind: 'cryopod', dx: -165, dy: 15 },
          { kind: 'console', dx: 165, dy: 15 },
        ]
      : building.buildingType === 'colony_lab'
        ? [
            { kind: 'chest', dx: -120, dy: -90 },
            { kind: 'chest', dx: 120, dy: -90 },
            { kind: 'console', dx: -175, dy: 50 },
            { kind: 'cryopod', dx: 175, dy: 50 },
          ]
        : [
            { kind: 'chest', dx: 0, dy: -120 },
            { kind: 'console', dx: -155, dy: -10 },
            { kind: 'chest', dx: 155, dy: -10 },
          ];

  const equipPool = [
    'assault_helmet',
    'assault_vest',
    'recon_helmet',
    'recon_gloves',
    'recon_boots',
    'heavy_vest',
    'classified_helmet',
  ];
  const rarities: Rarity[] = stageNumber >= 4 ? ['Rare', 'Epic', 'Legendary'] : ['Uncommon', 'Rare', 'Epic'];
  const keyPool: KeyType[] = ['shelter', 'weapon_storage', 'vault', 'classified'];

  const lootNodes: InteriorLootNode[] = nodeTemplates.map((tpl, index) => {
    const id = `${building.id}_node_${index}`;
    const isPrimary = index === 0;
    const rarity = rarities[Math.floor(rng() * rarities.length)];
    const templateId = equipPool[Math.floor(rng() * equipPool.length)];
    const guaranteedItem = isPrimary
      ? instantiateEquipment(templateId, rarity, Math.max(1, stageNumber))
      : undefined;
    const bonusKey =
      index === 1 && rng() < 0.65
        ? keyPool[Math.min(3, Math.floor(rng() * (1 + Math.ceil(stageNumber / 2))))]
        : undefined;

    return {
      id,
      index,
      kind: tpl.kind,
      x: ox + tpl.dx,
      y: oy + tpl.dy,
      collected: lootedContainers.has(id),
      rewardCoins: isPrimary ? 75 + stageNumber * 20 : 35 + stageNumber * 10,
      rewardGems: isPrimary ? 3 : index === 1 ? 1 : 0,
      rewardMaterials: isPrimary ? 5 : 3,
      rewardScore: isPrimary ? 120 : 60,
      guaranteedItem,
      bonusKey,
    };
  });

  return {
    building,
    floorX: ox,
    floorY: oy,
    floorW: INTERIOR_ROOM_W,
    floorH: INTERIOR_ROOM_H,
    spawnX: ox,
    spawnY: oy + 115,
    exitPadX: ox,
    exitPadY: oy + 178,
    exitTriggerRadius: 56,
    walls,
    decor,
    lootNodes,
  };
}
