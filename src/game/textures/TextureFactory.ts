import Phaser from 'phaser';
import { ENEMIES_CATALOG } from '../../data/enemies';
import { WEAPONS_CATALOG } from '../../data/weapons';
import { BiomeType, SaveData } from '../../types/game';

function hexToCss(hex: number, alpha = 1): string {
  const r = (hex >> 16) & 255;
  const g = (hex >> 8) & 255;
  const b = hex & 255;
  return alpha < 1 ? `rgba(${r},${g},${b},${alpha})` : `rgb(${r},${g},${b})`;
}

function shadeHex(hex: number, factor: number): string {
  const r = Math.min(255, Math.max(0, Math.round(((hex >> 16) & 255) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((hex >> 8) & 255) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((hex & 255) * factor)));
  return `rgb(${r},${g},${b})`;
}

export function ensureBaseTextures(scene: Phaser.Scene) {
  if (scene.textures.exists('tex_bullet_player')) return;

  // Player bullet tracer
  {
    const c = scene.textures.createCanvas('tex_bullet_player', 22, 8)!;
    const ctx = c.getContext();
    const grad = ctx.createLinearGradient(0, 4, 22, 4);
    grad.addColorStop(0, 'rgba(245,158,11,0)');
    grad.addColorStop(0.5, '#fbbf24');
    grad.addColorStop(1, '#fef3c7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 2, 22, 4);
    c.refresh();
  }

  // Enemy bullet tracer
  {
    const c = scene.textures.createCanvas('tex_bullet_enemy', 16, 8)!;
    const ctx = c.getContext();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.roundRect(1, 1.5, 14, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = '#fecaca';
    ctx.fillRect(9, 2.5, 5, 3);
    c.refresh();
  }

  // Muzzle flash
  {
    const c = scene.textures.createCanvas('tex_muzzle', 36, 28)!;
    const ctx = c.getContext();
    const g = ctx.createRadialGradient(6, 14, 1, 18, 14, 16);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, '#fbbf24');
    g.addColorStop(1, 'rgba(245,158,11,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(2, 14);
    ctx.lineTo(32, 4);
    ctx.lineTo(24, 14);
    ctx.lineTo(32, 24);
    ctx.closePath();
    ctx.fill();
    c.refresh();
  }

  // Brass casing
  {
    const c = scene.textures.createCanvas('tex_casing', 8, 4)!;
    const ctx = c.getContext();
    ctx.fillStyle = '#d97706';
    ctx.fillRect(0, 0, 8, 4);
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(2, 1, 4, 1.5);
    c.refresh();
  }

  // Drone sprite
  {
    const c = scene.textures.createCanvas('tex_drone', 34, 34)!;
    const ctx = c.getContext();
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.arc(18, 20, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(6, 6);
    ctx.lineTo(28, 28);
    ctx.moveTo(28, 6);
    ctx.lineTo(6, 28);
    ctx.stroke();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(17, 17, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(17, 17, 3, 0, Math.PI * 2);
    ctx.fill();
    c.refresh();
  }

  // Biome ground tile textures (256x256 seamless-feel)
  const biomePalettes: Record<BiomeType, { base: string; accent: string; detail: string; grid: string }> = {
    forest: { base: '#1e2a1f', accent: '#263626', detail: '#172118', grid: 'rgba(255,255,255,0.03)' },
    city: { base: '#25282e', accent: '#2e323a', detail: '#1b1e23', grid: 'rgba(255,255,255,0.05)' },
    base: { base: '#242a26', accent: '#2e3630', detail: '#1b201d', grid: 'rgba(217,119,6,0.05)' },
    industrial: { base: '#262423', accent: '#33302e', detail: '#1c1a19', grid: 'rgba(245,158,11,0.05)' },
    desert: { base: '#574631', accent: '#665239', detail: '#473927', grid: 'rgba(0,0,0,0.04)' },
    restricted: { base: '#1a1c24', accent: '#232733', detail: '#12141a', grid: 'rgba(239,68,68,0.06)' },
  };

  (Object.keys(biomePalettes) as BiomeType[]).forEach((biome) => {
    const p = biomePalettes[biome];
    const c = scene.textures.createCanvas(`tex_ground_${biome}`, 256, 256)!;
    const ctx = c.getContext();
    ctx.fillStyle = p.base;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle organic patches
    for (let i = 0; i < 42; i++) {
      const rx = ((i * 73) % 240) + 8;
      const ry = ((i * 137) % 240) + 8;
      const rad = 8 + (i % 18);
      ctx.fillStyle = i % 2 === 0 ? p.accent : p.detail;
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.arc(rx, ry, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Subtle tactical grid or asphalt joints
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (let g = 0; g <= 256; g += 64) {
      ctx.beginPath();
      ctx.moveTo(g, 0);
      ctx.lineTo(g, 256);
      ctx.moveTo(0, g);
      ctx.lineTo(256, g);
      ctx.stroke();
    }
    c.refresh();
  });

  // Obstacle textures (slightly angled 2.5D top-down look with depth skirt & shadow)
  const makeObstacleTex = (key: string, w: number, h: number, drawFn: (ctx: CanvasRenderingContext2D) => void) => {
    const c = scene.textures.createCanvas(key, w, h)!;
    drawFn(c.getContext());
    c.refresh();
  };

  makeObstacleTex('tex_obs_tree', 84, 84, (ctx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(46, 52, 28, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3f2e21';
    ctx.beginPath();
    ctx.arc(42, 46, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1f3b22';
    ctx.beginPath();
    ctx.arc(42, 40, 27, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2c532f';
    ctx.beginPath();
    ctx.arc(38, 35, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a6b3e';
    ctx.beginPath();
    ctx.arc(35, 31, 12, 0, Math.PI * 2);
    ctx.fill();
  });

  makeObstacleTex('tex_obs_ruin_wall', 104, 54, (ctx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(8, 12, 94, 40);
    ctx.fillStyle = '#3f3f46';
    ctx.fillRect(4, 14, 94, 34);
    ctx.fillStyle = '#52525b';
    ctx.fillRect(4, 4, 94, 18);
    ctx.strokeStyle = '#27272a';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, 94, 44);
    // Rebar & rubble
    ctx.fillStyle = '#71717a';
    ctx.fillRect(14, 8, 26, 6);
    ctx.fillRect(58, 10, 24, 5);
  });

  makeObstacleTex('tex_obs_barrier', 82, 44, (ctx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.fillRect(8, 10, 72, 32);
    ctx.fillStyle = '#4b5563';
    ctx.beginPath();
    ctx.roundRect(4, 6, 72, 30, 5);
    ctx.fill();
    ctx.fillStyle = '#6b7280';
    ctx.fillRect(6, 7, 68, 10);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(10, 9, 10, 6);
    ctx.fillRect(36, 9, 10, 6);
    ctx.fillRect(60, 9, 10, 6);
  });

  makeObstacleTex('tex_obs_warehouse', 110, 78, (ctx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(10, 12, 96, 64);
    ctx.fillStyle = '#2e352d';
    ctx.fillRect(4, 24, 98, 48);
    ctx.fillStyle = '#3f493d';
    ctx.fillRect(4, 4, 98, 32);
    ctx.strokeStyle = '#1f241f';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, 98, 68);
    // Corrugated ribs
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    for (let x = 14; x < 96; x += 12) {
      ctx.beginPath();
      ctx.moveTo(x, 6);
      ctx.lineTo(x, 34);
      ctx.stroke();
    }
  });

  makeObstacleTex('tex_obs_tank', 92, 92, (ctx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath();
    ctx.arc(50, 52, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#44403c';
    ctx.beginPath();
    ctx.arc(46, 46, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#57534e';
    ctx.beginPath();
    ctx.arc(42, 41, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(46, 46, 22, 0.2, Math.PI * 1.4);
    ctx.stroke();
  });

  makeObstacleTex('tex_obs_rock', 76, 64, (ctx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(42, 38, 29, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#57534e';
    ctx.beginPath();
    ctx.moveTo(14, 34);
    ctx.lineTo(24, 14);
    ctx.lineTo(52, 12);
    ctx.lineTo(66, 30);
    ctx.lineTo(56, 48);
    ctx.lineTo(20, 48);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#78716c';
    ctx.beginPath();
    ctx.moveTo(24, 14);
    ctx.lineTo(52, 12);
    ctx.lineTo(44, 30);
    ctx.lineTo(22, 28);
    ctx.closePath();
    ctx.fill();
  });

  makeObstacleTex('tex_obs_crate', 66, 66, (ctx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.44)';
    ctx.fillRect(10, 12, 52, 50);
    ctx.fillStyle = '#3b4a36';
    ctx.fillRect(6, 14, 50, 44);
    ctx.fillStyle = '#4d5f46';
    ctx.fillRect(6, 6, 50, 26);
    ctx.strokeStyle = '#1f291c';
    ctx.lineWidth = 2;
    ctx.strokeRect(6, 6, 50, 52);
    ctx.strokeStyle = '#a3a3a3';
    ctx.beginPath();
    ctx.moveTo(10, 10);
    ctx.lineTo(52, 28);
    ctx.stroke();
  });

  // Ruin bunker entrance (locked & opened)
  makeObstacleTex('tex_ruin_locked', 96, 96, (ctx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.roundRect(10, 12, 80, 78, 10);
    ctx.fill();
    ctx.fillStyle = '#27272a';
    ctx.beginPath();
    ctx.roundRect(8, 8, 80, 78, 8);
    ctx.fill();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 3;
    ctx.strokeRect(14, 14, 68, 66);
    // Steel vault wheel
    ctx.strokeStyle = '#a1a1aa';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(48, 48, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(48, 48, 6, 0, Math.PI * 2);
    ctx.fill();
  });

  makeObstacleTex('tex_ruin_opened', 96, 96, (ctx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.roundRect(8, 8, 80, 78, 8);
    ctx.fill();
    ctx.fillStyle = '#111827';
    ctx.fillRect(20, 18, 56, 56);
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(14, 14, 68, 66);
  });

  // World event supply crate
  makeObstacleTex('tex_event_crate', 56, 56, (ctx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(10, 12, 40, 38);
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(8, 8, 40, 38);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(13, 13, 30, 28);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(24, 17, 8, 20);
    ctx.fillRect(18, 23, 20, 8);
  });

  // Enemy textures (slightly angled 2.5D top-down: offset shadow, visible stance, raised helmet)
  Object.values(ENEMIES_CATALOG).forEach((cfg) => {
    const size = cfg.isBoss ? 104 : 62;
    const half = size / 2;
    const c = scene.textures.createCanvas(`tex_enemy_${cfg.id}`, size, size)!;
    const ctx = c.getContext();

    // Angled overhead drop shadow (+4, +7)
    ctx.fillStyle = 'rgba(0,0,0,0.46)';
    ctx.beginPath();
    ctx.ellipse(half + 4, half + 7, cfg.radius * 0.96, cfg.radius * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();

    // Lower stance / boots peeking beneath rear torso
    ctx.fillStyle = '#18181b';
    ctx.fillRect(half - cfg.radius * 0.62, half - cfg.radius * 0.65 + 2, 7, 5);
    ctx.fillRect(half - cfg.radius * 0.62, half + cfg.radius * 0.42 + 2, 7, 5);

    // Shoulders / torso (vertical perspective compression ~0.88)
    ctx.fillStyle = hexToCss(cfg.colorHex);
    ctx.beginPath();
    ctx.ellipse(half - 2, half + 1, cfg.radius * 0.72, cfg.radius * 0.88, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Top shoulder bevel rim light for 2.5D depth
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(half - 2, half, cfg.radius * 0.66, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();

    // Weapon barrel facing right (+X)
    const barrelLen = cfg.isBoss ? 38 : cfg.attackRange > 100 ? 25 : 16;
    ctx.fillStyle = '#18181b';
    ctx.fillRect(half, half - 3, barrelLen, 6);
    ctx.fillStyle = hexToCss(cfg.accentHex);
    ctx.fillRect(half + barrelLen - 5, half - 2, 5, 4);

    // Raised Helmet / Head (-2px Y for angled overhead read)
    ctx.fillStyle = shadeHex(cfg.colorHex, 1.28);
    ctx.beginPath();
    ctx.arc(half, half - 2, cfg.radius * 0.56, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = hexToCss(cfg.accentHex);
    ctx.lineWidth = cfg.isBoss ? 3 : 2;
    ctx.stroke();

    // Specular crown highlight
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(half - 2, half - 4.5, cfg.radius * 0.22, 0, Math.PI * 2);
    ctx.fill();

    // Key Carrier golden pack
    if (cfg.category === 'key_carrier') {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(half - cfg.radius * 0.9, half - 7, 8, 15);
    }

    // Elite chevrons
    if (cfg.category === 'elite' || cfg.isBoss) {
      ctx.fillStyle = hexToCss(cfg.accentHex);
      ctx.beginPath();
      ctx.arc(half + 3, half - 2, cfg.isBoss ? 6 : 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    c.refresh();
  });
}

export function bakePlayerTexture(scene: Phaser.Scene, save: SaveData): string {
  const texKey = 'tex_player_dynamic';
  if (scene.textures.exists(texKey)) {
    scene.textures.remove(texKey);
  }

  const itemById = new Map(save.inventory.map((i) => [i.instanceId, i]));
  const helmet = save.equippedSlots.helmet ? itemById.get(save.equippedSlots.helmet) : undefined;
  const vest = save.equippedSlots.vest ? itemById.get(save.equippedSlots.vest) : undefined;
  const pants = save.equippedSlots.pants ? itemById.get(save.equippedSlots.pants) : undefined;
  const gloves = save.equippedSlots.gloves ? itemById.get(save.equippedSlots.gloves) : undefined;
  const boots = save.equippedSlots.boots ? itemById.get(save.equippedSlots.boots) : undefined;
  const weapon = WEAPONS_CATALOG[save.equippedWeaponId] ?? WEAPONS_CATALOG.m9_service;

  const helmetColor = helmet?.visualTint ?? 0x556b4d;
  const vestColor = vest?.visualTint ?? 0x3f4d3b;
  const pantsColor = pants?.visualTint ?? 0x2f362e;
  const gloveColor = gloves?.visualTint ?? 0x27272a;
  const bootColor = boots?.visualTint ?? 0x1c1917;

  const size = 80;
  const half = size / 2;
  const c = scene.textures.createCanvas(texKey, size, size)!;
  const ctx = c.getContext();

  // Ground shadow (angled top-down offset +4, +7)
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.beginPath();
  ctx.ellipse(half + 4, half + 7, 19, 14.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Boots peeking slightly below/behind torso (+2px Y)
  ctx.fillStyle = hexToCss(bootColor);
  ctx.fillRect(half - 12, half - 11, 8, 6);
  ctx.fillRect(half - 12, half + 8, 8, 6);

  // Pants / Legs (compressed Y for overhead angle)
  ctx.fillStyle = hexToCss(pantsColor);
  ctx.beginPath();
  ctx.ellipse(half - 4, half + 2, 12, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tactical Plate Carrier Vest / Shoulders (compressed Y + slight front-skirt shading)
  ctx.fillStyle = hexToCss(vestColor);
  ctx.beginPath();
  ctx.roundRect(half - 12, half - 15, 22, 30, 8);
  ctx.fill();
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Plate carrier straps + top highlight
  ctx.fillStyle = shadeHex(vestColor, 1.32);
  ctx.fillRect(half - 6, half - 12.5, 10, 25);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(half - 9, half - 14, 16, 3);

  // Gloved arms holding weapon
  ctx.fillStyle = hexToCss(gloveColor);
  ctx.beginPath();
  ctx.arc(half + 12, half + 5.5, 4.5, 0, Math.PI * 2);
  ctx.arc(half + 17, half - 2, 4, 0, Math.PI * 2);
  ctx.fill();

  // Equipped Weapon
  ctx.fillStyle = '#18181b';
  ctx.fillRect(half + 8, half - 2.5, weapon.barrelLength, 5);
  ctx.fillStyle = hexToCss(weapon.colorHex);
  ctx.fillRect(half + 10, half - 1.5, Math.max(8, weapon.barrelLength - 10), 3);

  // Raised Ballistic Helmet (-2px Y for angled overhead silhouette)
  ctx.fillStyle = hexToCss(helmetColor);
  ctx.beginPath();
  ctx.arc(half, half - 2, 11.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Crown rim light on helmet
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.beginPath();
  ctx.arc(half - 2.5, half - 5, 4.2, 0, Math.PI * 2);
  ctx.fill();

  // Helmet NVG / Visor highlight facing +X
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(half + 7, half - 6, 4, 8);

  c.refresh();
  return texKey;
}
