import Phaser from 'phaser';
import { ENEMIES_CATALOG } from '../../data/enemies';
import { WEAPON_LIST } from '../../data/weapons';
import { EquipmentSetId, SaveData } from '../../types/game';

interface HeroPalette {
  armorMain: string;
  armorDark: string;
  armorHighlight: string;
  trim: string;
  visor: string;
}

function getHeroPalette(save?: SaveData): HeroPalette {
  const counts: Record<EquipmentSetId, number> = { assault: 0, recon: 0, heavy: 0, freelance: 0 };
  if (save) {
    const byId = new Map(save.inventory.map((it) => [it.instanceId, it]));
    for (const instId of Object.values(save.equippedSlots)) {
      if (!instId) continue;
      const item = byId.get(instId);
      if (item) counts[item.setId] = (counts[item.setId] ?? 0) + 1;
    }
  }
  if (counts.assault >= 2) {
    return {
      armorMain: '#be123c',
      armorDark: '#4c0519',
      armorHighlight: '#fb7185',
      trim: '#fbbf24',
      visor: '#38bdf8',
    };
  }
  if (counts.recon >= 2) {
    return {
      armorMain: '#6d28d9',
      armorDark: '#2e1065',
      armorHighlight: '#a78bfa',
      trim: '#34d399',
      visor: '#67e8f9',
    };
  }
  if (counts.heavy >= 2) {
    return {
      armorMain: '#334155',
      armorDark: '#0f172a',
      armorHighlight: '#94a3b8',
      trim: '#f59e0b',
      visor: '#22d3ee',
    };
  }
  return {
    armorMain: '#1d4ed8',
    armorDark: '#0f172a',
    armorHighlight: '#60a5fa',
    trim: '#22d3ee',
    visor: '#67e8f9',
  };
}

