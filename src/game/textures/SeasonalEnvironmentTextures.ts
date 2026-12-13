import Phaser from 'phaser';
import {
  BuildingDoorVisualState,
  getSeasonalBuildingKey,
  getSeasonalGroundKey,
  getSeasonalObstacleKey,
} from '../../systems/environmentSystem';
import { BiomeType, ObstacleKind, SeasonEnvironmentType } from '../../types/game';

export { getSeasonalBuildingKey, getSeasonalGroundKey, getSeasonalObstacleKey };
export type { BuildingDoorVisualState };

function seededNoise(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 10000) / 10000;
  };
}

const BIOME_BASE_PALETTES: Record<
  BiomeType,
  { baseBg: string; panelBg: string; seam: string; accent: string; subAccent: string }
> = {
  forest: { baseBg: '#0d2b24', panelBg: '#16453a', seam: '#061813', accent: '#2dd4bf', subAccent: '#a855f7' },
  city: { baseBg: '#152035', panelBg: '#1f304f', seam: '#09101e', accent: '#38bdf8', subAccent: '#818cf8' },
  base: { baseBg: '#182438', panelBg: '#243652', seam: '#0a1220', accent: '#22d3ee', subAccent: '#fbbf24' },
  industrial: { baseBg: '#191d29', panelBg: '#272e40', seam: '#0a0d14', accent: '#f59e0b', subAccent: '#22d3ee' },
  desert: { baseBg: '#6b371e', panelBg: '#864827', seam: '#441f0d', accent: '#fb923c', subAccent: '#fde047' },
  restricted: { baseBg: '#161029', panelBg: '#251a44', seam: '#080512', accent: '#c084fc', subAccent: '#f43f5e' },
};

function mixHex(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r1 = (pa >> 16) & 255;
  const g1 = (pa >> 8) & 255;
  const b1 = pa & 255;
  const r2 = (pb >> 16) & 255;
  const g2 = (pb >> 8) & 255;
  const b2 = pb & 255;
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const bl = Math.round(b1 + (b2 - b1) * t);
  return `#${((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1)}`;
}

