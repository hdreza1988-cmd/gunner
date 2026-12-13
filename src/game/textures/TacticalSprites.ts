import Phaser from 'phaser';
import { ENEMIES_CATALOG } from '../../data/enemies';
import { WEAPON_LIST } from '../../data/weapons';
import { SaveData } from '../../types/game';

/**
 * Generates dark semi-realistic top-down spritesheets from sliced master unit cutouts
 * and articulated per-frame animation overlays (footwork, recoil, muzzle discharge,
 * reload sequence, ballistic sparks, collapse/death, and tactical held weapons).
 */

function getCanvasImage(scene: Phaser.Scene, key: string): HTMLImageElement | HTMLCanvasElement | null {
  if (!scene.textures.exists(key)) return null;
  const tex = scene.textures.get(key);
  const src = tex.getSourceImage() as HTMLImageElement | HTMLCanvasElement | undefined;
  return src ?? null;
}

function getArmorSignature(save: SaveData): {
  sig: string;
  trimHex: string;
  glowHex: string;
  accentStyle: 'assault' | 'recon' | 'heavy' | 'freelance' | 'standard';
} {
  const byId = new Map((save.inventory ?? []).map((it) => [it.instanceId, it]));
  const counts: Record<string, number> = {};
  for (const slot of ['helmet', 'vest', 'pants', 'gloves', 'boots'] as const) {
    const itemId = save.equippedSlots[slot];
    const item = itemId ? byId.get(itemId) : undefined;
    if (item?.setId) counts[item.setId] = (counts[item.setId] ?? 0) + 1;
  }
  let topSet: 'assault' | 'recon' | 'heavy' | 'freelance' | 'standard' = 'standard';
  let bestCount = 0;
  for (const [k, v] of Object.entries(counts)) {
    if (v > bestCount) {
      bestCount = v;
      if (k === 'assault' || k === 'recon' || k === 'heavy' || k === 'freelance') {
        topSet = k;
      }
    }
  }
  const helmetId = save.equippedSlots.helmet;
  const vestId = save.equippedSlots.vest;
  const helmetRarity = (helmetId ? byId.get(helmetId)?.rarity : undefined) ?? 'Common';
  const vestRarity = (vestId ? byId.get(vestId)?.rarity : undefined) ?? 'Common';
  const sig = `${topSet}_${helmetRarity}_${vestRarity}`;

  if (topSet === 'heavy') {
    return { sig, trimHex: '#d97706', glowHex: '#fbbf24', accentStyle: 'heavy' };
  }
  if (topSet === 'recon') {
    return { sig, trimHex: '#65a30d', glowHex: '#a3e635', accentStyle: 'recon' };
  }
  if (topSet === 'assault') {
    return { sig, trimHex: '#0284c7', glowHex: '#38bdf8', accentStyle: 'assault' };
  }
  if (topSet === 'freelance') {
    return { sig, trimHex: '#7c3aed', glowHex: '#a78bfa', accentStyle: 'freelance' };
  }
  return { sig, trimHex: '#64748b', glowHex: '#94a3b8', accentStyle: 'standard' };
}

function drawTacticalBoot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rot: number,
  trimHex: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(2, 2, 11, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createLinearGradient(-10, -5, 10, 5);
  g.addColorStop(0, '#1f2421');
  g.addColorStop(0.6, '#363a33');
  g.addColorStop(1, '#171916');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(-10, -5, 20, 10, 4);
  ctx.fill();
  ctx.fillStyle = trimHex;
  ctx.globalAlpha = 0.55;
  ctx.fillRect(-5, -3.5, 4, 7);
  ctx.globalAlpha = 1;
  ctx.restore();
}

