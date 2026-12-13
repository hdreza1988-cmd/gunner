import Phaser from 'phaser';
import { ENEMIES_CATALOG } from '../../data/enemies';
import { BiomeType, SaveData } from '../../types/game';
import {
  ensureHeldWeaponTextures,
  ensureUpgradedEnemySheets,
  ensureUpgradedHeroSheet,
} from './CartoonSprites';

/**
 * Generates cartoon sci-fi procedural VFX textures (plasma bolts, energy flare,
 * toxic/plasma puffs, shockwaves, spent plasma cells, ground contact shadows,
 * Alien Scout Drone) and registers safe fallbacks if any PNG asset failed to load.
 */
export function ensureBaseTextures(scene: Phaser.Scene) {
  const texManager = scene?.textures as (Phaser.Textures.TextureManager & { game?: unknown }) | undefined;
  if (!texManager || !texManager.game) return;

  // Ground contact shadow (soft radial ellipse)
  if (!texManager.exists('tex_contact_shadow')) {
    const c = scene.textures.createCanvas('tex_contact_shadow', 96, 64)!;
    const ctx = c.getContext();
    ctx.save();
    ctx.translate(48, 32);
    ctx.scale(1, 0.72);
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 44);
    g.addColorStop(0, 'rgba(6,10,22,0.58)');
    g.addColorStop(0.55, 'rgba(6,10,22,0.32)');
    g.addColorStop(1, 'rgba(6,10,22,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    c.refresh();
  }

  // Player plasma pulse streak (cel-shaded cyan-white beam)
  if (!texManager.exists('tex_bullet_player')) {
    const c = scene.textures.createCanvas('tex_bullet_player', 34, 14)!;
    const ctx = c.getContext();
    const glow = ctx.createLinearGradient(0, 7, 34, 7);
    glow.addColorStop(0, 'rgba(6,182,212,0)');
    glow.addColorStop(0.4, 'rgba(34,211,238,0.65)');
    glow.addColorStop(0.85, '#a5f3fc');
    glow.addColorStop(1, '#ffffff');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.roundRect(1, 2, 32, 10, 5);
    ctx.fill();

    ctx.strokeStyle = '#083344';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    const core = ctx.createLinearGradient(10, 7, 33, 7);
    core.addColorStop(0, 'rgba(255,255,255,0)');
    core.addColorStop(0.55, '#cffafe');
    core.addColorStop(1, '#ffffff');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.roundRect(10, 4.5, 22, 5, 2.5);
    ctx.fill();
    c.refresh();
  }

  // Enemy bio-plasma / acid spore bolt
  if (!texManager.exists('tex_bullet_enemy')) {
    const c = scene.textures.createCanvas('tex_bullet_enemy', 26, 14)!;
    const ctx = c.getContext();
    const outer = ctx.createRadialGradient(15, 7, 1, 14, 7, 11);
    outer.addColorStop(0, '#ecfccb');
    outer.addColorStop(0.45, '#84cc16');
    outer.addColorStop(1, 'rgba(132,204,22,0)');
    ctx.fillStyle = outer;
    ctx.fillRect(0, 0, 26, 14);

    ctx.fillStyle = '#d9f99d';
    ctx.strokeStyle = '#1a2e05';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(8, 3.5, 13, 7, 3.5);
    ctx.fill();
    ctx.stroke();
    c.refresh();
  }

  // Cartoon plasma muzzle star + bloom
  if (!texManager.exists('tex_muzzle')) {
    const c = scene.textures.createCanvas('tex_muzzle', 52, 40)!;
    const ctx = c.getContext();
    const bloom = ctx.createRadialGradient(12, 20, 2, 20, 20, 24);
    bloom.addColorStop(0, 'rgba(255,255,255,0.95)');
    bloom.addColorStop(0.35, 'rgba(34,211,238,0.85)');
    bloom.addColorStop(0.75, 'rgba(56,189,248,0.3)');
    bloom.addColorStop(1, 'rgba(6,182,212,0)');
    ctx.fillStyle = bloom;
    ctx.fillRect(0, 0, 52, 40);

    ctx.fillStyle = '#67e8f9';
    ctx.strokeStyle = '#083344';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(4, 20);
    ctx.lineTo(48, 10);
    ctx.lineTo(26, 20);
    ctx.lineTo(48, 30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(10, 20);
    ctx.lineTo(22, 6);
    ctx.lineTo(26, 20);
    ctx.lineTo(22, 34);
    ctx.closePath();
    ctx.fill();
    c.refresh();
  }

  // Stylized cartoon spore/plasma mist puff
  if (!texManager.exists('tex_smoke_puff')) {
    const c = scene.textures.createCanvas('tex_smoke_puff', 48, 48)!;
    const ctx = c.getContext();
    const g = ctx.createRadialGradient(24, 24, 2, 24, 24, 22);
    g.addColorStop(0, 'rgba(165,243,252,0.72)');
    g.addColorStop(0.55, 'rgba(56,189,248,0.34)');
    g.addColorStop(1, 'rgba(14,116,144,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(24, 24, 22, 0, Math.PI * 2);
    ctx.fill();
    c.refresh();
  }

  // Energy spark streak
  if (!texManager.exists('tex_spark')) {
    const c = scene.textures.createCanvas('tex_spark', 22, 8)!;
    const ctx = c.getContext();
    const g = ctx.createLinearGradient(0, 4, 22, 4);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, '#67e8f9');
    g.addColorStop(1, '#ffffff');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(0, 2, 22, 4, 2);
    ctx.fill();
    c.refresh();
  }

  // Sci-Fi shockwave blast ring
  if (!texManager.exists('tex_shockwave_ring')) {
    const c = scene.textures.createCanvas('tex_shockwave_ring', 128, 128)!;
    const ctx = c.getContext();
    const g = ctx.createRadialGradient(64, 64, 34, 64, 64, 60);
    g.addColorStop(0, 'rgba(34,211,238,0)');
    g.addColorStop(0.65, 'rgba(34,211,238,0.62)');
    g.addColorStop(0.85, 'rgba(255,255,255,0.92)');
    g.addColorStop(1, 'rgba(168,85,247,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(64, 64, 60, 0, Math.PI * 2);
    ctx.fill();
    c.refresh();
  }

  // Spent glowing plasma battery capsule
  if (!texManager.exists('tex_casing')) {
    const c = scene.textures.createCanvas('tex_casing', 12, 6)!;
    const ctx = c.getContext();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(0, 0, 12, 6, 2);
    ctx.fill();
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(2, 1.5, 8, 3);
    ctx.fillStyle = '#cffafe';
    ctx.fillRect(3, 1.5, 4, 1.5);
    c.refresh();
  }

  // Xeno-Scout Hover Drone (strict 90° top-down cartoon sci-fi saucer pod)
  if (!texManager.exists('tex_drone')) {
    const c = scene.textures.createCanvas('tex_drone', 48, 48)!;
    const ctx = c.getContext();
    // Glowing outer thruster halo
    ctx.fillStyle = 'rgba(34,211,238,0.22)';
    ctx.beginPath();
    ctx.arc(24, 24, 21, 0, Math.PI * 2);
    ctx.fill();
    // Cobalt chassis shell + bold dark outline
    ctx.fillStyle = '#2563eb';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(24, 24, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Specular cartoon highlight lobe
    ctx.fillStyle = '#60a5fa';
    ctx.beginPath();
    ctx.arc(20, 19, 6, 0, Math.PI * 2);
    ctx.fill();
    // Cyan AI core optic
    ctx.fillStyle = '#67e8f9';
    ctx.beginPath();
    ctx.arc(24, 24, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#083344';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    c.refresh();
  }

  // World-space cartoon padlock icon for locked ruins & sealed vaults
  if (!texManager.exists('tex_lock_icon')) {
    const c = scene.textures.createCanvas('tex_lock_icon', 36, 36)!;
    const ctx = c.getContext();
    // Soft amber halo
    ctx.fillStyle = 'rgba(245, 158, 11, 0.28)';
    ctx.beginPath();
    ctx.arc(18, 19, 15, 0, Math.PI * 2);
    ctx.fill();
    // Shackle loop
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#07101f';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(18, 14, 6.5, Math.PI, 0, false);
    ctx.stroke();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(18, 14, 6.5, Math.PI, 0, false);
    ctx.stroke();
    // Padlock body
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = '#07101f';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(9, 15, 18, 15, 4);
    ctx.fill();
    ctx.stroke();
    // Specular highlight & keyhole
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(11.5, 17, 5, 3);
    ctx.fillStyle = '#07101f';
    ctx.beginPath();
    ctx.arc(18, 21.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(17, 22, 2, 4.5);
    c.refresh();
  }

  // Plasma magazine battery cell for synchronized reload animation
  if (!texManager.exists('tex_mag_cell')) {
    const c = scene.textures.createCanvas('tex_mag_cell', 18, 12)!;
    const ctx = c.getContext();
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#07101f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(2, 2, 14, 8, 2.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(4.5, 4, 9, 4);
    ctx.fillStyle = '#ecfeff';
    ctx.fillRect(5.5, 4.5, 5, 1.8);
    c.refresh();
  }

  // World-space icon badges (zero floating world text)
  if (!texManager.exists('tex_badge_building')) {
    const c = scene.textures.createCanvas('tex_badge_building', 36, 36)!;
    const ctx = c.getContext();
    ctx.fillStyle = 'rgba(8, 14, 28, 0.88)';
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(18, 18, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(10, 13, 16, 13);
    ctx.fillStyle = '#081020';
    ctx.fillRect(15, 19, 6, 7);
    ctx.beginPath();
    ctx.moveTo(8, 14);
    ctx.lineTo(18, 7);
    ctx.lineTo(28, 14);
    ctx.closePath();
    ctx.fillStyle = '#67e8f9';
    ctx.fill();
    c.refresh();
  }

  if (!texManager.exists('tex_badge_building_cleared')) {
    const c = scene.textures.createCanvas('tex_badge_building_cleared', 36, 36)!;
    const ctx = c.getContext();
    ctx.fillStyle = 'rgba(6, 78, 59, 0.9)';
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(18, 18, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#6ee7b7';
    ctx.lineWidth = 3.2;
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
    ctx.fillStyle = 'rgba(6, 78, 59, 0.9)';
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2.4;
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

  // Safe emergency fallback textures ONLY if PNG asset failed to preload
  const biomes: BiomeType[] = ['forest', 'city', 'base', 'industrial', 'desert', 'restricted'];
  for (const biome of biomes) {
    const k = `tex_ground_${biome}`;
    if (!texManager.exists(k)) {
      const c = scene.textures.createCanvas(k, 256, 256)!;
      const ctx = c.getContext();
      ctx.fillStyle = biome === 'desert' ? '#9a5422' : '#182436';
      ctx.fillRect(0, 0, 256, 256);
      c.refresh();
    }
  }

  const fallbackObs = ['tree', 'ruin_wall', 'barrier', 'warehouse', 'tank', 'rock', 'crate', 'building_solid'];
  for (const kind of fallbackObs) {
    const k = `tex_obs_${kind}`;
    if (!texManager.exists(k)) {
      const c = scene.textures.createCanvas(k, 80, 80)!;
      const ctx = c.getContext();
      ctx.fillStyle = '#334155';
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
      const c = scene.textures.createCanvas(k, 80, 80)!;
      const ctx = c.getContext();
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(4, 4, 72, 72);
      c.refresh();
    }
  }

  ensureHeldWeaponTextures(scene);
  ensureUpgradedEnemySheets(scene);

  Object.values(ENEMIES_CATALOG).forEach((cfg) => {
    const k = `sheet_enemy_${cfg.id}`;
    if (!texManager.exists(k)) {
      const fSize = cfg.isBoss ? 224 : 144;
      const c = scene.textures.createCanvas(k, fSize * 6, fSize * 4)!;
      const ctx = c.getContext();
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.arc(fSize / 2, fSize / 2, cfg.radius, 0, Math.PI * 2);
      ctx.fill();
      c.refresh();
    }
  });
}

/**
 * Resolves the active alien hero spritesheet texture key.
 */
export function bakePlayerTexture(scene: Phaser.Scene, save: SaveData): string {
  const texManager = scene?.textures as (Phaser.Textures.TextureManager & { game?: unknown }) | undefined;
  if (!texManager || !texManager.game) {
    return 'sheet_player';
  }
  return ensureUpgradedHeroSheet(scene, save);
}