function drawCapsule(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  width: number,
  fill: string,
  outline = '#07101f',
  outlineWidth = 2.6
) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = outline;
  ctx.lineWidth = width + outlineWidth * 2;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.strokeStyle = fill;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawHeroFrame(ctx: CanvasRenderingContext2D, frameIdx: number, pal: HeroPalette) {
  const col = frameIdx % 8;
  const row = Math.floor(frameIdx / 8);
  const cx = col * 128 + 64;
  const cy = row * 128 + 64;

  // Frame states mapped to PLAYER_ANIM_DEFS:
  // 0-1: idle, 2-5: idle_var, 6-9: walk, 10-13: run, 14-15: turn, 16-17: aim
  // 18-19: shoot, 20-22: continuous_fire, 23-26: reload, 27-28: hurt, 29-32: death
  // 33-35: interact, 36-38: collect_loot
  const isIdle = frameIdx <= 1;
  const isIdleVar = frameIdx >= 2 && frameIdx <= 5;
  const isWalk = frameIdx >= 6 && frameIdx <= 9;
  const isRun = frameIdx >= 10 && frameIdx <= 13;
  const isTurn = frameIdx === 14 || frameIdx === 15;
  const isAim = frameIdx === 16 || frameIdx === 17;
  const isShoot = frameIdx >= 18 && frameIdx <= 22;
  const isReload = frameIdx >= 23 && frameIdx <= 26;
  const isHurt = frameIdx === 27 || frameIdx === 28;
  const isDeath = frameIdx >= 29 && frameIdx <= 32;
  const isInteract = frameIdx >= 33 && frameIdx <= 35;
  const isLoot = frameIdx >= 36 && frameIdx <= 38;

  ctx.save();
  ctx.translate(cx, cy);

  if (isDeath) {
    const p = frameIdx - 29;
    ctx.globalAlpha = Math.max(0.28, 1 - p * 0.22);
    ctx.rotate((p + 1) * 0.34);
    ctx.scale(1 - p * 0.08, 1 - p * 0.06);
    // Fallen alien helmet & puddle
    ctx.fillStyle = 'rgba(16, 185, 129, 0.32)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 24 + p * 3, 17 + p * 2, 0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = pal.armorDark;
    ctx.strokeStyle = '#07101f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(-3, 0, 17, 14, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.arc(3, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#064e3b';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(4, -5);
    ctx.lineTo(8, -1);
    ctx.moveTo(8, -5);
    ctx.lineTo(4, -1);
    ctx.moveTo(4, 2);
    ctx.lineTo(8, 6);
    ctx.moveTo(8, 2);
    ctx.lineTo(4, 6);
    ctx.stroke();
    ctx.restore();
    return;
  }

  let bodyOffsetX = 0;
  let bodyTilt = 0;
  let stride = 0;
  let recoilOffset = 0;
  let antennaSway = 0;

  if (isIdle) {
    bodyOffsetX = frameIdx === 1 ? 1.2 : 0;
    antennaSway = frameIdx === 1 ? 1.8 : -1.2;
  } else if (isIdleVar) {
    const phase = frameIdx - 2;
    bodyTilt = phase === 1 ? -0.14 : phase === 2 ? 0.14 : 0;
    antennaSway = Math.sin(phase * 1.4) * 3.5;
  } else if (isWalk) {
    const phase = frameIdx - 6;
    stride = [6, 0, -6, 0][phase];
    bodyTilt = [0.05, 0, -0.05, 0][phase];
    antennaSway = stride * 0.4;
  } else if (isRun) {
    const phase = frameIdx - 10;
    stride = [10, 2, -10, -2][phase];
    bodyOffsetX = 2.5;
    bodyTilt = [0.09, 0.03, -0.09, -0.03][phase];
    antennaSway = -4 + Math.abs(stride) * 0.2;
  } else if (isTurn) {
    bodyTilt = frameIdx === 14 ? -0.24 : 0.24;
    antennaSway = frameIdx === 14 ? -4 : 4;
  } else if (isAim) {
    bodyOffsetX = 2;
    bodyTilt = frameIdx === 17 ? 0.02 : -0.02;
  } else if (isShoot) {
    const kickSeq = [-4.5, -2.0, -5.5, -2.5, -4.0];
    recoilOffset = kickSeq[frameIdx - 18] ?? -4;
    bodyOffsetX = recoilOffset * 0.45;
    antennaSway = -3.5;
  } else if (isReload) {
    const p = frameIdx - 23;
    bodyTilt = -0.12 + p * 0.06;
  } else if (isHurt) {
    bodyOffsetX = -4;
    bodyTilt = frameIdx === 27 ? -0.2 : 0.18;
  } else if (isInteract) {
    bodyOffsetX = 3;
  } else if (isLoot) {
    bodyOffsetX = 1.5;
  }

  ctx.rotate(bodyTilt);
  ctx.translate(bodyOffsetX, 0);

  // Subtle cartoon drop-glow
  ctx.fillStyle = isHurt ? 'rgba(244, 63, 94, 0.28)' : 'rgba(34, 211, 238, 0.16)';
  ctx.beginPath();
  ctx.arc(0, 0, 32, 0, Math.PI * 2);
  ctx.fill();

  // Thruster boots / stride legs
  const leftFootX = -4 + stride;
  const rightFootX = -4 - stride;
  drawCapsule(ctx, -4, -14, leftFootX + 5, -18, 9, pal.armorDark, '#07101f', 2.2);
  drawCapsule(ctx, -4, 14, rightFootX + 5, 18, 9, pal.armorDark, '#07101f', 2.2);

  // Jet flames during run/walk
  if (isRun || (isWalk && Math.abs(stride) > 2)) {
    const jetLen = isRun ? 15 + ((frameIdx % 2) * 5) : 8;
    const grad = ctx.createLinearGradient(-18, 0, -18 - jetLen, 0);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.35, pal.trim);
    grad.addColorStop(1, 'rgba(34,211,238,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-17, -10);
    ctx.lineTo(-17 - jetLen, -6);
    ctx.lineTo(-17, -2);
    ctx.moveTo(-17, 2);
    ctx.lineTo(-17 - jetLen, 6);
    ctx.lineTo(-17, 10);
    ctx.fill();
  }

  // Sleek Alien Jetpack / Reactor Backpack
  ctx.fillStyle = pal.armorDark;
  ctx.strokeStyle = '#07101f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-24, -17, 14, 34, 6);
  ctx.fill();
  ctx.stroke();

  // Backpack plasma vents
  ctx.fillStyle = pal.trim;
  ctx.beginPath();
  ctx.roundRect(-21, -12, 6, 8, 3);
  ctx.roundRect(-21, 4, 6, 8, 3);
  ctx.fill();

  // Armored Exo-Torso & Shoulder Pauldrons
  ctx.fillStyle = pal.armorMain;
  ctx.strokeStyle = '#07101f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(-2, 0, 20, 25, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Shoulder Pauldrons with specular rim highlight
  for (const side of [-1, 1]) {
    ctx.fillStyle = pal.armorMain;
    ctx.strokeStyle = '#07101f';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(-1, side * 20, 11, 8.5, side * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pauldron trim stripe & shine
    ctx.fillStyle = pal.armorHighlight;
    ctx.beginPath();
    ctx.ellipse(0, side * 20, 6, 3.5, side * 0.25, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = pal.trim;
    ctx.beginPath();
    ctx.arc(-2, side * 21, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Forward armored arms braced to hold weapon cleanly
  const armReachX = isInteract ? 28 : isLoot ? 24 : 21 + recoilOffset * 0.55;
  const armSpreadY = isReload ? 14 : isLoot ? 13 : 10.5;
  drawCapsule(ctx, 2, -16, armReachX, -armSpreadY, 7.5, pal.armorMain, '#07101f', 2.4);
  drawCapsule(ctx, 2, 16, armReachX, armSpreadY, 7.5, pal.armorMain, '#07101f', 2.4);

  // Gauntlet gloves
  ctx.fillStyle = pal.armorHighlight;
  ctx.strokeStyle = '#07101f';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(armReachX, -armSpreadY, 4.6, 0, Math.PI * 2);
  ctx.arc(armReachX, armSpreadY, 4.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Helmet Collar Ring
  ctx.fillStyle = pal.armorDark;
  ctx.strokeStyle = '#07101f';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(2, 0, 17.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = pal.trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(2, 0, 15.2, -Math.PI * 0.72, Math.PI * 0.72);
  ctx.stroke();

  // Sculpted Alien Head (vibrant emerald-mint cartoon skin with darker cel shadow & brow highlight)
  const headGrad = ctx.createRadialGradient(7, -4, 2, 2, 0, 15);
  headGrad.addColorStop(0, '#86efac');
  headGrad.addColorStop(0.55, '#34d399');
  headGrad.addColorStop(1, '#059669');
  ctx.fillStyle = isHurt ? '#fca5a5' : headGrad;
  ctx.strokeStyle = '#07101f';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.ellipse(3, 0, 14.5, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cute alien cranium speckles / ridge highlight
  ctx.fillStyle = isHurt ? '#fecaca' : '#bbf7d0';
  ctx.beginPath();
  ctx.ellipse(-2, -4, 4.2, 2.5, -0.3, 0, Math.PI * 2);
  ctx.fill();

  // Expressive large luminous alien eyes angled forward (+X)
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(10.5, side * 5.6);
    ctx.rotate(side * -0.25);
    ctx.fillStyle = '#042f2e';
    ctx.beginPath();
    ctx.ellipse(0, 0, 4.5, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isHurt ? '#f87171' : pal.visor;
    ctx.beginPath();
    ctx.ellipse(0.4, 0, 3.5, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crisp anime/cartoon white eye sparkle
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(1.5, -0.7, 1.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Dual Bioluminescent Alien Antennae with glowing orb tips
  for (const side of [-1, 1]) {
    const tipX = -7 + antennaSway * 0.45;
    const tipY = side * (16 + Math.abs(antennaSway) * 0.25);
    ctx.strokeStyle = '#07101f';
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, side * 8);
    ctx.quadraticCurveTo(-5, side * 14, tipX, tipY);
    ctx.stroke();

    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, side * 8);
    ctx.quadraticCurveTo(-5, side * 14, tipX, tipY);
    ctx.stroke();

    // Glowing antenna bulb
    ctx.fillStyle = 'rgba(34,211,238,0.4)';
    ctx.beginPath();
    ctx.arc(tipX, tipY, 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#67e8f9';
    ctx.strokeStyle = '#07101f';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(tipX, tipY, 3.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // State-specific visual cues
  if (isReload) {
    const phase = frameIdx - 23; // 0..3
    const arcRadius = 9 + Math.sin((phase / 3) * Math.PI) * 5;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(17, 2, arcRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // Energy cell moving out (frames 23-24) then seating back into receiver (frames 25-26)
    const magOffsetY = phase <= 1 ? 4 + phase * 6 : 10 - (phase - 1) * 5;
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#07101f';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(13, magOffsetY - 3, 9, 6, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#67e8f9';
    ctx.fillRect(15, magOffsetY - 1.5, 5, 3);
  } else if (isInteract) {
    const r = 7 + (frameIdx - 33) * 4;
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(27, 0, r, -0.9, 0.9);
    ctx.stroke();
  } else if (isLoot) {
    ctx.fillStyle = 'rgba(251, 191, 36, 0.35)';
    ctx.beginPath();
    ctx.arc(24, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#07101f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(24, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (isHurt) {
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 29, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

export function ensureUpgradedHeroSheet(scene: Phaser.Scene, save?: SaveData): string {
  const texManager = scene?.textures as (Phaser.Textures.TextureManager & { game?: unknown }) | undefined;
  if (!texManager || !texManager.game) return 'sheet_player';

  const key = 'sheet_player';
  const width = 1024;
  const height = 640;
  let canvasTex: Phaser.Textures.CanvasTexture | null = null;

  if (texManager.exists(key)) {
    const existing = texManager.get(key);
    if (existing instanceof Phaser.Textures.CanvasTexture) {
      canvasTex = existing;
    } else {
      texManager.remove(key);
    }
  }

  const pal = getHeroPalette(save);

  if (!canvasTex) {
    canvasTex = scene.textures.createCanvas(key, width, height);
    if (!canvasTex) return key;
    const ctx = canvasTex.getContext();
    ctx.clearRect(0, 0, width, height);
    for (let f = 0; f < 39; f++) {
      drawHeroFrame(ctx, f, pal);
    }
    canvasTex.refresh();
    scene.textures.addSpriteSheet('', canvasTex, { frameWidth: 128, frameHeight: 128 });
  } else {
    const ctx = canvasTex.getContext();
    ctx.clearRect(0, 0, width, height);
    for (let f = 0; f < 39; f++) {
      drawHeroFrame(ctx, f, pal);
    }
    canvasTex.refresh();
  }

  return key;
}

export function ensureHeldWeaponTextures(scene: Phaser.Scene) {
  const texManager = scene?.textures as (Phaser.Textures.TextureManager & { game?: unknown }) | undefined;
  if (!texManager || !texManager.game) return;

  for (const wep of WEAPON_LIST) {
    const key = `tex_held_weapon_${wep.id}`;
    if (texManager.exists(key)) continue;

    const c = scene.textures.createCanvas(key, 64, 24)!;
    const ctx = c.getContext();
    ctx.translate(16, 12);

    const outline = '#07101f';
    if (wep.id === 'm9_service') {
      // Z-9 Plasma Sidearm
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(0, -4, 20, 8, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(6, -1.8, 10, 3.6);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(2, -3, 6, 1.5);
    } else if (wep.id === 'vx9_vector') {
      // VX-9 Ion Pulse SMG
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-2, -5.5, 26, 11, 3.5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(8, -2.5, 13, 5);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(10, 4, 6, 4);
    } else if (wep.id === 'm870_breacher') {
      // M870 Scatter Blaster
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-4, -5.5, 32, 11, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(6, -3, 18, 2.4);
      ctx.fillRect(6, 0.6, 18, 2.4);
    } else if (wep.id === 'sr25_marksman' || wep.id === 'arc7_railcarbine') {
      // Long Rail Sniper / Omega Rail Carbine
      const glow = wep.id === 'arc7_railcarbine' ? '#22d3ee' : '#c084fc';
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-6, -5, 42, 10, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = glow;
      ctx.fillRect(6, -2.2, 28, 4.4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(14, -1, 18, 2);
    } else if (wep.id === 'm249_saw') {
      // Heavy Flux Repeater
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-5, -7, 36, 14, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(5, -4, 22, 3);
      ctx.fillRect(5, 1, 22, 3);
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(8, 0, 4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // MK-18 Star Plasma Rifle
      ctx.fillStyle = '#1e3a8a';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-4, -5, 33, 10, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#34d399';
      ctx.fillRect(7, -2.2, 18, 4.4);
      ctx.fillStyle = '#a7f3d0';
      ctx.fillRect(10, -1, 12, 2);
    }
    c.refresh();
  }
}

interface EnemyTheme {
  body: string;
  bodyHighlight: string;
  armor: string;
  accent: string;
  eyes: string;
  species: 'zombie' | 'alien' | 'boss_titan' | 'boss_phantom' | 'boss_mech';
}

function getEnemyTheme(id: string): EnemyTheme {
  switch (id) {
    case 'grunt':
      return { body: '#65a30d', bodyHighlight: '#bef264', armor: '#334155', accent: '#a3e635', eyes: '#fef08a', species: 'zombie' };
    case 'heavy_trooper':
      return { body: '#4d7c0f', bodyHighlight: '#a3e635', armor: '#27272a', accent: '#f59e0b', eyes: '#fde047', species: 'zombie' };
    case 'grenadier':
      return { body: '#15803d', bodyHighlight: '#86efac', armor: '#164e63', accent: '#22d3ee', eyes: '#a7f3d0', species: 'zombie' };
    case 'scout':
      return { body: '#312e81', bodyHighlight: '#6366f1', armor: '#0f172a', accent: '#f472b6', eyes: '#fde047', species: 'alien' };
    case 'sniper_trooper':
      return { body: '#6b21a8', bodyHighlight: '#c084fc', armor: '#1e1b4b', accent: '#a3e635', eyes: '#d9f99d', species: 'alien' };
    case 'elite_commander':
      return { body: '#7c2d12', bodyHighlight: '#fb923c', armor: '#1e1b4b', accent: '#38bdf8', eyes: '#67e8f9', species: 'alien' };
    case 'key_carrier':
      return { body: '#b45309', bodyHighlight: '#fcd34d', armor: '#1e293b', accent: '#fde047', eyes: '#ffffff', species: 'alien' };
    case 'boss_juggernaut':
      return { body: '#991b1b', bodyHighlight: '#f87171', armor: '#18181b', accent: '#fb923c', eyes: '#fef08a', species: 'boss_titan' };
    case 'boss_phantom':
      return { body: '#4c1d95', bodyHighlight: '#a78bfa', armor: '#0f172a', accent: '#22d3ee', eyes: '#67e8f9', species: 'boss_phantom' };
    default:
      return { body: '#3f3f46', bodyHighlight: '#71717a', armor: '#09090b', accent: '#ef4444', eyes: '#fca5a5', species: 'boss_mech' };
  }
}

function drawEnemyFrame(
  ctx: CanvasRenderingContext2D,
  frameIdx: number,
  fSize: number,
  id: string,
  theme: EnemyTheme
) {
  const col = frameIdx % 6;
  const row = Math.floor(frameIdx / 6);
  const cx = col * fSize + fSize / 2;
  const cy = row * fSize + fSize / 2;
  const sc = fSize / 128;

  // ENEMY_ANIM_SPECS:
  // 0-1: idle, 2-5: walk, 6-9: run, 10-11: turn
  // 12-13: prepare_attack, 14-16: attack, 17-18: ranged_attack, 19-20: hurt, 21-23: death
  const isWalk = frameIdx >= 2 && frameIdx <= 5;
  const isRun = frameIdx >= 6 && frameIdx <= 9;
  const isTurn = frameIdx === 10 || frameIdx === 11;
  const isPrepare = frameIdx === 12 || frameIdx === 13;
  const isAttack = frameIdx >= 14 && frameIdx <= 16;
  const isRanged = frameIdx === 17 || frameIdx === 18;
  const isHurt = frameIdx === 19 || frameIdx === 20;
  const isDeath = frameIdx >= 21 && frameIdx <= 23;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(sc, sc);

  if (isDeath) {
    const p = frameIdx - 21;
    ctx.globalAlpha = Math.max(0.24, 1 - p * 0.28);
    ctx.rotate((p + 1) * 0.4);
    ctx.fillStyle = theme.accent;
    ctx.globalAlpha *= 0.45;
    ctx.beginPath();
    ctx.ellipse(0, 0, 26 + p * 6, 18 + p * 4, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = Math.max(0.28, 0.9 - p * 0.25);
    ctx.fillStyle = theme.armor;
    ctx.strokeStyle = '#07101f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 18 - p * 2, 14 - p * 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  let stride = 0;
  let lungeX = 0;
  let tilt = 0;
  if (frameIdx === 1) lungeX = 1.2;
  if (isWalk) {
    const p = frameIdx - 2;
    stride = [5, 0, -5, 0][p];
    tilt = [0.06, 0, -0.06, 0][p];
  } else if (isRun) {
    const p = frameIdx - 6;
    stride = [9, 2, -9, -2][p];
    lungeX = 3;
    tilt = [0.1, 0.03, -0.1, -0.03][p];
  } else if (isTurn) {
    tilt = frameIdx === 10 ? -0.26 : 0.26;
  } else if (isPrepare) {
    lungeX = -4;
  } else if (isAttack) {
    lungeX = frameIdx === 15 ? 11 : 6;
  } else if (isRanged) {
    lungeX = frameIdx === 17 ? -2 : 4;
  } else if (isHurt) {
    lungeX = -5;
    tilt = frameIdx === 19 ? -0.2 : 0.18;
  }

  ctx.rotate(tilt);
  ctx.translate(lungeX, 0);

  if (isPrepare) {
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 2.6;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, 35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (isHurt) {
    ctx.fillStyle = 'rgba(248, 113, 113, 0.34)';
    ctx.beginPath();
    ctx.arc(0, 0, 36, 0, Math.PI * 2);
    ctx.fill();
  }

  const outline = '#07101f';
  const fillBody = isHurt ? '#fca5a5' : theme.body;

  if (theme.species === 'zombie') {
    const bulk = id === 'heavy_trooper' ? 1.24 : id === 'grenadier' ? 1.08 : 1.0;
    ctx.scale(bulk, bulk);

    // Legs / shuffling boots
    drawCapsule(ctx, -4, -12, -2 + stride, -17, 8, theme.armor, outline, 2.2);
    drawCapsule(ctx, -4, 12, -2 - stride, 17, 8, theme.armor, outline, 2.2);

    // Reaching clawed zombie arms
    const reach = isAttack ? 28 : 22;
    drawCapsule(ctx, 2, -16, reach, -12 - (isAttack ? 4 : 0), 7.5, fillBody, outline, 2.4);
    drawCapsule(ctx, 2, 16, reach, 12 + (isAttack ? 4 : 0), 7.5, fillBody, outline, 2.4);
    // Claws
    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.arc(reach + 2, -12, 3.2, 0, Math.PI * 2);
    ctx.arc(reach + 2, 12, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Armored tattered torso
    ctx.fillStyle = theme.armor;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(-2, 0, 18, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing back tanks / toxic spores
    ctx.fillStyle = theme.accent;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-13, -8, id === 'grenadier' ? 6 : 4.2, 0, Math.PI * 2);
    ctx.arc(-13, 8, id === 'grenadier' ? 6 : 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hunched zombie skull/head
    ctx.fillStyle = fillBody;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(6, 0, 14, 12.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = theme.bodyHighlight;
    ctx.beginPath();
    ctx.ellipse(2, -4, 4.5, 2.5, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Glowing mutant eyes
    ctx.fillStyle = theme.eyes;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(12, -5, 3, 0, Math.PI * 2);
    ctx.arc(12, 5, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (theme.species === 'alien') {
    const bulk = id === 'elite_commander' ? 1.18 : id === 'scout' ? 0.92 : 1.05;
    ctx.scale(bulk, bulk);

    // Chitin claws / scythe arms
    const reach = isAttack ? 30 : 23;
    drawCapsule(ctx, 2, -16, reach, -10, 6.8, fillBody, outline, 2.3);
    drawCapsule(ctx, 2, 16, reach, 10, 6.8, fillBody, outline, 2.3);
    // Glowing wrist blades / pincers
    ctx.fillStyle = theme.accent;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(reach - 2, s * 10);
      ctx.lineTo(reach + 10, s * 5);
      ctx.lineTo(reach + 2, s * 13);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Sleek segmented carapace
    ctx.fillStyle = theme.armor;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(-3, 0, 20, 21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Swept dorsal crest / wings
    ctx.fillStyle = fillBody;
    ctx.beginPath();
    ctx.moveTo(-18, -16);
    ctx.lineTo(-4, -22);
    ctx.lineTo(-10, -8);
    ctx.closePath();
    ctx.moveTo(-18, 16);
    ctx.lineTo(-4, 22);
    ctx.lineTo(-10, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Head dome
    ctx.fillStyle = fillBody;
    ctx.beginPath();
    ctx.ellipse(5, 0, 14.5, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Key Carrier floating golden relic orb
    if (id === 'key_carrier') {
      ctx.fillStyle = 'rgba(253, 224, 71, 0.35)';
      ctx.beginPath();
      ctx.arc(-8, 0, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-8, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Sniper proboscis barrel
    if (id === 'sniper_trooper') {
      drawCapsule(ctx, 14, 0, 28, 0, 4.5, theme.accent, outline, 1.8);
    }

    // Multiple glowing alien eyes
    ctx.fillStyle = theme.eyes;
    ctx.beginPath();
    ctx.arc(13, -4.5, 2.7, 0, Math.PI * 2);
    ctx.arc(13, 4.5, 2.7, 0, Math.PI * 2);
    ctx.arc(9.5, -7.5, 1.6, 0, Math.PI * 2);
    ctx.arc(9.5, 7.5, 1.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (theme.species === 'boss_titan') {
    ctx.scale(1.22, 1.22);
    // Crushing titan gauntlets
    const punch = isAttack ? 34 : 25;
    drawCapsule(ctx, 2, -21, punch, -16, 11, fillBody, outline, 2.8);
    drawCapsule(ctx, 2, 21, punch, 16, 11, fillBody, outline, 2.8);

    // Armored obsidian shell
    ctx.fillStyle = theme.armor;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(-2, 0, 24, 27, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Twin spiked shoulder horns
    ctx.fillStyle = theme.accent;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(-8, s * 22);
      ctx.lineTo(-22, s * 31);
      ctx.lineTo(2, s * 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Molten chest core + horned head
    ctx.fillStyle = fillBody;
    ctx.beginPath();
    ctx.ellipse(6, 0, 17, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.arc(-4, 0, 6.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = theme.eyes;
    ctx.beginPath();
    ctx.arc(15, -5.5, 3.4, 0, Math.PI * 2);
    ctx.arc(15, 5.5, 3.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (theme.species === 'boss_phantom') {
    ctx.scale(1.18, 1.18);
    // Orbiting void energy orbs
    for (const s of [-1, 1]) {
      ctx.fillStyle = 'rgba(34,211,238,0.28)';
      ctx.beginPath();
      ctx.arc(14, s * 26, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = theme.accent;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(14, s * 26, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Spectral astral cloak tendrils
    ctx.fillStyle = theme.armor;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-26, -16);
    ctx.quadraticCurveTo(-8, -28, 14, -18);
    ctx.lineTo(20, 0);
    ctx.lineTo(14, 18);
    ctx.quadraticCurveTo(-8, 28, -26, 16);
    ctx.lineTo(-18, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crowned psychic alien head
    ctx.fillStyle = fillBody;
    ctx.beginPath();
    ctx.ellipse(4, 0, 16, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Triple cyan psychic eyes
    ctx.fillStyle = theme.eyes;
    ctx.beginPath();
    ctx.arc(13, -5.5, 2.8, 0, Math.PI * 2);
    ctx.arc(13, 5.5, 2.8, 0, Math.PI * 2);
    ctx.arc(15, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // boss_dreadnought: Quad mech-spider cyber overmind
    ctx.scale(1.22, 1.22);
    // 4 articulated mechanical legs
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        const jx = sx * 16;
        const jy = sy * 24 + (sx * sy * stride * 0.45);
        drawCapsule(ctx, sx * 8, sy * 14, jx, jy, 6.5, '#52525b', outline, 2.2);
        ctx.fillStyle = theme.accent;
        ctx.beginPath();
        ctx.arc(jx, jy, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Twin forward rotary plasma cannons
    const barrelKick = isRanged || isAttack ? -4 : 0;
    drawCapsule(ctx, 4, -15, 30 + barrelKick, -15, 8.5, '#27272a', outline, 2.4);
    drawCapsule(ctx, 4, 15, 30 + barrelKick, 15, 8.5, '#27272a', outline, 2.4);
    ctx.fillStyle = theme.accent;
    ctx.fillRect(24 + barrelKick, -17, 6, 4);
    ctx.fillRect(24 + barrelKick, 13, 6, 4);

    // Armored hexagonal dreadnought hull
    ctx.fillStyle = theme.armor;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.roundRect(-22, -20, 40, 40, 12);
    ctx.fill();
    ctx.stroke();

    // Central glowing cyborg optic turret
    ctx.fillStyle = fillBody;
    ctx.beginPath();
    ctx.arc(2, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.arc(7, 0, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(9, -1.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ranged acid/plasma orb mouth glow on ranged attack
  if (isRanged) {
    ctx.fillStyle = 'rgba(163, 230, 53, 0.45)';
    ctx.beginPath();
    ctx.arc(24, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.arc(24, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function ensureUpgradedEnemySheets(scene: Phaser.Scene) {
  const texManager = scene?.textures as (Phaser.Textures.TextureManager & { game?: unknown }) | undefined;
  if (!texManager || !texManager.game) return;

  for (const cfg of Object.values(ENEMIES_CATALOG)) {
    const key = `sheet_enemy_${cfg.id}`;
    const fSize = cfg.isBoss ? 192 : 128;
    const width = fSize * 6;
    const height = fSize * 4;
    const theme = getEnemyTheme(cfg.id);

    if (texManager.exists(key)) {
      const existing = texManager.get(key);
      if (existing instanceof Phaser.Textures.CanvasTexture) {
        continue; // Already baked
      }
      texManager.remove(key);
    }

    const canvasTex = scene.textures.createCanvas(key, width, height);
    if (!canvasTex) continue;
    const ctx = canvasTex.getContext();
    ctx.clearRect(0, 0, width, height);
    for (let f = 0; f < 24; f++) {
      drawEnemyFrame(ctx, f, fSize, cfg.id, theme);
    }
    canvasTex.refresh();
    scene.textures.addSpriteSheet('', canvasTex, { frameWidth: fSize, frameHeight: fSize });
  }
}