export function ensureTacticalHeroSheet(scene: Phaser.Scene, save: SaveData): string {
  const texManager = scene?.textures as (Phaser.Textures.TextureManager & { game?: unknown }) | undefined;
  if (!texManager || !texManager.game) return 'sheet_player';

  const armor = getArmorSignature(save);
  const sheetKey = `sheet_player_${armor.sig}`;
  if (texManager.exists(sheetKey)) return sheetKey;

  const master = getCanvasImage(scene, 'tex_master_player') ?? getCanvasImage(scene, 'tex_master_player_preview');
  const frameSize = 160;
  const cols = 8;
  const rows = 5;
  const tex = scene.textures.createCanvas(sheetKey, frameSize * cols, frameSize * rows);
  if (!tex) return 'sheet_player';
  const ctx = tex.getContext();

  for (let idx = 0; idx < 40; idx++) {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const ox = col * frameSize;
    const oy = row * frameSize;
    const cx = ox + frameSize * 0.5;
    const cy = oy + frameSize * 0.5;

    let strideL = 0;
    let strideR = 0;
    let bodyRot = 0;
    let shiftX = 0;
    let scaleX = 1;
    let scaleY = 1;
    let dustTrail = false;
    let muzzleGlow = 0;
    let reloadPhase = 0;
    let hurtFlash = false;
    let deadStage = 0;
    let interactBeam = 0;
    let lootSpark = false;

    if (idx === 0 || idx === 1) {
      scaleX = idx === 1 ? 1.015 : 1;
      scaleY = idx === 1 ? 0.99 : 1;
    } else if (idx >= 2 && idx <= 5) {
      const p = idx - 2;
      bodyRot = [-0.14, 0.16, -0.06, 0][p];
    } else if (idx >= 6 && idx <= 9) {
      const p = idx - 6;
      strideL = [14, 0, -14, 0][p];
      strideR = [-14, 0, 14, 0][p];
      bodyRot = [-0.06, 0, 0.06, 0][p];
    } else if (idx >= 10 && idx <= 13) {
      const p = idx - 10;
      strideL = [20, 5, -20, -5][p];
      strideR = [-20, -5, 20, 5][p];
      bodyRot = [-0.11, -0.03, 0.11, 0.03][p];
      shiftX = 2;
      dustTrail = p % 2 === 0;
    } else if (idx === 14 || idx === 15) {
      bodyRot = idx === 14 ? -0.26 : 0.26;
    } else if (idx === 16 || idx === 17) {
      shiftX = 3;
      scaleX = idx === 17 ? 1.01 : 1;
    } else if (idx === 18 || idx === 19) {
      shiftX = idx === 18 ? -6 : -2;
      muzzleGlow = idx === 18 ? 1 : 0.45;
    } else if (idx >= 20 && idx <= 22) {
      const p = idx - 20;
      shiftX = [-6, -2, -5][p];
      bodyRot = [-0.04, 0.04, -0.02][p];
      muzzleGlow = p === 1 ? 0.5 : 1;
    } else if (idx >= 23 && idx <= 26) {
      reloadPhase = idx - 22;
      bodyRot = -0.15;
    } else if (idx === 27 || idx === 28) {
      hurtFlash = true;
      shiftX = idx === 27 ? -8 : -4;
      bodyRot = idx === 27 ? -0.24 : 0.18;
    } else if (idx >= 29 && idx <= 32) {
      deadStage = idx - 28;
    } else if (idx >= 33 && idx <= 35) {
      interactBeam = [0.6, 1, 0.7][idx - 33];
      shiftX = 4;
    } else if (idx >= 36 && idx <= 38) {
      lootSpark = true;
      shiftX = 3;
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(ox, oy, frameSize, frameSize);
    ctx.clip();

    if (deadStage > 0) {
      const rot = [0.42, 0.98, 1.48, 1.62][deadStage - 1];
      const sc = [0.96, 0.92, 0.88, 0.85][deadStage - 1];
      const alpha = [0.95, 0.85, 0.74, 0.62][deadStage - 1];
      ctx.globalAlpha = alpha;
      ctx.translate(cx - deadStage * 2, cy + deadStage * 2);
      ctx.rotate(rot);
      ctx.scale(sc, sc);

      // Ground blood/oil scorch pool
      const sg = ctx.createRadialGradient(0, 0, 6, 0, 0, 48);
      sg.addColorStop(0, 'rgba(69, 10, 10, 0.72)');
      sg.addColorStop(0.6, 'rgba(15, 23, 42, 0.45)');
      sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(0, 0, 48, 0, Math.PI * 2);
      ctx.fill();

      if (master) {
        ctx.drawImage(master, -64, -64, 128, 128);
      }
      ctx.restore();
      continue;
    }

    // Articulated boots below torso during walk/run
    if (strideL !== 0 || strideR !== 0) {
      drawTacticalBoot(ctx, cx - 10 + strideL, cy - 17, bodyRot * 0.5, armor.trimHex);
      drawTacticalBoot(ctx, cx - 10 + strideR, cy + 17, bodyRot * 0.5, armor.trimHex);
    }

    if (dustTrail) {
      const dg = ctx.createRadialGradient(cx - 42, cy, 2, cx - 42, cy, 24);
      dg.addColorStop(0, 'rgba(148, 163, 184, 0.28)');
      dg.addColorStop(1, 'rgba(148, 163, 184, 0)');
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.ellipse(cx - 42, cy, 22, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.translate(cx + shiftX, cy);
    ctx.rotate(bodyRot);
    ctx.scale(scaleX, scaleY);

    if (master) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(master, -68, -68, 136, 136);
    } else {
      ctx.fillStyle = '#3f473c';
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
    }

    // Equipped Armor Set tactical trim & NVG / shoulder plate accent
    if (armor.accentStyle !== 'standard') {
      ctx.fillStyle = armor.trimHex;
      ctx.globalAlpha = 0.65;
      // Pauldron trim arcs (top/bottom shoulder armor)
      ctx.beginPath();
      ctx.ellipse(-6, -24, 13, 3.5, 0.15, 0, Math.PI * 2);
      ctx.ellipse(-8, 22, 14, 4, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = armor.glowHex;
      // Micro tactical IFF helmet beacon + NVG lens glint
      ctx.beginPath();
      ctx.arc(-8, -2, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    if (muzzleGlow > 0) {
      const mg = ctx.createRadialGradient(34, 8, 1, 34, 8, 22);
      mg.addColorStop(0, `rgba(254, 243, 199, ${0.55 * muzzleGlow})`);
      mg.addColorStop(0.5, `rgba(245, 158, 11, ${0.28 * muzzleGlow})`);
      mg.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(34, 8, 22, 0, Math.PI * 2);
      ctx.fill();
    }

    if (reloadPhase > 0) {
      const magY = 18 - Math.abs(reloadPhase - 2.5) * 3;
      ctx.fillStyle = '#18181b';
      ctx.fillRect(14, magY, 10, 6);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(16, magY + 2, 6, 2);
    }

    if (hurtFlash) {
      const hg = ctx.createRadialGradient(0, 0, 4, 0, 0, 44);
      hg.addColorStop(0, 'rgba(239, 68, 68, 0.45)');
      hg.addColorStop(0.65, 'rgba(249, 115, 22, 0.25)');
      hg.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.arc(0, 0, 44, 0, Math.PI * 2);
      ctx.fill();
    }

    if (interactBeam > 0) {
      const ig = ctx.createLinearGradient(16, -6, 62, -6);
      ig.addColorStop(0, `rgba(56, 189, 248, ${0.65 * interactBeam})`);
      ig.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = ig;
      ctx.beginPath();
      ctx.moveTo(16, -10);
      ctx.lineTo(62, -24);
      ctx.lineTo(62, 10);
      ctx.lineTo(16, -2);
      ctx.closePath();
      ctx.fill();
    }

    if (lootSpark) {
      const lg = ctx.createRadialGradient(26, 6, 2, 26, 6, 18);
      lg.addColorStop(0, 'rgba(251, 191, 36, 0.78)');
      lg.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(26, 6, 18, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  tex.refresh();
  for (let i = 0; i < 40; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    tex.add(i, 0, col * frameSize, row * frameSize, frameSize, frameSize);
  }
  return sheetKey;
}

export function ensureTacticalEnemySheets(scene: Phaser.Scene) {
  const texManager = scene?.textures as (Phaser.Textures.TextureManager & { game?: unknown }) | undefined;
  if (!texManager || !texManager.game) return;

  Object.values(ENEMIES_CATALOG).forEach((cfg) => {
    const key = `sheet_enemy_${cfg.id}`;
    if (texManager.exists(key)) return;

    const frameSize = cfg.isBoss ? 224 : 144;
    const cols = 6;
    const rows = 4;
    const tex = scene.textures.createCanvas(key, frameSize * cols, frameSize * rows);
    if (!tex) return;
    const ctx = tex.getContext();
    const master = getCanvasImage(scene, `tex_master_enemy_${cfg.id}`);
    const drawSz = Math.round(frameSize * 0.86);

    const threatHex =
      cfg.id === 'boss_phantom'
        ? '#22d3ee'
        : cfg.id === 'boss_juggernaut'
          ? '#f97316'
          : cfg.id === 'boss_dreadnought'
            ? '#e11d48'
            : cfg.id === 'sniper_trooper'
              ? '#a855f7'
              : cfg.id === 'key_carrier'
                ? '#f59e0b'
                : '#84cc16';

    for (let idx = 0; idx < 24; idx++) {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const ox = col * frameSize;
      const oy = row * frameSize;
      const cx = ox + frameSize * 0.5;
      const cy = oy + frameSize * 0.5;

      let rot = 0;
      let shiftX = 0;
      let scaleX = 1;
      let scaleY = 1;
      let chargeGlow = 0;
      let slashArc = 0;
      let muzzleBlast = 0;
      let hurtSpark = false;
      let deadStep = 0;

      if (idx === 0 || idx === 1) {
        scaleX = idx === 1 ? 1.02 : 1;
        scaleY = idx === 1 ? 0.985 : 1;
      } else if (idx >= 2 && idx <= 5) {
        const p = idx - 2;
        rot = [-0.07, 0, 0.07, 0][p];
        shiftX = [2, 0, 2, 0][p];
      } else if (idx >= 6 && idx <= 9) {
        const p = idx - 6;
        rot = [-0.12, -0.02, 0.12, 0.02][p];
        shiftX = [4, 2, 4, 2][p];
      } else if (idx === 10 || idx === 11) {
        rot = idx === 10 ? -0.25 : 0.25;
      } else if (idx === 12 || idx === 13) {
        shiftX = -6;
        chargeGlow = idx === 12 ? 0.55 : 0.95;
        scaleX = 0.96;
        scaleY = 1.04;
      } else if (idx >= 14 && idx <= 16) {
        const p = idx - 14;
        shiftX = [10, 6, 2][p];
        rot = [-0.14, 0.12, 0][p];
        slashArc = p === 0 ? 1 : p === 1 ? 0.6 : 0;
      } else if (idx === 17 || idx === 18) {
        shiftX = idx === 17 ? -5 : -2;
        muzzleBlast = idx === 17 ? 1 : 0.45;
      } else if (idx === 19 || idx === 20) {
        hurtSpark = true;
        shiftX = idx === 19 ? -8 : -4;
        rot = idx === 19 ? -0.22 : 0.16;
      } else if (idx >= 21 && idx <= 23) {
        deadStep = idx - 20;
      }

      ctx.save();
      ctx.beginPath();
      ctx.rect(ox, oy, frameSize, frameSize);
      ctx.clip();

      if (deadStep > 0) {
        ctx.globalAlpha = [0.85, 0.68, 0.50][deadStep - 1];
        ctx.translate(cx, cy);
        ctx.rotate([0.55, 1.2, 1.55][deadStep - 1]);
        const sc = [0.95, 0.89, 0.84][deadStep - 1];
        ctx.scale(sc, sc);
        const sg = ctx.createRadialGradient(0, 0, 6, 0, 0, drawSz * 0.46);
        sg.addColorStop(0, cfg.isBoss ? 'rgba(234, 88, 12, 0.55)' : 'rgba(20, 28, 16, 0.68)');
        sg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(0, 0, drawSz * 0.46, 0, Math.PI * 2);
        ctx.fill();
        if (master) {
          ctx.drawImage(master, -drawSz * 0.5, -drawSz * 0.5, drawSz, drawSz);
        }
        ctx.restore();
        continue;
      }

      ctx.translate(cx + shiftX, cy);
      ctx.rotate(rot);
      ctx.scale(scaleX, scaleY);

      if (chargeGlow > 0) {
        const cg = ctx.createRadialGradient(0, 0, 8, 0, 0, drawSz * 0.48);
        cg.addColorStop(0, 'rgba(255,255,255,0)');
        cg.addColorStop(0.7, `${threatHex}44`);
        cg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(0, 0, drawSz * 0.48, 0, Math.PI * 2);
        ctx.fill();
      }

      if (master) {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.filter = 'brightness(1.22) contrast(1.08)';
        ctx.drawImage(master, -drawSz * 0.5, -drawSz * 0.5, drawSz, drawSz);
        ctx.filter = 'none';
      } else {
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.arc(0, 0, drawSz * 0.34, 0, Math.PI * 2);
        ctx.fill();
      }

      if (slashArc > 0) {
        ctx.strokeStyle = threatHex;
        ctx.globalAlpha = 0.72 * slashArc;
        ctx.lineWidth = cfg.isBoss ? 6 : 3.5;
        ctx.beginPath();
        ctx.arc(drawSz * 0.24, 0, drawSz * 0.28, -0.95, 0.95);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      if (muzzleBlast > 0) {
        const mx = drawSz * 0.42;
        const mg = ctx.createRadialGradient(mx, 0, 2, mx, 0, cfg.isBoss ? 34 : 20);
        mg.addColorStop(0, `rgba(255, 255, 255, ${0.9 * muzzleBlast})`);
        mg.addColorStop(0.45, `${threatHex}aa`);
        mg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(mx, 0, cfg.isBoss ? 34 : 20, 0, Math.PI * 2);
        ctx.fill();
      }

      if (hurtSpark) {
        const hg = ctx.createRadialGradient(0, 0, 4, 0, 0, drawSz * 0.42);
        hg.addColorStop(0, 'rgba(248, 113, 113, 0.52)');
        hg.addColorStop(0.65, 'rgba(251, 146, 60, 0.26)');
        hg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.arc(0, 0, drawSz * 0.42, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    tex.refresh();
    for (let i = 0; i < 24; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      tex.add(i, 0, col * frameSize, row * frameSize, frameSize, frameSize);
    }
  });
}

export function ensureTacticalHeldWeapons(scene: Phaser.Scene) {
  const texManager = scene?.textures as (Phaser.Textures.TextureManager & { game?: unknown }) | undefined;
  if (!texManager || !texManager.game) return;

  for (const w of WEAPON_LIST) {
    const key = `tex_held_weapon_${w.id}`;
    if (texManager.exists(key)) continue;

    const c = scene.textures.createCanvas(key, 96, 32);
    if (!c) continue;
    const ctx = c.getContext();
    const cy = 16;

    // Subtle soft weapon drop shadow
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(10, cy - 2, Math.min(78, 22 + w.barrelLength * 1.45), 7);

    if (w.id === 'm9_service') {
      // Dark tactical pistol slide + rail
      const g = ctx.createLinearGradient(14, cy - 4, 42, cy + 4);
      g.addColorStop(0, '#334155');
      g.addColorStop(0.5, '#475569');
      g.addColorStop(1, '#1e293b');
      ctx.fillStyle = g;
      ctx.fillRect(14, cy - 4, 28, 8);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(42, cy - 2.5, 4, 5);
    } else if (w.id === 'vx9_vector') {
      // Compact SMG + holo optic + suppressor tip
      ctx.fillStyle = '#27272a';
      ctx.fillRect(8, cy - 4.5, 40, 9);
      ctx.fillStyle = '#3f3f46';
      ctx.fillRect(18, cy - 5, 16, 4);
      ctx.fillStyle = '#18181b';
      ctx.fillRect(48, cy - 2.5, 10, 5);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(24, cy - 2, 4, 4);
    } else if (w.id === 'mk18_carbine') {
      // Olive-drab & gunmetal carbine w/ suppressor
      ctx.fillStyle = '#363f2e';
      ctx.fillRect(6, cy - 4, 44, 8);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(22, cy - 4.5, 18, 9);
      ctx.fillStyle = '#27272a';
      ctx.fillRect(50, cy - 2.5, 22, 5);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(72, cy - 3, 6, 6);
    } else if (w.id === 'm870_breacher') {
      // Heavy pump tactical shotgun + ribbed forend
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(6, cy - 4.5, 40, 9);
      ctx.fillStyle = '#334155';
      ctx.fillRect(36, cy - 4, 18, 8);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(46, cy - 2.5, 26, 5);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(24, cy - 1.5, 5, 3);
    } else if (w.id === 'sr25_marksman') {
      // Long suppressed sniper rifle + optic tube + bipod stub
      ctx.fillStyle = '#1e242b';
      ctx.fillRect(4, cy - 4.5, 42, 9);
      ctx.fillStyle = '#27272a';
      ctx.fillRect(46, cy - 2, 34, 4);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(76, cy - 3, 14, 6); // Suppressor
      ctx.fillStyle = '#334155';
      ctx.fillRect(20, cy - 5, 22, 5); // Optic
    } else if (w.id === 'm249_saw') {
      // Heavy squad automatic weapon + side ammo box + bipod
      ctx.fillStyle = '#2f352b';
      ctx.fillRect(30, cy + 3, 14, 9); // Side ammo drum
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(4, cy - 5, 48, 10);
      ctx.fillStyle = '#334155';
      ctx.fillRect(52, cy - 3, 28, 6);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(33, cy + 5, 8, 2);
    } else {
      // arc7_railcarbine: Sleek dark railgun with cyan magnetic coils
      ctx.fillStyle = '#18202c';
      ctx.fillRect(4, cy - 5, 50, 10);
      ctx.fillStyle = '#283548';
      ctx.fillRect(44, cy - 4, 38, 8);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(48, cy - 1.5, 30, 3);
      ctx.fillStyle = '#cffafe';
      ctx.fillRect(52, cy - 0.7, 22, 1.4);
    }

    c.refresh();
  }
}
