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
  cloak: string;
  skinMain: string;
  skinLight: string;
  skinDark: string;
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
      armorDark: '#3b071e',
      armorHighlight: '#fb7185',
      trim: '#fbbf24',
      visor: '#38bdf8',
      cloak: '#881337',
      skinMain: '#2dd4bf',
      skinLight: '#99f6e4',
      skinDark: '#0f766e',
    };
  }
  if (counts.recon >= 2) {
    return {
      armorMain: '#6d28d9',
      armorDark: '#230b4f',
      armorHighlight: '#c4b5fd',
      trim: '#34d399',
      visor: '#67e8f9',
      cloak: '#4c1d95',
      skinMain: '#34d399',
      skinLight: '#bbf7d0',
      skinDark: '#047857',
    };
  }
  if (counts.heavy >= 2) {
    return {
      armorMain: '#334155',
      armorDark: '#0b1120',
      armorHighlight: '#cbd5e1',
      trim: '#f59e0b',
      visor: '#22d3ee',
      cloak: '#1e293b',
      skinMain: '#34d399',
      skinLight: '#a7f3d0',
      skinDark: '#047857',
    };
  }
  return {
    armorMain: '#1d4ed8',
    armorDark: '#0b1530',
    armorHighlight: '#60a5fa',
    trim: '#22d3ee',
    visor: '#67e8f9',
    cloak: '#1e1b4b',
    skinMain: '#34d399',
    skinLight: '#bbf7d0',
    skinDark: '#059669',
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

const HERO_FRAME_SIZE = 160;

function drawHeroFrame(ctx: CanvasRenderingContext2D, frameIdx: number, pal: HeroPalette) {
  const col = frameIdx % 8;
  const row = Math.floor(frameIdx / 8);
  const cx = col * HERO_FRAME_SIZE + HERO_FRAME_SIZE / 2;
  const cy = row * HERO_FRAME_SIZE + HERO_FRAME_SIZE / 2;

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
  ctx.scale(HERO_FRAME_SIZE / 128, HERO_FRAME_SIZE / 128);

  if (isDeath) {
    const p = frameIdx - 29;
    ctx.globalAlpha = Math.max(0.28, 1 - p * 0.2);
    ctx.rotate((p + 1) * 0.34);
    ctx.scale(1 - p * 0.08, 1 - p * 0.06);

    ctx.fillStyle = 'rgba(34, 211, 238, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 28 + p * 3, 20 + p * 2, 0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = pal.armorDark;
    ctx.strokeStyle = '#07101f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(-4, 0, 21, 16, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.skinMain;
    ctx.beginPath();
    ctx.arc(5, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#064e3b';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(5, -5);
    ctx.lineTo(10, -1);
    ctx.moveTo(10, -5);
    ctx.lineTo(5, -1);
    ctx.moveTo(5, 2);
    ctx.lineTo(10, 6);
    ctx.moveTo(10, 2);
    ctx.lineTo(5, 6);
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
    bodyOffsetX = frameIdx === 1 ? 1.4 : 0;
    antennaSway = frameIdx === 1 ? 2.4 : -1.2;
  } else if (isIdleVar) {
    const phase = frameIdx - 2;
    bodyTilt = phase === 1 ? -0.14 : phase === 2 ? 0.14 : 0;
    antennaSway = Math.sin(phase * 1.4) * 3.8;
  } else if (isWalk) {
    const phase = frameIdx - 6;
    stride = [7, 0, -7, 0][phase];
    bodyTilt = [0.05, 0, -0.05, 0][phase];
    antennaSway = stride * 0.45;
  } else if (isRun) {
    const phase = frameIdx - 10;
    stride = [11.5, 2.5, -11.5, -2.5][phase];
    bodyOffsetX = 3.2;
    bodyTilt = [0.09, 0.03, -0.09, -0.03][phase];
    antennaSway = -4.5 + Math.abs(stride) * 0.25;
  } else if (isTurn) {
    bodyTilt = frameIdx === 14 ? -0.25 : 0.25;
    antennaSway = frameIdx === 14 ? -4.5 : 4.5;
  } else if (isAim) {
    bodyOffsetX = 2.4;
    bodyTilt = frameIdx === 17 ? 0.02 : -0.02;
  } else if (isShoot) {
    const kickSeq = [-5.4, -2.2, -6.2, -2.8, -4.6];
    recoilOffset = kickSeq[frameIdx - 18] ?? -4.5;
    bodyOffsetX = recoilOffset * 0.45;
    antennaSway = -4.0;
  } else if (isReload) {
    const p = frameIdx - 23;
    bodyTilt = -0.14 + p * 0.07;
  } else if (isHurt) {
    bodyOffsetX = -4.5;
    bodyTilt = frameIdx === 27 ? -0.2 : 0.18;
  } else if (isInteract) {
    bodyOffsetX = 3.5;
  } else if (isLoot) {
    bodyOffsetX = 1.8;
  }

  ctx.rotate(bodyTilt);
  ctx.translate(bodyOffsetX, 0);

  // Subtle holographic ranger aura
  ctx.fillStyle = isHurt ? 'rgba(244, 63, 94, 0.34)' : 'rgba(34, 211, 238, 0.16)';
  ctx.beginPath();
  ctx.arc(0, 0, 38, 0, Math.PI * 2);
  ctx.fill();

  // Flowing split tactical ranger mantle with energy piping
  const capeShift = isRun ? -7.5 : Math.sin(frameIdx * 0.9) * 2.5;
  ctx.fillStyle = pal.cloak;
  ctx.strokeStyle = '#07101f';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-10, -18);
  ctx.quadraticCurveTo(-29 + capeShift, -15, -35 + capeShift, -4);
  ctx.lineTo(-27 + capeShift, 0);
  ctx.lineTo(-35 + capeShift, 4);
  ctx.quadraticCurveTo(-29 + capeShift, 15, -10, 18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = pal.trim;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-15, -12);
  ctx.lineTo(-29 + capeShift, -5);
  ctx.moveTo(-15, 12);
  ctx.lineTo(-29 + capeShift, 5);
  ctx.stroke();

  // Articulated armored thruster boots
  const leftFootX = -4 + stride;
  const rightFootX = -4 - stride;
  drawCapsule(ctx, -4, -14, leftFootX + 7, -19, 9.5, pal.armorDark, '#07101f', 2.2);
  drawCapsule(ctx, -4, 14, rightFootX + 7, 19, 9.5, pal.armorDark, '#07101f', 2.2);
  ctx.fillStyle = pal.trim;
  ctx.beginPath();
  ctx.arc(leftFootX + 6, -19, 2.5, 0, Math.PI * 2);
  ctx.arc(rightFootX + 6, 19, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Thruster flames when sprinting or striding
  if (isRun || (isWalk && Math.abs(stride) > 2)) {
    const jetLen = isRun ? 20 + (frameIdx % 2) * 5 : 10;
    const grad = ctx.createLinearGradient(-21, 0, -21 - jetLen, 0);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.38, pal.trim);
    grad.addColorStop(1, 'rgba(34,211,238,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-21, -12);
    ctx.lineTo(-21 - jetLen, -6.5);
    ctx.lineTo(-21, -2);
    ctx.moveTo(-21, 2);
    ctx.lineTo(-21 - jetLen, 6.5);
    ctx.lineTo(-21, 12);
    ctx.fill();
  }

  // Twin-wing Exo-Jetpack & Plasma Reactor Module
  ctx.fillStyle = pal.armorDark;
  ctx.strokeStyle = '#07101f';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.roundRect(-28, -19, 17, 38, 6);
  ctx.fill();
  ctx.stroke();

  // Swept backpack stabilizer fins
  for (const s of [-1, 1]) {
    ctx.fillStyle = pal.armorMain;
    ctx.beginPath();
    ctx.moveTo(-19, s * 17);
    ctx.lineTo(-28, s * 25);
    ctx.lineTo(-14, s * 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.fillStyle = pal.trim;
  ctx.beginPath();
  ctx.roundRect(-25, -13, 6.5, 9, 3);
  ctx.roundRect(-25, 4, 6.5, 9, 3);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-23.5, -11, 2.5, 5);
  ctx.fillRect(-23.5, 6, 2.5, 5);

  // Sculpted Exo-Suit Chest & Shoulder Harness
  const torsoGrad = ctx.createLinearGradient(-16, -25, 16, 25);
  torsoGrad.addColorStop(0, pal.armorHighlight);
  torsoGrad.addColorStop(0.45, pal.armorMain);
  torsoGrad.addColorStop(1, pal.armorDark);
  ctx.fillStyle = isHurt ? '#ef4444' : torsoGrad;
  ctx.strokeStyle = '#07101f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(-1, 0, 21, 27, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Dorsal spine armor + glowing reactor strip
  ctx.fillStyle = pal.armorDark;
  ctx.strokeStyle = '#07101f';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(-15, -10, 12, 20, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = pal.trim;
  ctx.beginPath();
  ctx.arc(-9, -4, 2.4, 0, Math.PI * 2);
  ctx.arc(-9, 4, 2.4, 0, Math.PI * 2);
  ctx.fill();

  // Multi-layered Beveled Shoulder Pauldrons with chevron vents
  for (const side of [-1, 1]) {
    ctx.fillStyle = pal.armorMain;
    ctx.strokeStyle = '#07101f';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, side * 22.5, 13.5, 9.5, side * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.armorHighlight;
    ctx.beginPath();
    ctx.ellipse(2, side * 22, 8, 4.5, side * 0.28, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = pal.trim;
    ctx.beginPath();
    ctx.roundRect(-6, side * 22.5 - 2, 7.5, 4, 1.5);
    ctx.fill();
  }

  // Articulated Forearms & Reinforced Cyber Gauntlets
  const armReachX = isInteract ? 29 : isLoot ? 26 : 23 + recoilOffset * 0.55;
  const armSpreadY = isReload ? 15 : isLoot ? 13.5 : 11;
  drawCapsule(ctx, 2, -17, armReachX, -armSpreadY, 8.2, pal.armorMain, '#07101f', 2.4);
  drawCapsule(ctx, 2, 17, armReachX, armSpreadY, 8.2, pal.armorMain, '#07101f', 2.4);

  for (const sy of [-1, 1]) {
    ctx.fillStyle = pal.armorDark;
    ctx.strokeStyle = '#07101f';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(armReachX - 3, sy * armSpreadY, 5.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.skinMain;
    ctx.beginPath();
    ctx.arc(armReachX + 2, sy * armSpreadY, 4.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Tactical Exo-Collar & Dual Ear-Comms
  ctx.fillStyle = pal.armorDark;
  ctx.strokeStyle = '#07101f';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(2.5, 0, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = pal.trim;
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.arc(2.5, 0, 16.5, -Math.PI * 0.72, Math.PI * 0.72);
  ctx.stroke();

  for (const side of [-1, 1]) {
    ctx.fillStyle = pal.armorHighlight;
    ctx.strokeStyle = '#07101f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-4, side * 14.5 - 3, 9.5, 6, 2.5);
    ctx.fill();
    ctx.stroke();
  }

  // Sculpted Alien Commander Head & Tactical Visor Brow
  const headGrad = ctx.createRadialGradient(8, -4, 2, 3, 0, 16.5);
  headGrad.addColorStop(0, pal.skinLight);
  headGrad.addColorStop(0.5, pal.skinMain);
  headGrad.addColorStop(1, pal.skinDark);
  ctx.fillStyle = isHurt ? '#fca5a5' : headGrad;
  ctx.strokeStyle = '#07101f';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.ellipse(3.5, 0, 15.5, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Sleek armored forehead crest plate + glowing core jewel
  ctx.fillStyle = pal.armorDark;
  ctx.strokeStyle = '#07101f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-4, -9);
  ctx.lineTo(10, -4);
  ctx.lineTo(10, 4);
  ctx.lineTo(-4, 9);
  ctx.quadraticCurveTo(1, 0, -4, -9);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = pal.trim;
  ctx.beginPath();
  ctx.ellipse(5, 0, 3.2, 1.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Luminous Visor / Expressive Commander Eyes
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(11.6, side * 5.6);
    ctx.rotate(side * -0.26);

    ctx.fillStyle = '#022c22';
    ctx.beginPath();
    ctx.ellipse(0, 0, 5.2, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isHurt ? '#f87171' : pal.visor;
    ctx.beginPath();
    ctx.ellipse(0.4, 0, 4.1, 2.7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(1.8, -0.8, 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Twin Articulated Bioluminescent Antennae
  for (const side of [-1, 1]) {
    const tipX = -9 + antennaSway * 0.45;
    const tipY = side * (18.5 + Math.abs(antennaSway) * 0.25);
    ctx.strokeStyle = '#07101f';
    ctx.lineWidth = 4.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-1, side * 8.5);
    ctx.quadraticCurveTo(-6, side * 15.5, tipX, tipY);
    ctx.stroke();

    ctx.strokeStyle = pal.skinMain;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-1, side * 8.5);
    ctx.quadraticCurveTo(-6, side * 15.5, tipX, tipY);
    ctx.stroke();

    ctx.fillStyle = 'rgba(34,211,238,0.45)';
    ctx.beginPath();
    ctx.arc(tipX, tipY, 6.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = pal.visor;
    ctx.strokeStyle = '#07101f';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(tipX, tipY, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // State overlays
  if (isReload) {
    const phase = frameIdx - 23;
    const arcRadius = 9.5 + Math.sin((phase / 3) * Math.PI) * 5;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(17, 2, arcRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (isInteract) {
    const r = 7 + (frameIdx - 33) * 4;
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(28, 0, r, -0.9, 0.9);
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
    ctx.arc(0, 0, 33, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

export function ensureUpgradedHeroSheet(scene: Phaser.Scene, save?: SaveData): string {
  const texManager = scene?.textures as (Phaser.Textures.TextureManager & { game?: unknown }) | undefined;
  if (!texManager || !texManager.game) return 'sheet_player';

  const key = 'sheet_player';
  const width = HERO_FRAME_SIZE * 8;
  const height = HERO_FRAME_SIZE * 5;
  let canvasTex: Phaser.Textures.CanvasTexture | null = null;

  if (texManager.exists(key)) {
    const existing = texManager.get(key);
    if (existing instanceof Phaser.Textures.CanvasTexture && existing.getSourceImage().width === width) {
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
    scene.textures.addSpriteSheet('', canvasTex, { frameWidth: HERO_FRAME_SIZE, frameHeight: HERO_FRAME_SIZE });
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
    if (texManager.exists(key)) {
      texManager.remove(key);
    }

    const c = scene.textures.createCanvas(key, 80, 30)!;
    const ctx = c.getContext();
    ctx.translate(18, 15);

    const outline = '#07101f';
    if (wep.id === 'm9_service') {
      // Z-9 Star Sidearm with plasma chamber & underbarrel sight
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(0, -5, 25, 10, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(18, -3.5, 9, 7);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(5, -2, 14, 4);
      ctx.fillStyle = '#ecfeff';
      ctx.fillRect(9, -1, 8, 1.8);
    } else if (wep.id === 'vx9_vector') {
      // VX-9 Ion Pulse SMG with side mag, compensator & stabilizer shroud
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-2, -6, 32, 12, 3.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(7, -2.5, 17, 5);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(12, -1, 10, 2);
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.6;
      ctx.fillRect(11, 5, 7, 5.5);
      ctx.strokeRect(11, 5, 7, 5.5);
    } else if (wep.id === 'm870_breacher') {
      // M870 Thermal Breacher with twin heavy plasma barrels
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-4, -7, 38, 14, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f97316';
      ctx.fillRect(6, -4.2, 24, 3.2);
      ctx.fillRect(6, 1, 24, 3.2);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(16, -3.2, 10, 1.4);
      ctx.fillRect(16, 1.8, 10, 1.4);
    } else if (wep.id === 'sr25_marksman' || wep.id === 'arc7_railcarbine') {
      // Twin-coil Magnetic Rail Rifle
      const glow = wep.id === 'arc7_railcarbine' ? '#22d3ee' : '#c084fc';
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-6, -6, 48, 12, 3.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#334155';
      ctx.fillRect(8, -8, 12, 3.5);
      ctx.fillStyle = glow;
      ctx.fillRect(6, -2.5, 36, 5);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(15, -1, 24, 2);
    } else if (wep.id === 'm249_saw') {
      // Heavy Flux Repeater with dual cooling fins & drum core
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-6, -8, 42, 16, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(6, -5, 28, 3.2);
      ctx.fillRect(6, 1.8, 28, 3.2);
      ctx.fillStyle = '#f97316';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(8, 0, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // MK-18 Star Plasma Carbine
      ctx.fillStyle = '#1e3a8a';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-4, -6, 38, 12, 3.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#34d399';
      ctx.fillRect(7, -2.6, 23, 5.2);
      ctx.fillStyle = '#d1fae5';
      ctx.fillRect(12, -1, 15, 2);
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
}

function getEnemyTheme(id: string): EnemyTheme {
  switch (id) {
    case 'grunt':
      return { body: '#65a30d', bodyHighlight: '#bef264', armor: '#334155', accent: '#a3e635', eyes: '#fef08a' };
    case 'heavy_trooper':
      return { body: '#475569', bodyHighlight: '#94a3b8', armor: '#1e293b', accent: '#f59e0b', eyes: '#fde047' };
    case 'grenadier':
      return { body: '#15803d', bodyHighlight: '#86efac', armor: '#164e63', accent: '#22d3ee', eyes: '#ecfeff' };
    case 'scout':
      return { body: '#312e81', bodyHighlight: '#818cf8', armor: '#0f172a', accent: '#f472b6', eyes: '#fde047' };
    case 'sniper_trooper':
      return { body: '#6b21a8', bodyHighlight: '#d8b4fe', armor: '#1e1b4b', accent: '#a3e635', eyes: '#ecfccb' };
    case 'elite_commander':
      return { body: '#9a3412', bodyHighlight: '#fdba74', armor: '#1e1b4b', accent: '#38bdf8', eyes: '#a5f3fc' };
    case 'key_carrier':
      return { body: '#b45309', bodyHighlight: '#fde68a', armor: '#0f172a', accent: '#fbbf24', eyes: '#ffffff' };
    case 'boss_juggernaut':
      return { body: '#991b1b', bodyHighlight: '#f87171', armor: '#18181b', accent: '#fb923c', eyes: '#fef08a' };
    case 'boss_phantom':
      return { body: '#4c1d95', bodyHighlight: '#c4b5fd', armor: '#090d1e', accent: '#22d3ee', eyes: '#a5f3fc' };
    default:
      return { body: '#3f3f46', bodyHighlight: '#a1a1aa', armor: '#09090b', accent: '#ef4444', eyes: '#fecdd3' };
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
    ctx.rotate((p + 1) * 0.42);
    ctx.fillStyle = theme.accent;
    ctx.globalAlpha *= 0.48;
    ctx.beginPath();
    ctx.ellipse(0, 0, 28 + p * 6, 20 + p * 4, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = Math.max(0.28, 0.9 - p * 0.25);
    ctx.fillStyle = theme.armor;
    ctx.strokeStyle = '#07101f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 19 - p * 2, 15 - p * 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  let stride = 0;
  let lungeX = 0;
  let tilt = 0;
  if (frameIdx === 1) lungeX = 1.4;
  if (isWalk) {
    const p = frameIdx - 2;
    stride = [6, 0, -6, 0][p];
    tilt = [0.06, 0, -0.06, 0][p];
  } else if (isRun) {
    const p = frameIdx - 6;
    stride = [10, 2, -10, -2][p];
    lungeX = 3;
    tilt = [0.1, 0.03, -0.1, -0.03][p];
  } else if (isTurn) {
    tilt = frameIdx === 10 ? -0.26 : 0.26;
  } else if (isPrepare) {
    lungeX = -4.5;
  } else if (isAttack) {
    lungeX = frameIdx === 15 ? 12 : 6;
  } else if (isRanged) {
    lungeX = frameIdx === 17 ? -2 : 4.5;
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
    ctx.arc(0, 0, 38, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (isHurt) {
    ctx.fillStyle = 'rgba(248, 113, 113, 0.34)';
    ctx.beginPath();
    ctx.arc(0, 0, 38, 0, Math.PI * 2);
    ctx.fill();
  }

  const outline = '#07101f';
  const fillBody = isHurt ? '#fca5a5' : theme.body;

  if (id === 'grunt') {
    // Spore Stalker Mutant: asymmetric spore cluster on left shoulder, ragged cryo-harness, clawed arms
    drawCapsule(ctx, -4, -12, -2 + stride, -17, 7.8, theme.armor, outline, 2.2);
    drawCapsule(ctx, -4, 12, -2 - stride, 17, 7.8, theme.armor, outline, 2.2);

    const reach = isAttack ? 30 : 23;
    drawCapsule(ctx, 2, -15, reach, -11, 7.5, fillBody, outline, 2.3);
    drawCapsule(ctx, 2, 15, reach - 2, 12, 6.8, fillBody, outline, 2.3);

    // Jagged claws
    ctx.fillStyle = theme.accent;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.6;
    for (const sy of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(reach, sy * 11);
      ctx.lineTo(reach + 8, sy * 8);
      ctx.lineTo(reach + 2, sy * 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = theme.armor;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(-3, 0, 17, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Asymmetric erupting spore sacs
    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.arc(-8, -14, 7.5, 0, Math.PI * 2);
    ctx.arc(-14, -7, 5, 0, Math.PI * 2);
    ctx.arc(-10, 11, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = fillBody;
    ctx.beginPath();
    ctx.ellipse(6, 0, 13.5, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = theme.eyes;
    ctx.beginPath();
    ctx.arc(12, -4.5, 3.2, 0, Math.PI * 2);
    ctx.arc(11.5, 4.5, 2.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'scout') {
    // Void Mantis Alien: 4 articulated arachnid legs, razor mantis scythes, elongated hunter thorax
    for (const sy of [-1, 1]) {
      drawCapsule(ctx, -4, sy * 10, -14 - stride * 0.4 * sy, sy * 25, 5.2, theme.armor, outline, 1.8);
      drawCapsule(ctx, 2, sy * 11, -3 + stride * 0.4 * sy, sy * 27, 5.2, theme.armor, outline, 1.8);
    }

    // Long curved scythe-blades
    const reach = isAttack ? 34 : 25;
    for (const sy of [-1, 1]) {
      drawCapsule(ctx, 4, sy * 12, reach - 6, sy * 15, 6, fillBody, outline, 2);
      ctx.fillStyle = theme.accent;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(reach - 8, sy * 15);
      ctx.quadraticCurveTo(reach + 14, sy * 12, reach + 6, sy * 3);
      ctx.lineTo(reach - 4, sy * 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Segmented predator abdomen & carapace
    ctx.fillStyle = theme.armor;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(-15, 0, 13, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = fillBody;
    ctx.beginPath();
    ctx.ellipse(2, 0, 14, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Sharp angular mantis head + quad eyes
    ctx.fillStyle = theme.bodyHighlight;
    ctx.beginPath();
    ctx.moveTo(19, 0);
    ctx.lineTo(6, -11);
    ctx.lineTo(2, 0);
    ctx.lineTo(6, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = theme.eyes;
    ctx.beginPath();
    ctx.arc(12, -4.5, 2.5, 0, Math.PI * 2);
    ctx.arc(12, 4.5, 2.5, 0, Math.PI * 2);
    ctx.arc(8, -7, 1.6, 0, Math.PI * 2);
    ctx.arc(8, 7, 1.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'heavy_trooper') {
    // Siege Shield-Breaker: broad armored torso, twin kinetic riot shields on forearms, horned helmet
    drawCapsule(ctx, -5, -14, -3 + stride, -20, 9.5, theme.armor, outline, 2.4);
    drawCapsule(ctx, -5, 14, -3 - stride, 20, 9.5, theme.armor, outline, 2.4);

    // Wide hexagonal siege torso
    ctx.fillStyle = theme.armor;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.roundRect(-20, -25, 36, 50, 12);
    ctx.fill();
    ctx.stroke();

    // Glowing dorsal reactor vent
    ctx.fillStyle = theme.accent;
    ctx.fillRect(-15, -10, 7, 20);

    // Dual forearm ramming shields
    const shieldX = isAttack ? 26 : 18;
    for (const sy of [-1, 1]) {
      ctx.fillStyle = fillBody;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(shieldX - 4, sy * 18 - 9, 13, 18, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = theme.accent;
      ctx.fillRect(shieldX + 3, sy * 18 - 6, 4, 12);
    }

    // Heavy armored helm + visor slit
    ctx.fillStyle = theme.bodyHighlight;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(5, 0, 14.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = theme.eyes;
    ctx.beginPath();
    ctx.roundRect(11, -7, 6, 14, 3);
    ctx.fill();
  } else if (id === 'sniper_trooper') {
    // Prism Bio-Marksman: hover-fin silhouette, elongated skull, dorsal bio-rail barrel
    for (const sy of [-1, 1]) {
      ctx.fillStyle = theme.armor;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-8, sy * 12);
      ctx.lineTo(-26, sy * 24);
      ctx.lineTo(-14, sy * 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = fillBody;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(-2, 0, 18, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Long organic plasma-spine rifle barrel
    drawCapsule(ctx, 4, 0, 35, 0, 6.2, theme.armor, outline, 2.2);
    ctx.fillStyle = theme.accent;
    ctx.fillRect(14, -2.2, 20, 4.4);

    // Narrow tri-eyed sniper dome
    ctx.fillStyle = theme.bodyHighlight;
    ctx.beginPath();
    ctx.ellipse(5, 0, 15, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = theme.eyes;
    ctx.beginPath();
    ctx.arc(13, -4, 2.3, 0, Math.PI * 2);
    ctx.arc(13, 4, 2.3, 0, Math.PI * 2);
    ctx.arc(16, 0, 2.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'grenadier') {
    // Volatile Blight Bomber: twin pressurized plasma spheres on back + hazard launcher gauntlets
    drawCapsule(ctx, -4, -12, -2 + stride, -17, 8, theme.armor, outline, 2.2);
    drawCapsule(ctx, -4, 12, -2 - stride, 17, 8, theme.armor, outline, 2.2);

    const reach = isAttack || isRanged ? 27 : 21;
    drawCapsule(ctx, 2, -16, reach, -12, 8, fillBody, outline, 2.3);
    drawCapsule(ctx, 2, 16, reach, 12, 8, fillBody, outline, 2.3);

    ctx.fillStyle = theme.armor;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Twin large glowing volatile canisters
    for (const sy of [-1, 1]) {
      ctx.fillStyle = theme.accent;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(-14, sy * 10, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-16, sy * 10 - 2, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = fillBody;
    ctx.beginPath();
    ctx.arc(7, 0, 13.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = theme.eyes;
    ctx.beginPath();
    ctx.arc(13, -4.5, 3, 0, Math.PI * 2);
    ctx.arc(13, 4.5, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'elite_commander') {
    // Vanguard Warlord: horned helm, energy wing-blades, dual plasma-gauntlets
    for (const sy of [-1, 1]) {
      ctx.fillStyle = theme.accent;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-4, sy * 14);
      ctx.lineTo(-28, sy * 28);
      ctx.lineTo(-14, sy * 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    const reach = isAttack ? 32 : 24;
    drawCapsule(ctx, 3, -17, reach, -11, 8, fillBody, outline, 2.4);
    drawCapsule(ctx, 3, 17, reach, 11, 8, fillBody, outline, 2.4);
    for (const sy of [-1, 1]) {
      ctx.fillStyle = theme.accent;
      ctx.beginPath();
      ctx.moveTo(reach - 1, sy * 10);
      ctx.lineTo(reach + 12, sy * 6);
      ctx.lineTo(reach + 2, sy * 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = theme.armor;
    ctx.beginPath();
    ctx.ellipse(-2, 0, 21, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = fillBody;
    ctx.beginPath();
    ctx.ellipse(5, 0, 15, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Swept warlord horns
    ctx.fillStyle = theme.accent;
    for (const sy of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, sy * 10);
      ctx.lineTo(12, sy * 21);
      ctx.lineTo(10, sy * 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = theme.eyes;
    ctx.beginPath();
    ctx.arc(13.5, -4.5, 3, 0, Math.PI * 2);
    ctx.arc(13.5, 4.5, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'key_carrier') {
    // Relic Vault Warden: floating hex-ring sentinel with golden key core halo
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, 27, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    for (const sy of [-1, 1]) {
      ctx.fillStyle = theme.armor;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-6, sy * 14);
      ctx.lineTo(-22, sy * 24);
      ctx.lineTo(8, sy * 18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = theme.armor;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const ang = (i * Math.PI) / 3;
      const hx = Math.cos(ang) * 19;
      const hy = Math.sin(ang) * 19;
      if (i === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(-8, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = fillBody;
    ctx.beginPath();
    ctx.arc(6, 0, 12.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(12, -4, 2.8, 0, Math.PI * 2);
    ctx.arc(12, 4, 2.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'boss_juggernaut') {
    ctx.scale(1.28, 1.28);
    const punch = isAttack ? 36 : 26;
    drawCapsule(ctx, 2, -22, punch, -16, 12, fillBody, outline, 2.8);
    drawCapsule(ctx, 2, 22, punch, 16, 12, fillBody, outline, 2.8);

    ctx.fillStyle = theme.armor;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(-2, 0, 25, 28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = theme.accent;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(-8, s * 22);
      ctx.lineTo(-26, s * 33);
      ctx.lineTo(4, s * 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = fillBody;
    ctx.beginPath();
    ctx.ellipse(6, 0, 18, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.arc(-4, 0, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(-4, 0, 3.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = theme.eyes;
    ctx.beginPath();
    ctx.arc(16, -5.5, 3.6, 0, Math.PI * 2);
    ctx.arc(16, 5.5, 3.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'boss_phantom') {
    ctx.scale(1.24, 1.24);
    for (const s of [-1, 1]) {
      ctx.fillStyle = 'rgba(34,211,238,0.34)';
      ctx.beginPath();
      ctx.arc(14, s * 27, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = theme.accent;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(14, s * 27, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = theme.armor;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-29, -18);
    ctx.quadraticCurveTo(-8, -31, 16, -19);
    ctx.lineTo(22, 0);
    ctx.lineTo(16, 19);
    ctx.quadraticCurveTo(-8, 31, -29, 18);
    ctx.lineTo(-19, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = fillBody;
    ctx.beginPath();
    ctx.ellipse(4, 0, 17, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = theme.eyes;
    ctx.beginPath();
    ctx.arc(14, -5.5, 3, 0, Math.PI * 2);
    ctx.arc(14, 5.5, 3, 0, Math.PI * 2);
    ctx.arc(16, 0, 3.6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // boss_dreadnought: 6-legged Spider-Mech Dreadnought with twin heavy rail-cannons
    ctx.scale(1.26, 1.26);
    for (const sx of [-1, 0, 1]) {
      for (const sy of [-1, 1]) {
        const jx = sx * 16;
        const jy = sy * 27 + sx * sy * stride * 0.4;
        drawCapsule(ctx, sx * 7, sy * 15, jx, jy, 6.5, '#52525b', outline, 2.2);
        ctx.fillStyle = theme.accent;
        ctx.beginPath();
        ctx.arc(jx, jy, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const barrelKick = isRanged || isAttack ? -4 : 0;
    drawCapsule(ctx, 4, -16, 33 + barrelKick, -16, 8.8, '#27272a', outline, 2.4);
    drawCapsule(ctx, 4, 16, 33 + barrelKick, 16, 8.8, '#27272a', outline, 2.4);
    ctx.fillStyle = theme.accent;
    ctx.fillRect(25 + barrelKick, -18, 8, 4);
    ctx.fillRect(25 + barrelKick, 14, 8, 4);

    ctx.fillStyle = theme.armor;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.roundRect(-22, -21, 42, 42, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = fillBody;
    ctx.beginPath();
    ctx.arc(2, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.arc(7, 0, 6.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(9, -1.5, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  if (isRanged) {
    ctx.fillStyle = 'rgba(163, 230, 53, 0.45)';
    ctx.beginPath();
    ctx.arc(26, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.arc(26, 0, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function ensureUpgradedEnemySheets(scene: Phaser.Scene) {
  const texManager = scene?.textures as (Phaser.Textures.TextureManager & { game?: unknown }) | undefined;
  if (!texManager || !texManager.game) return;

  for (const cfg of Object.values(ENEMIES_CATALOG)) {
    const key = `sheet_enemy_${cfg.id}`;
    const fSize = cfg.isBoss ? 224 : 144;
    const width = fSize * 6;
    const height = fSize * 4;
    const theme = getEnemyTheme(cfg.id);

    if (texManager.exists(key)) {
      const existing = texManager.get(key);
      if (existing instanceof Phaser.Textures.CanvasTexture && existing.getSourceImage().width === width) {
        continue;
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
