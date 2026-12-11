import Phaser from 'phaser';
import { ENEMIES_CATALOG } from '../../data/enemies';
import { BiomeType, SaveData } from '../../types/game';

/**
 * Generates high-craft procedural VFX textures (tracers, muzzle flare, sparks,
 * smoke puffs, shockwave rings, brass casings, ground contact shadow, combat drone)
 * and registers safe fallbacks only if PNG sprite/tile/prop assets failed to load.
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
    ctx.scale(1, 0.62);
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 44);
    g.addColorStop(0, 'rgba(0,0,0,0.62)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.34)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    c.refresh();
  }

  // Player bullet tracer (luminous multi-stop streak)
  if (!texManager.exists('tex_bullet_player')) {
    const c = scene.textures.createCanvas('tex_bullet_player', 30, 12)!;
    const ctx = c.getContext();
    const glow = ctx.createLinearGradient(0, 6, 30, 6);
    glow.addColorStop(0, 'rgba(245,158,11,0)');
    glow.addColorStop(0.45, 'rgba(251,191,36,0.55)');
    glow.addColorStop(0.85, '#fde68a');
    glow.addColorStop(1, '#ffffff');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.roundRect(0, 2, 29, 8, 4);
    ctx.fill();

    const core = ctx.createLinearGradient(8, 6, 30, 6);
    core.addColorStop(0, 'rgba(255,255,255,0)');
    core.addColorStop(0.6, '#fef3c7');
    core.addColorStop(1, '#ffffff');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.roundRect(8, 4.2, 21, 3.6, 1.8);
    ctx.fill();
    c.refresh();
  }

  // Enemy plasma / tracer bolt
  if (!texManager.exists('tex_bullet_enemy')) {
    const c = scene.textures.createCanvas('tex_bullet_enemy', 22, 12)!;
    const ctx = c.getContext();
    const outer = ctx.createRadialGradient(13, 6, 1, 12, 6, 10);
    outer.addColorStop(0, '#fecaca');
    outer.addColorStop(0.45, '#ef4444');
    outer.addColorStop(1, 'rgba(239,68,68,0)');
    ctx.fillStyle = outer;
    ctx.fillRect(0, 0, 22, 12);

    ctx.fillStyle = '#fee2e2';
    ctx.beginPath();
    ctx.roundRect(9, 4, 10, 4, 2);
    ctx.fill();
    c.refresh();
  }

  // Layered tactical muzzle flash star + bloom
  if (!texManager.exists('tex_muzzle')) {
    const c = scene.textures.createCanvas('tex_muzzle', 48, 36)!;
    const ctx = c.getContext();
    const bloom = ctx.createRadialGradient(10, 18, 1, 18, 18, 22);
    bloom.addColorStop(0, 'rgba(255,255,255,0.95)');
    bloom.addColorStop(0.35, 'rgba(251,191,36,0.75)');
    bloom.addColorStop(0.75, 'rgba(249,115,22,0.28)');
    bloom.addColorStop(1, 'rgba(245,158,11,0)');
    ctx.fillStyle = bloom;
    ctx.fillRect(0, 0, 48, 36);

    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.moveTo(4, 18);
    ctx.lineTo(44, 10);
    ctx.lineTo(24, 18);
    ctx.lineTo(44, 26);
    ctx.closePath();
    ctx.fill();

    // Cross flare
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(8, 18);
    ctx.lineTo(18, 4);
    ctx.lineTo(22, 18);
    ctx.lineTo(18, 32);
    ctx.closePath();
    ctx.fill();
    c.refresh();
  }

  // Soft smoke puff texture
  if (!texManager.exists('tex_smoke_puff')) {
    const c = scene.textures.createCanvas('tex_smoke_puff', 48, 48)!;
    const ctx = c.getContext();
    const g = ctx.createRadialGradient(24, 24, 2, 24, 24, 22);
    g.addColorStop(0, 'rgba(226,232,240,0.65)');
    g.addColorStop(0.5, 'rgba(100,116,139,0.35)');
    g.addColorStop(1, 'rgba(30,41,59,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(24, 24, 22, 0, Math.PI * 2);
    ctx.fill();
    c.refresh();
  }

  // Glowing spark streak
  if (!texManager.exists('tex_spark')) {
    const c = scene.textures.createCanvas('tex_spark', 20, 8)!;
    const ctx = c.getContext();
    const g = ctx.createLinearGradient(0, 4, 20, 4);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, '#fde68a');
    g.addColorStop(1, '#ffffff');
    ctx.fillStyle = g;
    ctx.fillRect(0, 2.5, 20, 3);
    c.refresh();
  }

  // Shockwave blast ring
  if (!texManager.exists('tex_shockwave_ring')) {
    const c = scene.textures.createCanvas('tex_shockwave_ring', 128, 128)!;
    const ctx = c.getContext();
    const g = ctx.createRadialGradient(64, 64, 34, 64, 64, 60);
    g.addColorStop(0, 'rgba(251,191,36,0)');
    g.addColorStop(0.65, 'rgba(251,191,36,0.55)');
    g.addColorStop(0.85, 'rgba(255,255,255,0.85)');
    g.addColorStop(1, 'rgba(249,115,22,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(64, 64, 60, 0, Math.PI * 2);
    ctx.fill();
    c.refresh();
  }

  // Brass shell casing
  if (!texManager.exists('tex_casing')) {
    const c = scene.textures.createCanvas('tex_casing', 10, 5)!;
    const ctx = c.getContext();
    ctx.fillStyle = '#b45309';
    ctx.fillRect(0, 0, 10, 5);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(1, 1, 7, 2.5);
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(2, 1, 4, 1);
    c.refresh();
  }

  // MQ-4 Tactical Combat Drone (high-detail metallic quad-rotor)
  if (!texManager.exists('tex_drone')) {
    const c = scene.textures.createCanvas('tex_drone', 44, 44)!;
    const ctx = c.getContext();
    // Rotor blur discs
    const rotors: Array<[number, number]> = [
      [10, 10],
      [34, 10],
      [10, 34],
      [34, 34],
    ];
    for (const [rx, ry] of rotors) {
      ctx.fillStyle = 'rgba(56,189,248,0.18)';
      ctx.beginPath();
      ctx.arc(rx, ry, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(148,163,184,0.75)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    // Carbon arms
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(10, 10);
    ctx.lineTo(34, 34);
    ctx.moveTo(34, 10);
    ctx.lineTo(10, 34);
    ctx.stroke();
    // Chassis
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(22, 22, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Optic core
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(22, 22, 3.5, 0, Math.PI * 2);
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
      ctx.fillStyle = biome === 'desert' ? '#574631' : '#1e2421';
      ctx.fillRect(0, 0, 256, 256);
      c.refresh();
    }
  }

  const fallbackObs = ['tree', 'ruin_wall', 'barrier', 'warehouse', 'tank', 'rock', 'crate'];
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

  for (const k of ['tex_ruin_locked', 'tex_ruin_opened', 'tex_evt_supply_drop', 'tex_evt_ambush', 'tex_evt_survivor_rescue', 'tex_evt_equipment_warehouse']) {
    if (!texManager.exists(k)) {
      const c = scene.textures.createCanvas(k, 80, 80)!;
      const ctx = c.getContext();
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.arc(40, 40, 28, 0, Math.PI * 2);
      ctx.fill();
      c.refresh();
    }
  }

  // Fallback check for enemy sprites
  Object.values(ENEMIES_CATALOG).forEach((cfg) => {
    const k = `sheet_enemy_${cfg.id}`;
    if (!texManager.exists(k)) {
      const fSize = cfg.isBoss ? 192 : 128;
      const c = scene.textures.createCanvas(k, fSize * 4, fSize)!;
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
 * Ensures the player spritesheet texture key is available and computes subtle tint
 * accent if desired without destroying preloaded illustrated spritesheets.
 */
export function bakePlayerTexture(scene: Phaser.Scene, _save: SaveData): string {
  const texManager = scene?.textures as (Phaser.Textures.TextureManager & { game?: unknown }) | undefined;
  if (!texManager || !texManager.game) {
    return 'sheet_player';
  }
  if (texManager.exists('sheet_player')) {
    return 'sheet_player';
  }
  // Emergency fallback single-frame canvas if PNG wasn't loaded
  const fallbackKey = 'tex_player_fallback';
  if (!texManager.exists(fallbackKey)) {
    const c = scene.textures.createCanvas(fallbackKey, 128, 128)!;
    const ctx = c.getContext();
    ctx.fillStyle = '#3f4d3b';
    ctx.beginPath();
    ctx.arc(64, 64, 24, 0, Math.PI * 2);
    ctx.fill();
    c.refresh();
  }
  return fallbackKey;
}
