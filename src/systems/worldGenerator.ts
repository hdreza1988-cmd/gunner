import { BiomeType, BuildingData, BuildingType, KeyType, LevelLayoutVariant, RuinData, WorldEventData } from '../types/game';

export const CHUNK_SIZE = 768;

export interface ObstacleRect {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'tree' | 'ruin_wall' | 'barrier' | 'warehouse' | 'tank' | 'rock' | 'crate' | 'building_solid';
  blocksBullets: boolean;
  tint: number;
  variant?: number;
  rotationRad?: number;
  scale?: number;
}

export interface ForestDetailProp {
  x: number;
  y: number;
  textureKey: string;
  angle: number;
  scale: number;
  depthOffset: number;
}

export interface GeneratedChunk {
  key: string;
  cx: number;
  cy: number;
  biome: BiomeType;
  obstacles: ObstacleRect[];
  ruin: RuinData | null;
  event: WorldEventData | null;
  building: BuildingData | null;
  ambientProps: Array<{ x: number; y: number; kind: 'patch' | 'crater' | 'track'; angle: number; scale: number }>;
  forestDetails: ForestDetailProp[];
  dirtPaths: Array<{ x: number; y: number; angle: number; scaleX: number; scaleY: number }>;
}

function hashCoords(seed: number, cx: number, cy: number, salt = 0): number {
  let h = seed ^ (cx * 374761393) ^ (cy * 668265263) ^ (salt * 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

export function createRng(seed: number) {
  let a = seed >>> 0;
  return function next(): number {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function determineChunkBiome(seed: number, cx: number, cy: number, primaryStageBiome: BiomeType): BiomeType {
  // Keep spawn region (within 1 chunk of origin) aligned with stage's primary biome
  if (Math.abs(cx) <= 1 && Math.abs(cy) <= 1) return primaryStageBiome;

  // Deterministic macro-biome regions via coarse grid noise
  const rx = Math.floor(cx / 3);
  const ry = Math.floor(cy / 3);
  const roll = (hashCoords(seed, rx, ry, 99) % 100) / 100;

  if (roll < 0.22) return 'forest';
  if (roll < 0.40) return 'city';
  if (roll < 0.56) return 'base';
  if (roll < 0.72) return 'industrial';
  if (roll < 0.88) return 'desert';
  return 'restricted';
}

const RUIN_NAMES: Record<KeyType, string[]> = {
  shelter: ['Sub-Level Shelter B-4', 'Abandoned Command Bunker', 'Forest Watch Shelter'],
  weapon_storage: ['Classified Ordnance Locker', 'Armory Annex Vault', 'Field Munitions Depot'],
  vault: ['Underground Steel Vault 09', 'Reinforced Tactical Vault', 'Deep Reserve Bunker'],
  classified: ['Black-Site Research Vault', 'Restricted Sector Command', 'Omega Prototype Vault'],
};

const EVENT_TITLES: Record<WorldEventData['type'], string> = {
  supply_drop: 'Military Supply Drop',
  ambush: 'Hostile Ambush Zone',
  survivor_rescue: 'Stranded Recon Signal',
  equipment_warehouse: 'Unsecured Field Cache',
};

export function generateChunk(
  seed: number,
  cx: number,
  cy: number,
  primaryStageBiome: BiomeType,
  openedRuinsSet: Set<string>,
  discoveredRuinsSet: Set<string>,
  completedEventsSet: Set<string> = new Set(),
  clearedBuildingsSet: Set<string> = new Set(),
  layoutVariant: LevelLayoutVariant = 'open_frontier',
  spawnChunk: { cx: number; cy: number } = { cx: 0, cy: 0 }
): GeneratedChunk {
  const key = `${cx},${cy}`;
  const rng = createRng(hashCoords(seed, cx, cy, 1));
  const biome = determineChunkBiome(seed, cx, cy, primaryStageBiome);

  const worldX = cx * CHUNK_SIZE;
  const worldY = cy * CHUNK_SIZE;

  // Safe spawn clearing around active level start chunk
  const isOriginChunk = cx === spawnChunk.cx && cy === spawnChunk.cy;

  // Determine organic forest grove clearing vs dense woodland patch per chunk
  const forestGroveRoll = (hashCoords(seed, cx, cy, 313) % 100) / 100;
  const isForestClearing = biome === 'forest' && forestGroveRoll < 0.35;

  // Generate well-spaced obstacles using a 3x3 subgrid with enforced clearance so maps stay open & navigable
  const obstacles: ObstacleRect[] = [];
  const cellSize = CHUNK_SIZE / 3; // 256px cells
  const variantObstacleMod =
    layoutVariant === 'corridor_gauntlet'
      ? 0.05
      : layoutVariant === 'open_frontier'
        ? -0.08
        : layoutVariant === 'outpost_cluster'
          ? -0.04
          : -0.02;

  for (let gx = 0; gx < 3; gx++) {
    for (let gy = 0; gy < 3; gy++) {
      // Leave center cell of origin chunk clear for player spawn
      if (isOriginChunk && gx === 1 && gy === 1) continue;
      // Corridor gauntlet keeps a clean central tactical lane open
      if (layoutVariant === 'corridor_gauntlet' && gx === 1 && gy !== 1) continue;
      // Organic forest clearing opens center cell while clustering trees at perimeter
      if (isForestClearing && gx === 1 && gy === 1) continue;

      const baseChance =
        biome === 'desert'
          ? 0.22
          : biome === 'forest'
            ? isForestClearing
              ? 0.28
              : 0.38
            : biome === 'industrial'
              ? 0.30
              : 0.28;
      const spawnChance = Math.max(0.14, Math.min(0.42, baseChance + variantObstacleMod));
      if (rng() > spawnChance) continue;

      const centerX =
        layoutVariant === 'corridor_gauntlet'
          ? worldX + gx * cellSize + cellSize * (gx === 0 ? 0.35 + rng() * 0.25 : 0.40 + rng() * 0.25)
          : worldX + gx * cellSize + cellSize * (0.28 + rng() * 0.44);
      const centerY = worldY + gy * cellSize + cellSize * (0.28 + rng() * 0.44);

      // Enforce generous spacing between obstacles so combat corridors remain unobstructed
      const tooClose = obstacles.some((o) => Math.hypot(o.x - centerX, o.y - centerY) < 138);
      if (tooClose) continue;

      let kind: ObstacleRect['kind'] = 'crate';
      let w = 64;
      let h = 64;
      const blocksBullets = true;
      let tint = 0x4b5563;
      let variant = 0;
      let rotationRad = 0;
      let scale = 1;

      if (biome === 'forest') {
        const fRoll = rng();
        if (fRoll < 0.64) {
          kind = 'tree';
          variant = Math.floor(rng() * 4);
          scale = 0.86 + rng() * 0.34;
          w = Math.round(62 * scale);
          h = Math.round(62 * scale);
          rotationRad = (rng() - 0.5) * 0.9;
          tint = 0x2d4a2b;
        } else if (fRoll < 0.88) {
          kind = 'rock';
          variant = Math.floor(rng() * 4);
          scale = 0.84 + rng() * 0.36;
          w = Math.round(56 * scale);
          h = Math.round(48 * scale);
          rotationRad = rng() * Math.PI * 2;
          tint = 0x57534e;
        } else {
          kind = 'ruin_wall';
          variant = Math.floor(rng() * 5);
          scale = 0.88 + rng() * 0.22;
          w = Math.round(88 * scale);
          h = Math.round(48 * scale);
          rotationRad = (rng() - 0.5) * 0.7;
          tint = 0x52525b;
        }
      } else if (biome === 'city') {
        const wallRate = layoutVariant === 'ruin_sector' ? 0.34 : 0.22;
        const rRoll = rng();
        kind = rRoll < wallRate ? 'ruin_wall' : rRoll < 0.74 ? 'barrier' : 'crate';
        variant = kind === 'ruin_wall' ? Math.floor(rng() * 5) : 0;
        w = kind === 'ruin_wall' ? 92 : kind === 'barrier' ? 74 : 58;
        h = kind === 'ruin_wall' ? 44 : kind === 'barrier' ? 34 : 58;
        rotationRad = kind === 'ruin_wall' ? (rng() - 0.5) * 0.5 : 0;
        tint = 0x52525b;
      } else if (biome === 'base') {
        kind = rng() < 0.45 ? 'warehouse' : 'barrier';
        w = kind === 'warehouse' ? 102 : 70;
        h = kind === 'warehouse' ? 68 : 32;
        tint = 0x4b5542;
      } else if (biome === 'industrial') {
        kind = rng() < 0.52 ? 'tank' : 'crate';
        w = kind === 'tank' ? 84 : 58;
        h = kind === 'tank' ? 84 : 58;
        tint = 0x78716c;
      } else if (biome === 'desert') {
        kind = rng() < 0.7 ? 'rock' : 'barrier';
        variant = kind === 'rock' ? Math.floor(rng() * 4) : 0;
        rotationRad = kind === 'rock' ? rng() * Math.PI * 2 : 0;
        w = 68;
        h = 52;
        tint = 0xa16207;
      } else {
        // restricted
        kind = rng() < 0.55 ? 'barrier' : 'tank';
        w = 80;
        h = 52;
        tint = 0x3f3f46;
      }

      obstacles.push({
        id: `obs_${key}_${gx}_${gy}`,
        x: Math.round(centerX),
        y: Math.round(centerY),
        w,
        h,
        kind,
        blocksBullets,
        tint,
        variant,
        rotationRad,
        scale,
      });
    }
  }

  // Sparse Hidden Ruins (~4% base, ~8% in ruin_sector, spaced on staggered grid, 1 early ruin)
  let ruin: RuinData | null = null;
  const relX = cx - spawnChunk.cx;
  const relY = cy - spawnChunk.cy;
  const guaranteedEarlyRuin = relX === 2 && relY === 0;
  const spacedGridAllowed = Math.abs(relX + relY) % 2 === 1;
  const ruinChance = layoutVariant === 'ruin_sector' ? 0.08 : 0.04;
  if (
    !isOriginChunk &&
    !(relX === 0 && relY === -1) &&
    (guaranteedEarlyRuin || (spacedGridAllowed && rng() < ruinChance))
  ) {
    const ruinTypes: KeyType[] =
      biome === 'restricted'
        ? ['classified', 'vault']
        : biome === 'base' || biome === 'industrial'
          ? ['weapon_storage', 'vault']
          : ['shelter', 'weapon_storage'];
    const ruinType = guaranteedEarlyRuin ? 'shelter' : ruinTypes[Math.floor(rng() * ruinTypes.length)];
    const names = RUIN_NAMES[ruinType];
    const ruinId = `ruin_${seed}_${cx}_${cy}`;
    const rx = worldX + CHUNK_SIZE * 0.5;
    const ry = worldY + CHUNK_SIZE * 0.5;

    // Clear nearby obstacles so ruin entrance has generous breathing room
    for (let i = obstacles.length - 1; i >= 0; i--) {
      if (Math.hypot(obstacles[i].x - rx, obstacles[i].y - ry) < 165) {
        obstacles.splice(i, 1);
      }
    }

    const nameIndex = Math.floor(rng() * names.length);
    ruin = {
      id: ruinId,
      chunkKey: key,
      x: rx,
      y: ry,
      ruinType,
      name: names[nameIndex],
      nameIndex,
      opened: openedRuinsSet.has(ruinId),
      discovered: discoveredRuinsSet.has(ruinId) || openedRuinsSet.has(ruinId),
    };
  }

  // Optional Dynamic World Event (~16% of non-origin chunks without a ruin or guaranteed building)
  let event: WorldEventData | null = null;
  if (!isOriginChunk && !ruin && !(relX === 0 && relY === -1) && rng() < 0.16) {
    const types: WorldEventData['type'][] = ['supply_drop', 'ambush', 'survivor_rescue', 'equipment_warehouse'];
    const type = types[Math.floor(rng() * types.length)];
    const ex = worldX + CHUNK_SIZE * (0.3 + rng() * 0.4);
    const ey = worldY + CHUNK_SIZE * (0.3 + rng() * 0.4);
    for (let i = obstacles.length - 1; i >= 0; i--) {
      if (Math.hypot(obstacles[i].x - ex, obstacles[i].y - ey) < 115) {
        obstacles.splice(i, 1);
      }
    }
    const evtId = `evt_${seed}_${cx}_${cy}`;
    const alreadyDone = completedEventsSet.has(evtId);
    event = alreadyDone
      ? null
      : {
          id: evtId,
          type,
          title: EVENT_TITLES[type],
          x: Math.round(ex),
          y: Math.round(ey),
          expiresAt: 0,
          completed: false,
          rewardCoins: 65 + Math.floor(rng() * 60),
          rewardScore: 140 + Math.floor(rng() * 100),
        };
  }

  // Enterable Sci-Fi Building (guaranteed nearby north of spawn & balanced in outpost_cluster)
  let building: BuildingData | null = null;
  const guaranteedEarlyBuilding = relX === 0 && relY === -1;
  const buildingChance = layoutVariant === 'outpost_cluster' ? 0.25 : 0.14;
  if (!isOriginChunk && !ruin && !event && (guaranteedEarlyBuilding || rng() < buildingChance)) {
    const bTypes: BuildingType[] =
      biome === 'restricted' || biome === 'industrial'
        ? ['cryo_bunker', 'research_pod']
        : ['research_pod', 'colony_lab', 'cryo_bunker'];
    const buildingType = bTypes[Math.floor(rng() * bTypes.length)];
    const bx = Math.round(worldX + CHUNK_SIZE * 0.5);
    const by = Math.round(worldY + CHUNK_SIZE * 0.44);
    const doorX = bx;
    const doorY = by + 74;
    const buildingId = `bldg_${seed}_${cx}_${cy}`;

    // Clear nearby obstacles around building & south entrance threshold so player never gets trapped
    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      if (
        Math.hypot(o.x - bx, o.y - by) < 170 ||
        Math.hypot(o.x - doorX, o.y - (doorY + 40)) < 120
      ) {
        obstacles.splice(i, 1);
      }
    }

    // Add solid roof footprint collision leaving the south entrance doorway completely walkable
    obstacles.push({
      id: `obs_${buildingId}_body`,
      x: bx,
      y: by - 4,
      w: 132,
      h: 112,
      kind: 'building_solid',
      blocksBullets: true,
      tint: 0xffffff,
    });

    building = {
      id: buildingId,
      chunkKey: key,
      x: bx,
      y: by,
      doorX,
      doorY,
      buildingType,
      nameIndex: Math.floor(rng() * 3),
      cleared: clearedBuildingsSet.has(buildingId),
    };
  }

  // Ambient ground details
  const ambientProps: GeneratedChunk['ambientProps'] = [];
  for (let i = 0; i < 6; i++) {
    const kinds: Array<'patch' | 'crater' | 'track'> = ['patch', 'crater', 'track'];
    ambientProps.push({
      x: worldX + rng() * CHUNK_SIZE,
      y: worldY + rng() * CHUNK_SIZE,
      kind: kinds[Math.floor(rng() * kinds.length)],
      angle: rng() * Math.PI * 2,
      scale: 0.7 + rng() * 0.8,
    });
  }

  // Natural curving dirt trails + rich forest flora, fallen logs, wildflowers & weathered military wreckage
  const dirtPaths: GeneratedChunk['dirtPaths'] = [];
  const forestDetails: ForestDetailProp[] = [];
  if (biome === 'forest') {
    const trailCurvePhase = (hashCoords(seed, cx, cy, 701) % 628) / 100;
    const horizontalTrail = (cx + cy) % 2 === 0;
    const steps = 11;
    for (let s = 0; s < steps; s++) {
      const u = s / (steps - 1);
      const wave = Math.sin(u * Math.PI * 2 + trailCurvePhase) * 68;
      const tx = horizontalTrail ? worldX + u * CHUNK_SIZE : worldX + CHUNK_SIZE * 0.5 + wave;
      const ty = horizontalTrail ? worldY + CHUNK_SIZE * 0.5 + wave : worldY + u * CHUNK_SIZE;
      dirtPaths.push({
        x: Math.round(tx),
        y: Math.round(ty),
        angle: (horizontalTrail ? 0 : Math.PI * 0.5) + Math.cos(u * Math.PI * 2 + trailCurvePhase) * 0.38,
        scaleX: 0.9 + rng() * 0.45,
        scaleY: 0.8 + rng() * 0.35,
      });
    }

    const detailCount = isForestClearing ? 22 : 28;
    for (let d = 0; d < detailCount; d++) {
      const px = worldX + 26 + rng() * (CHUNK_SIZE - 52);
      const py = worldY + 26 + rng() * (CHUNK_SIZE - 52);
      // Skip placing foliage directly inside solid building footprints or ruin centers
      if (building && Math.hypot(px - building.x, py - building.y) < 108) continue;
      if (ruin && Math.hypot(px - ruin.x, py - ruin.y) < 76) continue;

      const roll = rng();
      let textureKey = 'tex_forest_fern_0';
      let scale = 0.75 + rng() * 0.5;
      let depthOffset = 1.6;
      if (roll < 0.24) {
        textureKey = `tex_forest_bush_${Math.floor(rng() * 3)}`;
        scale = 0.75 + rng() * 0.52;
        depthOffset = 2.4;
      } else if (roll < 0.46) {
        textureKey = `tex_forest_fern_${Math.floor(rng() * 2)}`;
        scale = 0.72 + rng() * 0.48;
        depthOffset = 1.8;
      } else if (roll < 0.66) {
        textureKey = `tex_forest_flower_${Math.floor(rng() * 3)}`;
        scale = 0.68 + rng() * 0.42;
        depthOffset = 1.7;
      } else if (roll < 0.8) {
        textureKey = `tex_forest_leaves_${Math.floor(rng() * 2)}`;
        scale = 0.8 + rng() * 0.55;
        depthOffset = 1.3;
      } else if (roll < 0.91) {
        textureKey = `tex_forest_log_${Math.floor(rng() * 2)}`;
        scale = 0.8 + rng() * 0.45;
        depthOffset = 2.2;
      } else {
        textureKey = `tex_forest_mil_debris_${Math.floor(rng() * 3)}`;
        scale = 0.78 + rng() * 0.35;
        depthOffset = 2.1;
      }

      forestDetails.push({
        x: Math.round(px),
        y: Math.round(py),
        textureKey,
        angle: rng() * Math.PI * 2,
        scale,
        depthOffset,
      });
    }
  }

  return {
    key,
    cx,
    cy,
    biome,
    obstacles,
    ruin,
    event,
    building,
    ambientProps,
    forestDetails,
    dirtPaths,
  };
}
