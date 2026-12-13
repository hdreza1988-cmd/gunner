import Phaser from 'phaser';
import { ENEMIES_CATALOG } from '../../data/enemies';
import { BiomeType, SaveData } from '../../types/game';
import {
  drawAsymmetricalVaultRuin,
  drawRealisticForestGroundTile,
  ensureForestDetailTextures,
} from './ForestAndRuinsTextures';
import {
  ensureTacticalEnemySheets,
  ensureTacticalHeldWeapons,
  ensureTacticalHeroSheet,
} from './TacticalSprites';

/**
 * Generates dark semi-realistic military sci-fi VFX & fallback textures
 * (ballistic/rail tracers, gunpowder/plasma muzzle blooms, volumetric smoke,
 * brass/cell casings, matte stealth UAV quad-drone, metallic badges).
 */
export function ensureBaseTextures(scene: Phaser.Scene) {
  const texManager = scene?.textures as (Phaser.Textures.TextureManager & { game?: unknown }) | undefined;
  if (!texManager || !texManager.game) return;

  if (!texManager.exists('tex_contact_shadow')) {
    const c = scene.textures.createCanvas('tex_contact_shadow', 96, 64)!;
    const ctx = c.getContext();
    ctx.save();
    ctx.translate(48, 32);
    ctx.scale(1, 0.72);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 44);
    g.addColorStop(0, 'rgba(4, 6, 10, 0.70)');
    g.addColorStop(0.55, 'rgba(4, 6, 10, 0.35)');
    g.addColorStop(1, 'rgba(4, 6, 10, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    c.refresh();
  }

  if (!texManager.exists('tex_bullet_player')) {
    const c = scene.textures.createCanvas('tex_bullet_player', 40, 14)!;
    const ctx = c.getContext();
    const g = ctx.createLinearGradient(0, 7, 40, 7);
    g.addColorStop(0, 'rgba(56, 189, 248, 0)');
    g.addColorStop(0.35, 'rgba(245, 158, 11, 0.45)');
    g.addColorStop(0.78, 'rgba(253, 224, 71, 0.92)');
    g.addColorStop(1, '#ffffff');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(22, 7, 17, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.ellipse(31, 7, 7, 1.4, 0, 0, Math.PI * 2);
    ctx.fill();
    c.refresh();
  }

  if (!texManager.exists('tex_bullet_enemy')) {
    const c = scene.textures.createCanvas('tex_bullet_enemy', 28, 14)!;
    const ctx = c.getContext();
    const outer = ctx.createRadialGradient(18, 7, 1, 16, 7, 10);
    outer.addColorStop(0, '#fef08a');
    outer.addColorStop(0.45, '#84cc16');
    outer.addColorStop(0.85, 'rgba(63, 98, 18, 0.5)');
    outer.addColorStop(1, 'rgba(63, 98, 18, 0)');
    ctx.fillStyle = outer;
    ctx.beginPath();
    ctx.ellipse(15, 7, 12, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    c.refresh();
  }

  if (!texManager.exists('tex_muzzle')) {
    const c = scene.textures.createCanvas('tex_muzzle', 56, 40)!;
    const ctx = c.getContext();
    const glow = ctx.createRadialGradient(12, 20, 1, 20, 20, 24);
    glow.addColorStop(0, 'rgba(255,255,255,0.95)');
    glow.addColorStop(0.3, 'rgba(251,191,36,0.75)');
    glow.addColorStop(0.7, 'rgba(234,88,12,0.28)');
    glow.addColorStop(1, 'rgba(234,88,12,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 56, 40);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.92)';
    ctx.beginPath();
    ctx.moveTo(6, 20);
    ctx.lineTo(50, 15);
    ctx.lineTo(24, 20);
    ctx.lineTo(50, 25);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(16, 20, 6, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    c.refresh();
  }

  if (!texManager.exists('tex_smoke_puff')) {
    const c = scene.textures.createCanvas('tex_smoke_puff', 48, 48)!;
    const ctx = c.getContext();
    const g = ctx.createRadialGradient(24, 24, 2, 24, 24, 22);
    g.addColorStop(0, 'rgba(148, 163, 184, 0.55)');
    g.addColorStop(0.55, 'rgba(71, 85, 105, 0.28)');
    g.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(24, 24, 22, 0, Math.PI * 2);
    ctx.fill();
    c.refresh();
  }

  if (!texManager.exists('tex_spark')) {
    const c = scene.textures.createCanvas('tex_spark', 22, 8)!;
    const ctx = c.getContext();
    const g = ctx.createLinearGradient(0, 4, 22, 4);
    g.addColorStop(0, 'rgba(251, 146, 60, 0)');
    g.addColorStop(0.5, '#fbbf24');
    g.addColorStop(1, '#ffffff');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(11, 4, 10, 2, 0, 0, Math.PI * 2);
    ctx.fill();
    c.refresh();
  }

  if (!texManager.exists('tex_shockwave_ring')) {
    const c = scene.textures.createCanvas('tex_shockwave_ring', 128, 128)!;
    const ctx = c.getContext();
    const g = ctx.createRadialGradient(64, 64, 34, 64, 64, 60);
    g.addColorStop(0, 'rgba(245, 158, 11, 0)');
    g.addColorStop(0.65, 'rgba(245, 158, 11, 0.55)');
    g.addColorStop(0.85, 'rgba(254, 243, 199, 0.85)');
    g.addColorStop(1, 'rgba(180, 83, 9, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(64, 64, 60, 0, Math.PI * 2);
    ctx.fill();
    c.refresh();
  }

  if (!texManager.exists('tex_fog_vignette')) {
    const c = scene.textures.createCanvas('tex_fog_vignette', 512, 512)!;
    const ctx = c.getContext();
    const g = ctx.createRadialGradient(256, 256, 95, 256, 256, 256);
    g.addColorStop(0, 'rgba(255, 255, 255, 0)');
    g.addColorStop(0.55, 'rgba(255, 255, 255, 0.35)');
    g.addColorStop(0.85, 'rgba(255, 255, 255, 0.78)');
    g.addColorStop(1, 'rgba(255, 255, 255, 1)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);
    c.refresh();
  }

  if (!texManager.exists('tex_casing')) {
    const c = scene.textures.createCanvas('tex_casing', 12, 6)!;
    const ctx = c.getContext();
    const g = ctx.createLinearGradient(0, 0, 12, 6);
    g.addColorStop(0, '#78350f');
    g.addColorStop(0.5, '#d97706');
    g.addColorStop(1, '#fbbf24');
    ctx.fillStyle = g;
    ctx.fillRect(1, 1.5, 9, 3);
    ctx.fillStyle = '#451a03';
    ctx.fillRect(10, 1.5, 1.5, 3);
    c.refresh();
  }

  // Matte stealth quad-rotor tactical UAV drone
  if (!texManager.exists('tex_drone')) {
    const c = scene.textures.createCanvas('tex_drone', 56, 56)!;
    const ctx = c.getContext();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(12, 12); ctx.lineTo(44, 44);
    ctx.moveTo(44, 12); ctx.lineTo(12, 44);
    ctx.stroke();

    // Rotor wash rings
    for (const [rx, ry] of [[12, 12], [44, 12], [12, 44], [44, 44]]) {
      ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.beginPath();
      ctx.arc(rx, ry, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(rx, ry, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Center carbon fuselage + optic
    const fg = ctx.createRadialGradient(26, 26, 2, 28, 28, 12);
    fg.addColorStop(0, '#475569');
    fg.addColorStop(1, '#0f172a');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(28, 28, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(31, 28, 3, 0, Math.PI * 2);
    ctx.fill();
    c.refresh();
  }

  // Weathered metallic tactical lock emblem for sealed vaults
  if (!texManager.exists('tex_lock_icon')) {
    const c = scene.textures.createCanvas('tex_lock_icon', 36, 36)!;
    const ctx = c.getContext();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.beginPath();
    ctx.arc(18, 19, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(18, 14, 6, Math.PI, 0, false);
    ctx.stroke();

    const bg = ctx.createLinearGradient(10, 15, 26, 30);
    bg.addColorStop(0, '#fbbf24');
    bg.addColorStop(0.5, '#d97706');
    bg.addColorStop(1, '#78350f');
    ctx.fillStyle = bg;
    ctx.fillRect(10, 15, 16, 14);
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(18, 21, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(17, 22, 2, 4);
    c.refresh();
  }

  if (!texManager.exists('tex_mag_cell')) {
    const c = scene.textures.createCanvas('tex_mag_cell', 18, 12)!;
    const ctx = c.getContext();
    ctx.fillStyle = '#18181b';
    ctx.fillRect(2, 2, 14, 8);
    ctx.fillStyle = '#52525b';
    ctx.fillRect(3, 3, 12, 2);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(5, 6, 8, 2);
    c.refresh();
  }

  // World-space steel tactical badges (zero text)
  if (!texManager.exists('tex_badge_building')) {
    const c = scene.textures.createCanvas('tex_badge_building', 36, 36)!;
    const ctx = c.getContext();
    ctx.fillStyle = 'rgba(12, 16, 23, 0.90)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(18, 18, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(11, 14, 14, 11);
    ctx.fillStyle = '#0c1017';
    ctx.fillRect(15.5, 19, 5, 6);
    ctx.beginPath();
    ctx.moveTo(9, 15);
    ctx.lineTo(18, 8);
    ctx.lineTo(27, 15);
    ctx.closePath();
    ctx.fillStyle = '#bae6fd';
    ctx.fill();
    c.refresh();
  }

  if (!texManager.exists('tex_badge_building_cleared')) {
    const c = scene.textures.createCanvas('tex_badge_building_cleared', 36, 36)!;
    const ctx = c.getContext();
    ctx.fillStyle = 'rgba(10, 26, 22, 0.92)';
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(18, 18, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#6ee7b7';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(11, 18.5);
    ctx.lineTo(16, 23.5);
    ctx.lineTo(25.5, 13);
    ctx.stroke();
    c.refresh();
  }

  if (!texManager.exists('tex_badge_exit')) {
    const c = scene.textures.createCanvas('tex_badge_exit', 36, 36)!;
    const ctx = c.getContext();
    ctx.fillStyle = 'rgba(10, 26, 22, 0.92)';
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(18, 18, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#6ee7b7';
    ctx.beginPath();
    ctx.moveTo(18, 27);
    ctx.lineTo(10, 17);
    ctx.lineTo(15, 17);
    ctx.lineTo(15, 9);
    ctx.lineTo(21, 9);
    ctx.lineTo(21, 17);
    ctx.lineTo(26, 17);
    ctx.closePath();
    ctx.fill();
    c.refresh();
  }

  ensureForestDetailTextures(scene);

  const biomes: BiomeType[] = ['forest', 'city', 'base', 'industrial', 'desert', 'restricted'];
  for (const biome of biomes) {
    const k = `tex_ground_${biome}`;
    if (!texManager.exists(k)) {
      const c = scene.textures.createCanvas(k, 256, 256)!;
      const ctx = c.getContext();
      if (biome === 'forest') {
        drawRealisticForestGroundTile(ctx, 4201);
      } else {
        ctx.fillStyle = biome === 'desert' ? '#5c3c24' : '#181c22';
        ctx.fillRect(0, 0, 256, 256);
      }
      c.refresh();
    }
  }

  const fallbackObs = ['tree', 'ruin_wall', 'barrier', 'warehouse', 'tank', 'rock', 'crate', 'building_solid'];
  for (const kind of fallbackObs) {
    const k = `tex_obs_${kind}`;
    if (!texManager.exists(k)) {
      const c = scene.textures.createCanvas(k, 80, 80)!;
      const ctx = c.getContext();
      ctx.fillStyle = '#272c35';
      ctx.fillRect(10, 10, 60, 60);
      c.refresh();
    }
  }

  const singleFallbacks = [
    'tex_ruin_locked',
    'tex_ruin_opened',
    'tex_evt_supply_drop',
    'tex_evt_ambush',
    'tex_evt_survivor_rescue',
    'tex_evt_equipment_warehouse',
    'tex_building_closed',
    'tex_building_half',
    'tex_building_open',
    'tex_interior_floor',
    'tex_interior_wall',
    'tex_interior_console',
    'tex_interior_chest',
    'tex_interior_chest_opened',
    'tex_interior_cryopod',
    'tex_interior_exit_pad',
  ];
  for (const k of singleFallbacks) {
    if (!texManager.exists(k)) {
      if (k === 'tex_ruin_locked' || k === 'tex_ruin_opened') {
        const c = scene.textures.createCanvas(k, 160, 160)!;
        drawAsymmetricalVaultRuin(c.getContext(), 0, k === 'tex_ruin_opened', 160, 160);
        c.refresh();
      } else {
        const c = scene.textures.createCanvas(k, 80, 80)!;
        const ctx = c.getContext();
        ctx.fillStyle = '#181c24';
        ctx.fillRect(4, 4, 72, 72);
        c.refresh();
      }
    }
  }

  ensureTacticalHeldWeapons(scene);
  ensureTacticalEnemySheets(scene);

  Object.values(ENEMIES_CATALOG).forEach((cfg) => {
    const k = `sheet_enemy_${cfg.id}`;
    if (!texManager.exists(k)) {
      const fSize = cfg.isBoss ? 224 : 144;
      const c = scene.textures.createCanvas(k, fSize * 6, fSize * 4)!;
      const ctx = c.getContext();
      ctx.fillStyle = '#3f4754';
      ctx.beginPath();
      ctx.arc(fSize / 2, fSize / 2, cfg.radius, 0, Math.PI * 2);
      ctx.fill();
      c.refresh();
    }
  });
}

export function bakePlayerTexture(scene: Phaser.Scene, save: SaveData): string {
  const texManager = scene?.textures as (Phaser.Textures.TextureManager & { game?: unknown }) | undefined;
  if (!texManager || !texManager.game) {
    return 'sheet_player';
  }
  return ensureTacticalHeroSheet(scene, save);
}
