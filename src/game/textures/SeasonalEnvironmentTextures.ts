import Phaser from 'phaser';
import {
  BuildingDoorVisualState,
  getSeasonalBuildingKey,
  getSeasonalGroundKey,
  getSeasonalObstacleKey,
} from '../../systems/environmentSystem';
import { BiomeType, ObstacleKind, SeasonEnvironmentType } from '../../types/game';
import {
  drawAsymmetricalRuinWall,
  drawAsymmetricalVaultRuin,
  drawForestRockVariant,
  drawForestTreeVariant,
  drawRealisticForestGroundTile,
} from './ForestAndRuinsTextures';

export { getSeasonalBuildingKey, getSeasonalGroundKey, getSeasonalObstacleKey };
export type { BuildingDoorVisualState };

function seededNoise(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 10000) / 10000;
  };
}

function getSourceImg(scene: Phaser.Scene, key: string): HTMLImageElement | HTMLCanvasElement | null {
  if (!scene.textures.exists(key)) return null;
  const src = scene.textures.get(key).getSourceImage() as HTMLImageElement | HTMLCanvasElement | undefined;
  return src ?? null;
}

const OBSTACLE_DIMS: Record<Exclude<ObstacleKind, 'building_solid'>, [number, number]> = {
  tree: [204, 204],
  barrier: [192, 128],
  ruin_wall: [196, 132],
  tank: [224, 168],
  rock: [164, 164],
  crate: [128, 128],
  warehouse: [224, 168],
};

export const OBSTACLE_VARIANT_COUNTS: Partial<Record<Exclude<ObstacleKind, 'building_solid'>, number>> = {
  tree: 4,
  rock: 4,
  ruin_wall: 5,
};

function drawSeasonalGroundTile(
  scene: Phaser.Scene,
  ctx: CanvasRenderingContext2D,
  biome: BiomeType,
  season: SeasonEnvironmentType
) {
  const rand = seededNoise(biome.length * 911 + season.length * 353);

  if (biome === 'forest') {
    drawRealisticForestGroundTile(ctx, 4201 + season.length * 19);
  } else {
    const baseKey = `tex_ground_${biome}`;
    const baseImg = getSourceImg(scene, baseKey);
    if (baseImg) {
      ctx.drawImage(baseImg, 0, 0, 256, 256);
    } else {
      ctx.fillStyle = biome === 'desert' ? '#5c3c24' : '#181c22';
      ctx.fillRect(0, 0, 256, 256);
    }
  }

  // Subtle dark atmospheric grading + seamless micro-weathering over PBR ground textures
  if (season === 'spring') {
    ctx.fillStyle = 'rgba(16, 42, 32, 0.12)';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 24; i++) {
      const fx = 6 + rand() * 244;
      const fy = 6 + rand() * 244;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(34, 84, 54, 0.24)' : 'rgba(20, 60, 40, 0.20)';
      ctx.beginPath();
      ctx.ellipse(fx, fy, 2.2 + rand() * 2.5, 1.4 + rand() * 1.6, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (season === 'summer') {
    ctx.fillStyle = 'rgba(84, 52, 22, 0.14)';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(28, 18, 10, 0.26)';
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 6; i++) {
      const sx = 24 + rand() * 200;
      const sy = 24 + rand() * 200;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 14, sy + 7);
      ctx.lineTo(sx + 24, sy + 1);
      ctx.stroke();
    }
  } else if (season === 'autumn') {
    ctx.fillStyle = 'rgba(62, 30, 14, 0.18)';
    ctx.fillRect(0, 0, 256, 256);
    const leafColors = ['#9a3412', '#b45309', '#78350f', '#c2410c'];
    for (let i = 0; i < 24; i++) {
      ctx.save();
      ctx.translate(10 + rand() * 236, 10 + rand() * 236);
      ctx.rotate(rand() * Math.PI * 2);
      ctx.fillStyle = leafColors[i % leafColors.length];
      ctx.globalAlpha = 0.58;
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.6, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  } else if (season === 'winter_snow') {
    ctx.fillStyle = 'rgba(203, 213, 225, 0.20)';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 90; i++) {
      const sx = rand() * 256;
      const sy = rand() * 256;
      const r = 0.8 + rand() * 1.9;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(248, 250, 252, 0.36)' : 'rgba(226, 232, 240, 0.22)';
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(241, 245, 249, 0.12)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 8; i++) {
      const fx = rand() * 220;
      const fy = rand() * 240;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + 22 + rand() * 14, fy + 4 + rand() * 4);
      ctx.stroke();
    }
  } else if (season === 'heavy_rain') {
    ctx.fillStyle = 'rgba(6, 12, 20, 0.28)';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 16; i++) {
      const sx = rand() * 230;
      const sy = rand() * 230;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 18 + rand() * 16, sy + 12 + rand() * 10);
      ctx.stroke();
    }
    for (let i = 0; i < 36; i++) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.fillRect(rand() * 254, rand() * 254, 2 + rand() * 3, 2 + rand() * 3);
    }
  } else {
    ctx.fillStyle = 'rgba(51, 65, 85, 0.22)';
    ctx.fillRect(0, 0, 256, 256);
  }
}