function drawGroundTile(
  ctx: CanvasRenderingContext2D,
  biome: BiomeType,
  season: SeasonEnvironmentType
) {
  const bp = BIOME_BASE_PALETTES[biome];
  const rand = seededNoise(biome.length * 911 + season.length * 353);

  const seasonBias: Record<SeasonEnvironmentType, { mix: string; amt: number }> = {
    spring: { mix: '#14532d', amt: 0.24 },
    summer: { mix: '#92400e', amt: 0.26 },
    autumn: { mix: '#7c2d12', amt: 0.32 },
    winter_snow: { mix: '#cbd5e1', amt: 0.56 },
    heavy_rain: { mix: '#0f172a', amt: 0.44 },
    dense_fog: { mix: '#334155', amt: 0.42 },
  };

  const sb = seasonBias[season];
  const bg = mixHex(bp.baseBg, sb.mix, sb.amt);
  const panel = mixHex(bp.panelBg, sb.mix, sb.amt * 0.85);
  const seam = mixHex(bp.seam, '#020617', season === 'heavy_rain' ? 0.5 : 0.2);

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);

  if (biome === 'forest') {
    // Organic moss terraces, glowing root network & natural stone pads
    for (let i = 0; i < 12; i++) {
      const cx = rand() * 256;
      const cy = rand() * 256;
      ctx.fillStyle = panel;
      ctx.globalAlpha = 0.58;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 24 + rand() * 32, 16 + rand() * 22, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Twisting glowing root veins
    ctx.strokeStyle = bp.accent;
    ctx.globalAlpha = 0.24;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, 64);
    ctx.bezierCurveTo(72, 42, 164, 96, 256, 64);
    ctx.moveTo(64, 0);
    ctx.bezierCurveTo(44, 88, 108, 172, 64, 256);
    ctx.stroke();
    ctx.globalAlpha = 1;
    // Stepping stones
    for (const [sx, sy, sr] of [[52, 184, 10], [186, 86, 12], [142, 206, 9]]) {
      ctx.fillStyle = seam;
      ctx.beginPath();
      ctx.ellipse(sx, sy, sr * 1.2, sr * 0.85, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = mixHex(panel, '#94a3b8', 0.22);
      ctx.beginPath();
      ctx.ellipse(sx - 1, sy - 1, sr, sr * 0.68, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (biome === 'city') {
    // Hexagonal colony plaza paving + illuminated street lane lines + drainage grates
    const hexR = 32;
    const dx = hexR * 1.5;
    const dy = hexR * Math.sqrt(3);
    ctx.strokeStyle = seam;
    ctx.lineWidth = 2.4;
    for (let col = -1; col <= 6; col++) {
      for (let row = -1; row <= 5; row++) {
        const cx = col * dx;
        const cy = row * dy + (col % 2 === 0 ? 0 : dy * 0.5);
        ctx.fillStyle = (col + row) % 2 === 0 ? bg : panel;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3;
          const px = cx + Math.cos(a) * (hexR - 1.5);
          const py = cy + Math.sin(a) * (hexR - 1.5);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
    // Illuminated transit lane strip
    ctx.fillStyle = seam;
    ctx.fillRect(0, 122, 256, 12);
    ctx.fillStyle = bp.accent;
    ctx.globalAlpha = 0.38;
    for (let x = 12; x < 256; x += 48) {
      ctx.fillRect(x, 126, 24, 4);
    }
    ctx.globalAlpha = 1;
  } else if (biome === 'base') {
    // Reinforced docking deck plates with corner bevels & docking ring markings
    for (let gx = 0; gx < 2; gx++) {
      for (let gy = 0; gy < 2; gy++) {
        const px = gx * 128;
        const py = gy * 128;
        ctx.fillStyle = (gx + gy) % 2 === 0 ? bg : panel;
        ctx.fillRect(px, py, 128, 128);
        ctx.strokeStyle = seam;
        ctx.lineWidth = 3;
        ctx.strokeRect(px + 1.5, py + 1.5, 125, 125);
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px + 8, py + 8, 112, 112);
      }
    }
    // Docking circle & illuminated conduit lines
    ctx.strokeStyle = bp.accent;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(128, 128, 44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = bp.subAccent;
    ctx.beginPath();
    ctx.arc(128, 128, 36, -0.5, 0.5);
    ctx.arc(128, 128, 36, Math.PI - 0.5, Math.PI + 0.5);
    ctx.stroke();
    ctx.globalAlpha = 1;
  } else if (biome === 'industrial') {
    // Riveted steel grating over glowing plasma cooling channels + hazard stripes
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 256);
    // Glowing cooling channel strips
    ctx.fillStyle = '#090d14';
    ctx.fillRect(108, 0, 40, 256);
    ctx.fillStyle = bp.accent;
    ctx.globalAlpha = 0.25;
    ctx.fillRect(122, 0, 12, 256);
    ctx.globalAlpha = 1;
    // Grating cross-ribs
    ctx.strokeStyle = seam;
    ctx.lineWidth = 3;
    for (let y = 16; y < 256; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
    // Side industrial plates + hazard notches
    for (const px of [12, 162]) {
      ctx.fillStyle = panel;
      ctx.fillRect(px, 12, 82, 232);
      ctx.strokeStyle = seam;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(px, 12, 82, 232);
      ctx.fillStyle = bp.accent;
      ctx.globalAlpha = 0.42;
      for (let hy = 24; hy < 236; hy += 48) {
        ctx.fillRect(px + 6, hy, 10, 18);
      }
      ctx.globalAlpha = 1;
    }
  } else if (biome === 'desert') {
    // Wind-carved sandstone mesa terraces, ridges & ancient buried ribs
    for (let i = 0; i < 10; i++) {
      const cx = rand() * 256;
      const cy = rand() * 256;
      ctx.fillStyle = panel;
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 34 + rand() * 34, 14 + rand() * 14, -0.22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Wind ripples
    ctx.strokeStyle = seam;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 2.6;
    for (let y = 36; y < 256; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(64, y - 16, 192, y + 16, 256, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // Scattered canyon pebbles
    ctx.fillStyle = seam;
    for (let i = 0; i < 14; i++) {
      ctx.beginPath();
      ctx.arc(rand() * 246 + 5, rand() * 246 + 5, 2 + rand() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // restricted: Obsidian monolith circuit floor with glowing geometric rune rings
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = seam;
    ctx.lineWidth = 3;
    ctx.strokeRect(2, 2, 252, 252);
    ctx.fillStyle = panel;
    ctx.beginPath();
    ctx.moveTo(128, 18);
    ctx.lineTo(238, 128);
    ctx.lineTo(128, 238);
    ctx.lineTo(18, 128);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = bp.accent;
    ctx.globalAlpha = 0.34;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(128, 128, 52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = bp.subAccent;
    for (const [nx, ny] of [[128, 42], [214, 128], [128, 214], [42, 128]]) {
      ctx.beginPath();
      ctx.arc(nx, ny, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Distinct seasonal weather/terrain details layered cleanly on top
  if (season === 'spring') {
    for (let i = 0; i < 14; i++) {
      const fx = 14 + rand() * 228;
      const fy = 14 + rand() * 228;
      ctx.fillStyle = 'rgba(16, 185, 129, 0.30)';
      ctx.beginPath();
      ctx.ellipse(fx, fy, 11 + rand() * 12, 7 + rand() * 8, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(fx - 3, fy + 3);
      ctx.lineTo(fx - 5, fy - 4);
      ctx.moveTo(fx + 2, fy + 3);
      ctx.lineTo(fx + 5, fy - 5);
      ctx.stroke();
      if (i % 2 === 0) {
        ctx.fillStyle = i % 4 === 0 ? '#f472b6' : '#67e8f9';
        ctx.beginPath();
        ctx.arc(fx, fy - 3, 3.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (season === 'summer') {
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.5;
    for (let i = 0; i < 8; i++) {
      const sx = 18 + rand() * 210;
      const sy = 18 + rand() * 210;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 14, sy + 10);
      ctx.lineTo(sx + 25, sy + 4);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (season === 'autumn') {
    const leafColors = ['#f97316', '#ef4444', '#fbbf24', '#ea580c'];
    for (let i = 0; i < 24; i++) {
      const lx = 10 + rand() * 236;
      const ly = 10 + rand() * 236;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rand() * Math.PI * 2);
      ctx.fillStyle = leafColors[i % leafColors.length];
      ctx.strokeStyle = '#290f04';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.5, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  } else if (season === 'winter_snow') {
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(248, 250, 252, 0.72)' : 'rgba(226, 232, 240, 0.56)';
      ctx.beginPath();
      ctx.ellipse(rand() * 256, rand() * 256, 26 + rand() * 24, 14 + rand() * 14, -0.25, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 16; i++) {
      ctx.beginPath();
      ctx.arc(rand() * 256, rand() * 256, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (season === 'heavy_rain') {
    for (let i = 0; i < 5; i++) {
      const px = 28 + rand() * 200;
      const py = 28 + rand() * 200;
      const rw = 24 + rand() * 18;
      const rh = 13 + rand() * 10;
      ctx.fillStyle = 'rgba(12, 74, 110, 0.54)';
      ctx.strokeStyle = '#07101f';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(px, py, rw, rh, 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.58)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(px, py, rw * 0.6, rh * 0.6, 0.15, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else {
    for (let i = 0; i < 10; i++) {
      const fx = 18 + rand() * 220;
      const fy = 18 + rand() * 220;
      ctx.fillStyle = 'rgba(45, 212, 191, 0.25)';
      ctx.beginPath();
      ctx.arc(fx, fy, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#99f6e4';
      ctx.beginPath();
      ctx.arc(fx, fy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawSeasonalObstacle(
  ctx: CanvasRenderingContext2D,
  kind: Exclude<ObstacleKind, 'building_solid'>,
  season: SeasonEnvironmentType,
  w: number,
  h: number
) {
  const ink = '#07101f';
  const sx = w / OBSTACLE_BASE_DIMS[kind][0];
  const sy = h / OBSTACLE_BASE_DIMS[kind][1];
  ctx.save();
  ctx.scale(sx, sy);

  if (kind === 'tree') {
    const cx = 64;
    const cy = 64;
    // Contact shadow + gnarled roots peeking beneath canopy
    ctx.fillStyle = 'rgba(5, 10, 20, 0.45)';
    ctx.beginPath();
    ctx.ellipse(cx + 4, cy + 9, 48, 44, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#3f2e21';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    for (let r = 0; r < 5; r++) {
      const a = (r * Math.PI * 2) / 5 + 0.3;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * 44, cy + Math.sin(a) * 44);
      ctx.stroke();
    }

    if (season === 'winter_snow') {
      ctx.fillStyle = '#0f3f3c';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      for (let i = 0; i < 18; i++) {
        const ang = (i / 18) * Math.PI * 2;
        const r = i % 2 === 0 ? 54 : 34;
        const px = cx + Math.cos(ang) * r;
        const py = cy + Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let i = 0; i < 14; i++) {
        const ang = (i / 14) * Math.PI * 2;
        const r = i % 2 === 0 ? 39 : 22;
        const px = cx + Math.cos(ang) * r;
        const py = cy - 2 + Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#7dd3fc';
      ctx.beginPath();
      ctx.arc(cx, cy - 2, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    const pal =
      season === 'spring'
        ? { outer: '#0f766e', lobe1: '#14b8a6', lobe2: '#2dd4bf', core: '#f472b6', dot: '#fbcfe8' }
        : season === 'summer'
          ? { outer: '#166534', lobe1: '#22c55e', lobe2: '#84cc16', core: '#eab308', dot: '#fef08a' }
          : season === 'autumn'
            ? { outer: '#9a3412', lobe1: '#ea580c', lobe2: '#f97316', core: '#fbbf24', dot: '#fde68a' }
            : season === 'heavy_rain'
              ? { outer: '#0f172a', lobe1: '#155e75', lobe2: '#0891b2', core: '#38bdf8', dot: '#bae6fd' }
              : { outer: '#1e1b4b', lobe1: '#312e81', lobe2: '#4c1d95', core: '#2dd4bf', dot: '#ccfbf1' };

    // Multi-tiered jagged foliage crown
    ctx.fillStyle = pal.outer;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    for (const [lx, ly, lr, col] of [
      [cx - 20, cy - 16, 26, pal.lobe1],
      [cx + 19, cy - 13, 25, pal.lobe2],
      [cx - 3, cy + 18, 27, pal.lobe1],
      [cx + 14, cy + 15, 19, pal.lobe2],
    ] as const) {
      ctx.fillStyle = col;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(lx, ly, lr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = pal.core;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    for (const [dx, dy, dr] of [
      [cx - 22, cy - 18, 5],
      [cx + 22, cy - 14, 4.5],
      [cx + 4, cy + 22, 4.5],
      [cx - 4, cy - 4, 4],
    ]) {
      ctx.fillStyle = pal.dot;
      ctx.beginPath();
      ctx.arc(dx, dy, dr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (kind === 'rock') {
    const base =
      season === 'winter_snow'
        ? '#475569'
        : season === 'autumn'
          ? '#57534e'
          : season === 'summer'
            ? '#78350f'
            : '#334155';
    const crystal =
      season === 'spring'
        ? '#34d399'
        : season === 'summer'
          ? '#fbbf24'
          : season === 'autumn'
            ? '#fb923c'
            : season === 'winter_snow'
              ? '#7dd3fc'
              : season === 'heavy_rain'
                ? '#38bdf8'
                : '#5eead4';

    // Stepped rock strata shadow & base
    ctx.fillStyle = 'rgba(5, 10, 20, 0.42)';
    ctx.beginPath();
    ctx.ellipse(50, 56, 38, 34, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = base;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(16, 62);
    ctx.lineTo(12, 34);
    ctx.lineTo(38, 12);
    ctx.lineTo(74, 16);
    ctx.lineTo(86, 48);
    ctx.lineTo(72, 82);
    ctx.lineTo(32, 84);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Faceted ridge highlight
    ctx.fillStyle = mixHex(base, '#ffffff', 0.22);
    ctx.beginPath();
    ctx.moveTo(24, 42);
    ctx.lineTo(40, 20);
    ctx.lineTo(66, 24);
    ctx.lineTo(54, 54);
    ctx.lineTo(28, 56);
    ctx.closePath();
    ctx.fill();

    // Twin protruding crystalline spires
    ctx.fillStyle = crystal;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(56, 30);
    ctx.lineTo(78, 16);
    ctx.lineTo(73, 46);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(42, 62);
    ctx.lineTo(62, 54);
    ctx.lineTo(60, 76);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (season === 'winter_snow') {
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.ellipse(44, 26, 20, 9, -0.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (season === 'autumn') {
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.ellipse(26, 66, 8, 4.5, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  const trim =
    season === 'spring'
      ? '#34d399'
      : season === 'summer'
        ? '#fbbf24'
        : season === 'autumn'
          ? '#fb923c'
          : season === 'winter_snow'
            ? '#7dd3fc'
            : season === 'heavy_rain'
              ? '#38bdf8'
              : '#5eead4';

  if (kind === 'barrier') {
    // Angled armored energy barricade with emitter pylons
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(6, 12, 116, 40, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#334155';
    ctx.fillRect(14, 18, 100, 14);
    ctx.fillStyle = trim;
    ctx.fillRect(20, 22, 88, 6);
    // Hazard emitter caps
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(12, 36, 18, 8);
    ctx.fillRect(98, 36, 18, 8);
  } else if (kind === 'ruin_wall') {
    // Ancient monolith masonry wall with glowing rune glyphs
    ctx.fillStyle = '#1e1b4b';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(6, 12, 116, 40, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#312e81';
    ctx.fillRect(12, 18, 46, 28);
    ctx.fillRect(64, 18, 52, 28);
    ctx.strokeStyle = trim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(22, 32);
    ctx.lineTo(48, 32);
    ctx.moveTo(78, 25);
    ctx.lineTo(104, 25);
    ctx.moveTo(84, 38);
    ctx.lineTo(98, 38);
    ctx.stroke();
  } else if (kind === 'tank') {
    // Armored siege vehicle hull with tread pods & rotating turret dome
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(16, 14, 112, 84, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(10, 10, 124, 22, 8);
    ctx.roundRect(10, 80, 124, 22, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(72, 56, 25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.roundRect(72, 49, 58, 14, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.arc(72, 56, 9, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'crate') {
    ctx.fillStyle = '#1d4ed8';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(10, 10, 60, 60, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(18, 18, 44, 44);
    ctx.strokeStyle = trim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(18, 18);
    ctx.lineTo(62, 62);
    ctx.moveTo(62, 18);
    ctx.lineTo(18, 62);
    ctx.stroke();
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.arc(40, 40, 7.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // warehouse depot
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(10, 12, 124, 88, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#334155';
    ctx.fillRect(20, 22, 104, 68);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(20, 44);
    ctx.lineTo(124, 44);
    ctx.moveTo(20, 68);
    ctx.lineTo(124, 68);
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(52, 34, 40, 44);
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.arc(72, 56, 10, 0, Math.PI * 2);
    ctx.fill();
  }

  const bw = OBSTACLE_BASE_DIMS[kind][0];
  const bh = OBSTACLE_BASE_DIMS[kind][1];
  if (season === 'winter_snow') {
    ctx.fillStyle = 'rgba(248, 250, 252, 0.88)';
    ctx.beginPath();
    ctx.ellipse(bw * 0.48, bh * 0.28, bw * 0.34, Math.max(8, bh * 0.14), -0.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (season === 'spring') {
    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.arc(bw * 0.24, bh * 0.72, 6, 0, Math.PI * 2);
    ctx.arc(bw * 0.76, bh * 0.3, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f472b6';
    ctx.beginPath();
    ctx.arc(bw * 0.26, bh * 0.71, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (season === 'autumn') {
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.ellipse(bw * 0.25, bh * 0.74, 7, 4, 0.4, 0, Math.PI * 2);
    ctx.ellipse(bw * 0.78, bh * 0.72, 6, 3.5, -0.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (season === 'heavy_rain') {
    ctx.fillStyle = 'rgba(186, 230, 253, 0.24)';
    ctx.beginPath();
    ctx.ellipse(bw * 0.42, bh * 0.35, bw * 0.26, bh * 0.08, -0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (season === 'dense_fog') {
    ctx.fillStyle = 'rgba(94, 234, 212, 0.22)';
    ctx.beginPath();
    ctx.arc(bw * 0.28, bh * 0.68, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSeasonalBuilding(
  ctx: CanvasRenderingContext2D,
  doorState: BuildingDoorVisualState,
  season: SeasonEnvironmentType
) {
  const ink = '#07101f';
  const domeGlow =
    season === 'spring'
      ? '#34d399'
      : season === 'summer'
        ? '#fbbf24'
        : season === 'autumn'
          ? '#fb923c'
          : season === 'winter_snow'
            ? '#7dd3fc'
            : season === 'heavy_rain'
              ? '#38bdf8'
              : '#5eead4';

  ctx.save();
  ctx.scale(240 / 192, 200 / 160);

  // Exterior fortified terrace apron
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(8, 8, 176, 138, 18);
  ctx.fill();
  ctx.stroke();

  // Main upper deck armored shell
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.roundRect(14, 12, 164, 130, 16);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#27364f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(26, 22, 140, 106, 10);
  ctx.fill();
  ctx.stroke();

  // Twin side cryo-reactor cooling vents
  for (const vx of [34, 136]) {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(vx, 32, 22, 76, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = domeGlow;
    ctx.globalAlpha = 0.78;
    ctx.fillRect(vx + 5, 40, 12, 60);
    ctx.globalAlpha = 1;
  }

  // Helipad landing markings + comms dish ring
  ctx.strokeStyle = domeGlow;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(96, 70, 44, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Central octagonal shield dome
  ctx.fillStyle = '#1d4ed8';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(96, 70, 33, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = domeGlow;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(96, 70, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ecfeff';
  ctx.beginPath();
  ctx.arc(91, 64, 7, 0, Math.PI * 2);
  ctx.fill();

  // Corner rooftop comm pylons
  for (const [px, py] of [[28, 24], [164, 24], [28, 122], [164, 122]]) {
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = domeGlow;
    ctx.beginPath();
    ctx.arc(px, py, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Seasonal weathering on outpost roof
  if (season === 'winter_snow') {
    ctx.fillStyle = 'rgba(248, 250, 252, 0.9)';
    ctx.beginPath();
    ctx.ellipse(52, 26, 30, 10, -0.1, 0, Math.PI * 2);
    ctx.ellipse(142, 28, 26, 9, 0.1, 0, Math.PI * 2);
    ctx.ellipse(96, 56, 22, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (season === 'spring') {
    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.arc(32, 114, 9, 0, Math.PI * 2);
    ctx.arc(160, 114, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f472b6';
    ctx.beginPath();
    ctx.arc(30, 112, 4, 0, Math.PI * 2);
    ctx.arc(162, 112, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (season === 'autumn') {
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.ellipse(36, 114, 10, 5, 0.3, 0, Math.PI * 2);
    ctx.ellipse(154, 34, 9, 4.5, -0.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (season === 'heavy_rain') {
    ctx.fillStyle = 'rgba(186, 230, 253, 0.25)';
    ctx.beginPath();
    ctx.ellipse(84, 38, 42, 10, -0.15, 0, Math.PI * 2);
    ctx.fill();
  }

  // Articulated South Airlock Doors
  if (doorState === 'closed') {
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(62, 132, 68, 22, 4);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(96, 132);
    ctx.lineTo(96, 154);
    ctx.stroke();
  } else if (doorState === 'half') {
    ctx.fillStyle = '#091326';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(62, 132, 68, 22, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#475569';
    ctx.fillRect(62, 132, 19, 22);
    ctx.fillRect(111, 132, 19, 22);
    ctx.fillStyle = 'rgba(34,211,238,0.8)';
    ctx.fillRect(83, 134, 26, 18);
  } else {
    ctx.fillStyle = '#062e3a';
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(62, 132, 68, 22, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(103, 232, 249, 0.85)';
    ctx.fillRect(68, 136, 56, 14);
  }

  ctx.restore();
}

const OBSTACLE_BASE_DIMS: Record<Exclude<ObstacleKind, 'building_solid'>, [number, number]> = {
  tree: [128, 128],
  barrier: [128, 64],
  ruin_wall: [128, 64],
  tank: [144, 112],
  rock: [96, 96],
  crate: [80, 80],
  warehouse: [144, 112],
};

const OBSTACLE_DIMS: Record<Exclude<ObstacleKind, 'building_solid'>, [number, number]> = {
  tree: [160, 160],
  barrier: [160, 80],
  ruin_wall: [160, 80],
  tank: [176, 136],
  rock: [128, 128],
  crate: [100, 100],
  warehouse: [176, 136],
};

/**
 * Lazily renders crisp, genuinely distinct seasonal artwork for the active biome + season.
 * Guarded against test/non-WebGL environments with missing Scene textures.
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
      drawGroundTile(c.getContext(), biome, season);
      c.refresh();
    }
  }

  (Object.keys(OBSTACLE_DIMS) as Array<Exclude<ObstacleKind, 'building_solid'>>).forEach((kind) => {
    const obsKey = getSeasonalObstacleKey(kind, season);
    if (!texManager.exists(obsKey)) {
      const [w, h] = OBSTACLE_DIMS[kind];
      const c = scene.textures.createCanvas(obsKey, w, h);
      if (c) {
        drawSeasonalObstacle(c.getContext(), kind, season, w, h);
        c.refresh();
      }
    }
  });

  (['closed', 'half', 'open'] as const).forEach((doorState) => {
    const bKey = getSeasonalBuildingKey(doorState, season);
    if (!texManager.exists(bKey)) {
      const c = scene.textures.createCanvas(bKey, 240, 200);
      if (c) {
        drawSeasonalBuilding(c.getContext(), doorState, season);
        c.refresh();
      }
    }
  });
}