function drawSeasonalObstacleTile(
  scene: Phaser.Scene,
  ctx: CanvasRenderingContext2D,
  kind: Exclude<ObstacleKind, 'building_solid'>,
  season: SeasonEnvironmentType,
  variant: number,
  w: number,
  h: number
) {
  if (kind === 'tree') {
    drawForestTreeVariant(ctx, variant, w, h);
  } else if (kind === 'rock') {
    drawForestRockVariant(ctx, variant, w, h);
  } else if (kind === 'ruin_wall') {
    drawAsymmetricalRuinWall(ctx, variant, w, h);
  } else {
    const baseImg = getSourceImg(scene, `tex_obs_${kind}`);
    if (baseImg) {
      ctx.drawImage(baseImg, 0, 0, w, h);
    } else {
      ctx.fillStyle = '#272c35';
      ctx.fillRect(10, 10, w - 20, h - 20);
    }
  }

  // Apply realistic seasonal weathering ONLY inside the alpha silhouette of the prop (`source-atop`)
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  if (season === 'winter_snow') {
    const sg = ctx.createLinearGradient(0, 0, 0, h * 0.65);
    sg.addColorStop(0, 'rgba(241, 245, 249, 0.66)');
    sg.addColorStop(0.55, 'rgba(226, 232, 240, 0.26)');
    sg.addColorStop(1, 'rgba(226, 232, 240, 0)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, w, h);
  } else if (season === 'autumn' && kind === 'tree') {
    ctx.fillStyle = variant % 2 === 0 ? 'rgba(180, 83, 9, 0.44)' : 'rgba(154, 52, 18, 0.36)';
    ctx.fillRect(0, 0, w, h);
  } else if (season === 'heavy_rain') {
    ctx.fillStyle = 'rgba(8, 16, 28, 0.26)';
    ctx.fillRect(0, 0, w, h);
    const rg = ctx.createLinearGradient(0, 0, w, h * 0.45);
    rg.addColorStop(0, 'rgba(186, 230, 253, 0.16)');
    rg.addColorStop(1, 'rgba(186, 230, 253, 0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, w, h);
  } else if (season === 'dense_fog') {
    ctx.fillStyle = 'rgba(71, 85, 105, 0.24)';
    ctx.fillRect(0, 0, w, h);
  } else if (season === 'summer') {
    ctx.fillStyle = 'rgba(120, 72, 30, 0.14)';
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}

function drawSeasonalBuildingTile(
  scene: Phaser.Scene,
  ctx: CanvasRenderingContext2D,
  doorState: BuildingDoorVisualState,
  season: SeasonEnvironmentType
) {
  const baseImg = getSourceImg(scene, `tex_building_${doorState}`);
  if (baseImg) {
    ctx.drawImage(baseImg, 0, 0, 280, 236);
  } else {
    ctx.fillStyle = '#232832';
    ctx.fillRect(20, 16, 240, 192);
  }

  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  if (season === 'winter_snow') {
    const sg = ctx.createLinearGradient(0, 16, 0, 120);
    sg.addColorStop(0, 'rgba(241, 245, 249, 0.62)');
    sg.addColorStop(1, 'rgba(241, 245, 249, 0)');
    ctx.fillStyle = sg;
    ctx.fillRect(20, 16, 240, 110);
  } else if (season === 'heavy_rain') {
    ctx.fillStyle = 'rgba(10, 18, 28, 0.25)';
    ctx.fillRect(0, 0, 280, 236);
  } else if (season === 'dense_fog') {
    ctx.fillStyle = 'rgba(71, 85, 105, 0.20)';
    ctx.fillRect(0, 0, 280, 236);
  }
  ctx.restore();
}

/**
 * Lazily composites seasonal weather layers over the dark semi-realistic biome tiles,
 * multi-species trees, varied rocks, asymmetrical ruins, and outpost buildings.
 */
export function ensureSeasonEnvironmentTextures(
  scene: Phaser.Scene,
  biome: BiomeType,
  season: SeasonEnvironmentType
) {
  const texManager = scene?.textures as (Phaser.Textures.TextureManager & { game?: unknown }) | undefined;
  if (!texManager || !texManager.game) return;

  const groundKey = getSeasonalGroundKey(biome, season);
  if (!texManager.exists(groundKey)) {
    const c = scene.textures.createCanvas(groundKey, 256, 256);
    if (c) {
      drawSeasonalGroundTile(scene, c.getContext(), biome, season);
      c.refresh();
    }
  }

  (Object.keys(OBSTACLE_DIMS) as Array<Exclude<ObstacleKind, 'building_solid'>>).forEach((kind) => {
    const variants = OBSTACLE_VARIANT_COUNTS[kind] ?? 1;
    const [w, h] = OBSTACLE_DIMS[kind];
    for (let v = 0; v < variants; v++) {
      const obsKey = getSeasonalObstacleKey(kind, season, v);
      if (!texManager.exists(obsKey)) {
        const c = scene.textures.createCanvas(obsKey, w, h);
        if (c) {
          drawSeasonalObstacleTile(scene, c.getContext(), kind, season, v, w, h);
          c.refresh();
        }
      }
    }
  });

  // Asymmetrical collapsed vault ruins (3 distinct archetypes x locked/opened)
  for (let v = 0; v < 3; v++) {
    for (const opened of [false, true] as const) {
      const vKey = `tex_ruin_${opened ? 'opened' : 'locked'}_v${v}`;
      if (!texManager.exists(vKey)) {
        const c = scene.textures.createCanvas(vKey, 160, 160);
        if (c) {
          drawAsymmetricalVaultRuin(c.getContext(), v, opened, 160, 160);
          c.refresh();
        }
      }
    }
  }

  (['closed', 'half', 'open'] as const).forEach((doorState) => {
    const bKey = getSeasonalBuildingKey(doorState, season);
    if (!texManager.exists(bKey)) {
      const c = scene.textures.createCanvas(bKey, 280, 236);
      if (c) {
        drawSeasonalBuildingTile(scene, c.getContext(), doorState, season);
        c.refresh();
      }
    }
  });
}
