import Phaser from 'phaser';
import { ObstacleKind, SeasonEnvironmentType } from '../../types/game';

function seededRand(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 100000) / 100000;
  };
}

function drawPolygonPath(ctx: CanvasRenderingContext2D, pts: Array<[number, number]>) {
  if (pts.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.closePath();
}

function jitterPolygon(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  vertices: number,
  rand: () => number,
  jaggedness = 0.28
): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < vertices; i++) {
    const a = (i / vertices) * Math.PI * 2;
    const radScale = 1 - jaggedness * 0.5 + rand() * jaggedness;
    pts.push([cx + Math.cos(a) * rx * radScale, cy + Math.sin(a) * ry * radScale]);
  }
  return pts;
}

/**
 * Generates seamless dark semi-realistic forest ground tile (256x256):
 * layered damp soil, humus, moss flecks, pine needles, roots, and micro-pebbles.
 */
export function drawRealisticForestGroundTile(ctx: CanvasRenderingContext2D, seed = 4201) {
  const w = 256;
  const h = 256;
  const rand = seededRand(seed);

  // Deep forest loam gradient base
  const baseGrad = ctx.createLinearGradient(0, 0, w, h);
  baseGrad.addColorStop(0, '#161c15');
  baseGrad.addColorStop(0.5, '#192017');
  baseGrad.addColorStop(1, '#141913');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // Seamless wrapping soft soil/moss patches (draw 3x3 wrap for edge continuity)
  const wrapDraw = (x: number, y: number, fn: (ox: number, oy: number) => void) => {
    for (const dx of [-w, 0, w]) {
      for (const dy of [-h, 0, h]) {
        const px = x + dx;
        const py = y + dy;
        if (px > -70 && px < w + 70 && py > -70 && py < h + 70) {
          fn(px, py);
        }
      }
    }
  };

  for (let i = 0; i < 28; i++) {
    const px = rand() * w;
    const py = rand() * h;
    const rx = 18 + rand() * 34;
    const ry = 14 + rand() * 28;
    const rot = rand() * Math.PI;
    const col =
      i % 3 === 0
        ? 'rgba(30, 44, 24, 0.34)'
        : i % 3 === 1
          ? 'rgba(26, 22, 16, 0.32)'
          : 'rgba(18, 28, 19, 0.36)';
    wrapDraw(px, py, (ox, oy) => {
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(rot);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  // Subtle creeping subterranean roots across forest floor
  ctx.strokeStyle = 'rgba(24, 18, 13, 0.45)';
  ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const sx = rand() * w;
    const sy = rand() * h;
    const ang = rand() * Math.PI * 2;
    const len = 24 + rand() * 38;
    ctx.lineWidth = 1.6 + rand() * 1.4;
    wrapDraw(sx, sy, (ox, oy) => {
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.quadraticCurveTo(
        ox + Math.cos(ang + 0.35) * len * 0.5,
        oy + Math.sin(ang + 0.35) * len * 0.5,
        ox + Math.cos(ang) * len,
        oy + Math.sin(ang) * len
      );
      ctx.stroke();
    });
  }

  // Natural moss flecks, fallen needles, dead leaves, and grit
  for (let i = 0; i < 160; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const roll = rand();
    if (roll < 0.38) {
      // Pine needles / dark grass blades
      const ang = rand() * Math.PI * 2;
      const len = 3 + rand() * 4.5;
      ctx.strokeStyle = rand() < 0.5 ? 'rgba(64, 86, 46, 0.38)' : 'rgba(92, 68, 38, 0.34)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      ctx.stroke();
    } else if (roll < 0.72) {
      // Moss & damp dirt speckles
      ctx.fillStyle = rand() < 0.5 ? 'rgba(42, 62, 34, 0.32)' : 'rgba(12, 15, 11, 0.42)';
      ctx.beginPath();
      ctx.arc(x, y, 0.9 + rand() * 1.6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Micro gravel / dry leaf bits
      ctx.fillStyle = rand() < 0.45 ? 'rgba(104, 72, 42, 0.28)' : 'rgba(72, 78, 70, 0.25)';
      ctx.fillRect(x, y, 1.5 + rand() * 2, 1.2 + rand() * 1.5);
    }
  }
}

/**
 * Multi-species realistic top-down trees (4 distinct species & irregular silhouettes).
 */
export function drawForestTreeVariant(
  ctx: CanvasRenderingContext2D,
  variant: number,
  w: number,
  h: number
) {
  const rand = seededRand(8101 + variant * 791);
  const cx = w * 0.5;
  const cy = h * 0.5;
  ctx.clearRect(0, 0, w, h);

  // Soft elliptical ambient ground shadow (offset SE for crisp top-left directional sun/moonlight)
  const sh = ctx.createRadialGradient(cx + 10, cy + 12, 8, cx + 10, cy + 12, w * 0.45);
  sh.addColorStop(0, 'rgba(3, 5, 4, 0.72)');
  sh.addColorStop(0.6, 'rgba(3, 5, 4, 0.34)');
  sh.addColorStop(1, 'rgba(3, 5, 4, 0)');
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.ellipse(cx + 10, cy + 12, w * 0.44, h * 0.41, 0.2, 0, Math.PI * 2);
  ctx.fill();

  // Exposed surface roots & gnarly base trunk
  ctx.strokeStyle = '#241a12';
  ctx.lineCap = 'round';
  const rootCount = variant === 3 ? 6 : 5;
  for (let i = 0; i < rootCount; i++) {
    const a = (i / rootCount) * Math.PI * 2 + rand() * 0.4;
    const rLen = 22 + rand() * 18;
    ctx.lineWidth = 4.2 + rand() * 2.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.quadraticCurveTo(
      cx + Math.cos(a + 0.25) * rLen * 0.55,
      cy + Math.sin(a + 0.25) * rLen * 0.55,
      cx + Math.cos(a) * rLen,
      cy + Math.sin(a) * rLen
    );
    ctx.stroke();
  }

  // Central dark bark trunk
  const trunkR = variant === 1 ? 15 : variant === 3 ? 16 : 12;
  const tg = ctx.createRadialGradient(cx - 3, cy - 3, 2, cx, cy, trunkR);
  tg.addColorStop(0, '#463526');
  tg.addColorStop(1, '#1e1610');
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.arc(cx, cy, trunkR, 0, Math.PI * 2);
  ctx.fill();

  if (variant === 0) {
    // Species 0: Layered Conifer / Pine — radial starburst needles & tiered boughs
    const tiers = [
      { r: w * 0.39, col: '#182b1c', hi: '#29442c', branches: 13 },
      { r: w * 0.31, col: '#1f3622', hi: '#345736', branches: 11 },
      { r: w * 0.21, col: '#27432a', hi: '#416b41', branches: 9 },
    ];
    for (const tier of tiers) {
      for (let i = 0; i < tier.branches; i++) {
        const a = (i / tier.branches) * Math.PI * 2 + rand() * 0.35;
        const len = tier.r * (0.78 + rand() * 0.3);
        const bx = cx + Math.cos(a) * len * 0.42;
        const by = cy + Math.sin(a) * len * 0.42;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(a);
        const bg = ctx.createLinearGradient(-len * 0.2, 0, len * 0.65, 0);
        bg.addColorStop(0, '#0f1c12');
        bg.addColorStop(0.5, tier.col);
        bg.addColorStop(1, tier.hi);
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.moveTo(-6, -9);
        ctx.lineTo(len * 0.68, -2.5);
        ctx.lineTo(len * 0.76, 0);
        ctx.lineTo(len * 0.68, 2.5);
        ctx.lineTo(-6, 9);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
    // Crown apex needles
    ctx.fillStyle = '#3c633b';
    ctx.beginPath();
    ctx.arc(cx - 2, cy - 2, 11, 0, Math.PI * 2);
    ctx.fill();
  } else if (variant === 1) {
    // Species 1: Broad Asymmetric Ancient Hardwood — multi-lobed organic leaf clusters
    const lobes = [
      { ox: -18, oy: -12, r: 34, c0: '#162619', c1: '#2d4b2d' },
      { ox: 18, oy: -16, r: 30, c0: '#142217', c1: '#284528' },
      { ox: -14, oy: 18, r: 31, c0: '#111d13', c1: '#233c23' },
      { ox: 19, oy: 15, r: 28, c0: '#101b12', c1: '#1e351e' },
      { ox: -2, oy: -4, r: 30, c0: '#1c301e', c1: '#3a5e36' },
    ];
    for (const lobe of lobes) {
      const pts = jitterPolygon(cx + lobe.ox, cy + lobe.oy, lobe.r, lobe.r * 0.92, 11, rand, 0.34);
      const lg = ctx.createRadialGradient(cx + lobe.ox - 7, cy + lobe.oy - 7, 3, cx + lobe.ox, cy + lobe.oy, lobe.r);
      lg.addColorStop(0, lobe.c1);
      lg.addColorStop(0.7, lobe.c0);
      lg.addColorStop(1, '#0c150e');
      ctx.fillStyle = lg;
      drawPolygonPath(ctx, pts);
      ctx.fill();
    }
    // Dappled individual leaf highlights
    for (let i = 0; i < 42; i++) {
      const a = rand() * Math.PI * 2;
      const d = rand() * w * 0.32;
      const lx = cx + Math.cos(a) * d;
      const ly = cy + Math.sin(a) * d;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(92, 134, 72, 0.35)' : 'rgba(52, 84, 46, 0.42)';
      ctx.beginPath();
      ctx.ellipse(lx, ly, 4 + rand() * 4, 2.5 + rand() * 2.5, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (variant === 2) {
    // Species 2: Multi-stem Olive/Sage Thicket Canopy — mossy muted teal-olive foliage
    const clusters = [
      { ox: -16, oy: -8, r: 26, hi: '#3a5943' },
      { ox: 15, oy: -14, r: 23, hi: '#334f3c' },
      { ox: 4, oy: 16, r: 25, hi: '#2b4534' },
      { ox: -10, oy: -18, r: 19, hi: '#456a4e' },
    ];
    for (const cl of clusters) {
      const pts = jitterPolygon(cx + cl.ox, cy + cl.oy, cl.r, cl.r, 9, rand, 0.38);
      const cg = ctx.createRadialGradient(cx + cl.ox - 6, cy + cl.oy - 6, 2, cx + cl.ox, cy + cl.oy, cl.r);
      cg.addColorStop(0, cl.hi);
      cg.addColorStop(1, '#132018');
      ctx.fillStyle = cg;
      drawPolygonPath(ctx, pts);
      ctx.fill();
    }
    // Subtle dark bark glimpse & lichen flecks
    ctx.fillStyle = 'rgba(134, 152, 108, 0.25)';
    for (let i = 0; i < 24; i++) {
      const lx = cx + (rand() - 0.5) * 68;
      const ly = cy + (rand() - 0.5) * 68;
      ctx.beginPath();
      ctx.arc(lx, ly, 1.5 + rand() * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Species 3: Battle-Scarred Veteran Tree — half-shattered dead limbs + clinging dark moss canopy
    // Exposed splintered branches
    ctx.strokeStyle = '#3b2c20';
    ctx.lineCap = 'round';
    for (const [bx, by, lw] of [
      [34, -22, 5.5],
      [-32, 18, 5],
      [26, 28, 4.2],
      [-18, -32, 4.8],
    ]) {
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + bx, cy + by);
      ctx.stroke();
    }
    // Surviving partial dark-mossy foliage on West/North side
    for (const [ox, oy, r] of [
      [-18, -12, 26],
      [-8, 12, 22],
      [8, -16, 18],
    ]) {
      const pts = jitterPolygon(cx + ox, cy + oy, r, r * 0.9, 9, rand, 0.36);
      const g = ctx.createRadialGradient(cx + ox - 5, cy + oy - 5, 2, cx + ox, cy + oy, r);
      g.addColorStop(0, '#374d2e');
      g.addColorStop(1, '#141e13');
      ctx.fillStyle = g;
      drawPolygonPath(ctx, pts);
      ctx.fill();
    }
    // Splintered pale wood core tip
    ctx.fillStyle = '#6e563f';
    ctx.beginPath();
    ctx.arc(cx + 34, cy - 22, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Multi-variant realistic mossy forest boulders (4 distinct irregular rock formations).
 */
export function drawForestRockVariant(
  ctx: CanvasRenderingContext2D,
  variant: number,
  w: number,
  h: number
) {
  const rand = seededRand(9203 + variant * 577);
  const cx = w * 0.5;
  const cy = h * 0.5;
  ctx.clearRect(0, 0, w, h);

  // Contact shadow
  const sh = ctx.createRadialGradient(cx + 8, cy + 9, 4, cx + 8, cy + 9, w * 0.42);
  sh.addColorStop(0, 'rgba(3, 5, 6, 0.72)');
  sh.addColorStop(1, 'rgba(3, 5, 6, 0)');
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.ellipse(cx + 8, cy + 9, w * 0.4, h * 0.34, 0.15, 0, Math.PI * 2);
  ctx.fill();

  const drawRockMass = (rxCenter: number, ryCenter: number, rx: number, ry: number, shadeShift: number) => {
    const pts = jitterPolygon(rxCenter, ryCenter, rx, ry, 10, rand, 0.34);
    const rg = ctx.createLinearGradient(rxCenter - rx, ryCenter - ry, rxCenter + rx, ryCenter + ry);
    rg.addColorStop(0, shadeShift > 0 ? '#686b6e' : '#575a5e');
    rg.addColorStop(0.45, '#3d4145');
    rg.addColorStop(1, '#1f2226');
    ctx.fillStyle = rg;
    drawPolygonPath(ctx, pts);
    ctx.fill();

    // Faceted sunlit top ridge
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(182, 190, 196, 0.14)';
    ctx.beginPath();
    ctx.ellipse(rxCenter - rx * 0.25, ryCenter - ry * 0.28, rx * 0.6, ry * 0.45, -0.35, 0, Math.PI * 2);
    ctx.fill();

    // Sharp geologic crack fissures
    ctx.strokeStyle = 'rgba(12, 14, 16, 0.72)';
    ctx.lineWidth = 1.5;
    for (let c = 0; c < 3; c++) {
      const sx = rxCenter + (rand() - 0.5) * rx * 0.7;
      const sy = ryCenter + (rand() - 0.5) * ry * 0.7;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (rand() - 0.5) * 26, sy + (rand() - 0.5) * 22);
      ctx.lineTo(sx + (rand() - 0.5) * 36, sy + (rand() - 0.5) * 30);
      ctx.stroke();
    }

    // Natural damp moss creeping across north/west crevices
    const mossCount = 3 + (variant % 3);
    for (let m = 0; m < mossCount; m++) {
      const mx = rxCenter - rx * 0.35 + rand() * rx * 0.75;
      const my = ryCenter - ry * 0.4 + rand() * ry * 0.65;
      ctx.fillStyle = m % 2 === 0 ? 'rgba(48, 74, 38, 0.68)' : 'rgba(68, 94, 48, 0.55)';
      ctx.beginPath();
      ctx.ellipse(mx, my, 6 + rand() * 9, 4 + rand() * 6, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  if (variant === 0) {
    drawRockMass(cx - 4, cy + 2, w * 0.33, h * 0.29, 1);
    drawRockMass(cx + 20, cy + 14, w * 0.16, h * 0.14, 0);
  } else if (variant === 1) {
    drawRockMass(cx - 12, cy - 6, w * 0.26, h * 0.24, 1);
    drawRockMass(cx + 14, cy + 8, w * 0.24, h * 0.22, 0);
  } else if (variant === 2) {
    // Jagged angular slate outcrop
    drawRockMass(cx, cy, w * 0.35, h * 0.25, 1);
    drawRockMass(cx - 16, cy + 14, w * 0.14, h * 0.11, 0);
    drawRockMass(cx + 22, cy - 12, w * 0.12, h * 0.1, 0);
  } else {
    // Moss-heavy weathered boulder trio
    drawRockMass(cx, cy + 3, w * 0.3, h * 0.3, 1);
    drawRockMass(cx - 22, cy - 10, w * 0.15, h * 0.14, 0);
    drawRockMass(cx + 18, cy - 15, w * 0.13, h * 0.12, 1);
  }
}

/**
 * Completely redesigned asymmetrical, partially collapsed military sci-fi ruins (zero rectangles!).
 * 5 distinct irregular architectural ruin archetypes with rebar, concrete cracks, rubble & moss.
 */
export function drawAsymmetricalRuinWall(
  ctx: CanvasRenderingContext2D,
  variant: number,
  w: number,
  h: number
) {
  const rand = seededRand(5507 + variant * 937);
  ctx.clearRect(0, 0, w, h);

  // Irregular collapsed rubble shadow footprint
  const cx = w * 0.5;
  const cy = h * 0.5;
  const sh = ctx.createRadialGradient(cx + 6, cy + 8, 12, cx + 6, cy + 8, w * 0.48);
  sh.addColorStop(0, 'rgba(2, 4, 6, 0.72)');
  sh.addColorStop(0.65, 'rgba(2, 4, 6, 0.32)');
  sh.addColorStop(1, 'rgba(2, 4, 6, 0)');
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.ellipse(cx + 6, cy + 8, w * 0.46, h * 0.42, -0.15, 0, Math.PI * 2);
  ctx.fill();

  // Helper: fractured jagged concrete slab with cracks, bevel lighting, and exposed rebar
  const drawConcreteShard = (pts: Array<[number, number]>, thickShadow = true) => {
    if (thickShadow) {
      ctx.fillStyle = 'rgba(4, 6, 8, 0.6)';
      drawPolygonPath(
        ctx,
        pts.map(([x, y]) => [x + 5, y + 6])
      );
      ctx.fill();
    }
    const g = ctx.createLinearGradient(16, 12, w - 16, h - 12);
    g.addColorStop(0, '#5a6068');
    g.addColorStop(0.5, '#3f444c');
    g.addColorStop(1, '#252930');
    ctx.fillStyle = g;
    drawPolygonPath(ctx, pts);
    ctx.fill();

    ctx.save();
    ctx.clip();
    // Weathered concrete mottling & scorch marks
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(18, 22, 26, 0.3)' : 'rgba(130, 138, 146, 0.14)';
      ctx.beginPath();
      ctx.arc(rand() * w, rand() * h, 4 + rand() * 14, 0, Math.PI * 2);
      ctx.fill();
    }
    // Deep structural fracture lines
    ctx.strokeStyle = 'rgba(10, 12, 16, 0.8)';
    ctx.lineWidth = 1.4;
    for (let c = 0; c < 4; c++) {
      const sx = 24 + rand() * (w - 48);
      const sy = 20 + rand() * (h - 40);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (rand() - 0.5) * 28, sy + (rand() - 0.5) * 22);
      ctx.lineTo(sx + (rand() - 0.5) * 38, sy + (rand() - 0.5) * 30);
      ctx.stroke();
    }
    ctx.restore();

    // Jagged top-left rim highlight
    ctx.strokeStyle = 'rgba(176, 184, 194, 0.34)';
    ctx.lineWidth = 1.3;
    drawPolygonPath(ctx, pts);
    ctx.stroke();
  };

  // Helper: exposed bent rusty rebar rods
  const drawRebar = (x1: number, y1: number, x2: number, y2: number) => {
    ctx.strokeStyle = '#5c311e';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo((x1 + x2) * 0.5 + (rand() - 0.5) * 6, (y1 + y2) * 0.5 + (rand() - 0.5) * 6);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };

  // Helper: scattered rubble fragments & moss tufts
  const drawPerimeterRubbleAndMoss = () => {
    for (let i = 0; i < 16; i++) {
      const rx = 20 + rand() * (w - 40);
      const ry = 18 + rand() * (h - 36);
      const sz = 4 + rand() * 7;
      ctx.fillStyle = i % 3 === 0 ? '#4b5058' : '#2e333a';
      drawPolygonPath(ctx, jitterPolygon(rx, ry, sz, sz * 0.72, 5, rand, 0.45));
      ctx.fill();
    }
    for (let m = 0; m < 7; m++) {
      const mx = 26 + rand() * (w - 52);
      const my = 20 + rand() * (h - 40);
      ctx.fillStyle = m % 2 === 0 ? 'rgba(42, 68, 34, 0.72)' : 'rgba(64, 92, 46, 0.58)';
      ctx.beginPath();
      ctx.ellipse(mx, my, 7 + rand() * 9, 4 + rand() * 5, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  if (variant === 0) {
    // Archetype 0: Jagged L-corner collapsed military outpost wall + rebar + partial roof beam
    drawConcreteShard([
      [22, 34], [64, 22], [116, 28], [148, 42], [134, 62],
      [78, 54], [62, 92], [38, 108], [18, 94], [24, 60],
    ]);
    drawRebar(132, 44, 166, 36);
    drawRebar(128, 54, 162, 58);
    drawRebar(44, 94, 52, 118);
    drawPerimeterRubbleAndMoss();
  } else if (variant === 1) {
    // Archetype 1: Shattered bunker wall + torn angled corrugated metal roof overhang
    drawConcreteShard([
      [18, 58], [52, 32], [128, 28], [168, 52], [156, 86],
      [108, 96], [42, 90], [24, 78],
    ]);
    // Bent dark steel roof sheet remnant
    ctx.save();
    ctx.translate(88, 54);
    ctx.rotate(-0.22);
    const mg = ctx.createLinearGradient(-42, -16, 42, 16);
    mg.addColorStop(0, '#475569');
    mg.addColorStop(0.5, '#3b2d24');
    mg.addColorStop(1, '#1e293b');
    ctx.fillStyle = mg;
    drawPolygonPath(ctx, [
      [-46, -18], [34, -22], [44, 4], [24, 22], [-38, 16],
    ]);
    ctx.fill();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
    ctx.lineWidth = 1.5;
    for (let rib = -32; rib <= 30; rib += 9) {
      ctx.beginPath();
      ctx.moveTo(rib, -17);
      ctx.lineTo(rib - 3, 16);
      ctx.stroke();
    }
    ctx.restore();
    drawRebar(154, 68, 178, 76);
    drawPerimeterRubbleAndMoss();
  } else if (variant === 2) {
    // Archetype 2: Split ruined research facility wall stubs with recessed broken doorway gap
    drawConcreteShard([
      [16, 42], [58, 24], [88, 36], [76, 84], [32, 96], [14, 74],
    ]);
    drawConcreteShard([
      [104, 30], [158, 26], [176, 62], [146, 98], [112, 82],
    ]);
    // Fallen broken steel lintel bridging diagonally
    ctx.strokeStyle = '#47362b';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(72, 48);
    ctx.lineTo(124, 62);
    ctx.stroke();
    drawRebar(78, 42, 108, 34);
    drawRebar(82, 74, 114, 80);
    drawPerimeterRubbleAndMoss();
  } else if (variant === 3) {
    // Archetype 3: Blast-breached watchtower rubble ring + tilted concrete pillar
    drawConcreteShard([
      [26, 26], [94, 18], [156, 38], [170, 78], [126, 108],
      [76, 94], [116, 74], [114, 48], [62, 46], [42, 86], [18, 72],
    ]);
    // Hazard stripe fragment on concrete
    ctx.fillStyle = 'rgba(217, 119, 6, 0.35)';
    ctx.fillRect(54, 30, 22, 6);
    drawRebar(44, 84, 68, 106);
    drawRebar(144, 92, 168, 104);
    drawPerimeterRubbleAndMoss();
  } else {
    // Archetype 4: Asymmetric decayed shelter corner with rusted metal brace & heavy moss
    drawConcreteShard([
      [24, 70], [42, 24], [110, 18], [164, 48], [140, 88],
      [82, 104], [36, 98],
    ]);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(54, 38);
    ctx.lineTo(128, 72);
    ctx.moveTo(128, 34);
    ctx.lineTo(66, 86);
    ctx.stroke();
    drawRebar(154, 52, 180, 44);
    drawPerimeterRubbleAndMoss();
  }
}

/**
 * Generates irregular, overgrown, partially collapsed subterranean bunker/vault ruins
 * (both locked and opened variants) so vaults match the jagged forest ruin style.
 */
export function drawAsymmetricalVaultRuin(
  ctx: CanvasRenderingContext2D,
  variant: number,
  opened: boolean,
  w: number,
  h: number
) {
  const rand = seededRand(6803 + variant * 499 + (opened ? 77 : 0));
  const cx = w * 0.5;
  const cy = h * 0.5;
  ctx.clearRect(0, 0, w, h);

  // Irregular shadow apron
  const sh = ctx.createRadialGradient(cx + 6, cy + 8, 18, cx + 6, cy + 8, w * 0.48);
  sh.addColorStop(0, 'rgba(2, 4, 6, 0.78)');
  sh.addColorStop(1, 'rgba(2, 4, 6, 0)');
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.ellipse(cx + 6, cy + 8, w * 0.46, h * 0.44, 0.1, 0, Math.PI * 2);
  ctx.fill();

  // Outer jagged concrete apron (irregular 12-vertex collapsed foundation)
  const apronPts = jitterPolygon(cx, cy, w * 0.39, h * 0.37, 12, rand, 0.28);
  const ag = ctx.createLinearGradient(0, 0, w, h);
  ag.addColorStop(0, '#4f555e');
  ag.addColorStop(0.55, '#353941');
  ag.addColorStop(1, '#1d2026');
  ctx.fillStyle = ag;
  drawPolygonPath(ctx, apronPts);
  ctx.fill();

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Inner armored blast door frame (tilted / jagged concrete surround)
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((variant - 1) * 0.24);
  if (opened) {
    // Recessed open dark subterranean stairwell / bunker shaft
    const hole = ctx.createRadialGradient(0, 0, 4, 0, 0, 42);
    hole.addColorStop(0, '#020407');
    hole.addColorStop(0.75, '#0b1016');
    hole.addColorStop(1, '#1e293b');
    ctx.fillStyle = hole;
    drawPolygonPath(ctx, [
      [-34, -26], [30, -28], [36, 24], [-28, 28],
    ]);
    ctx.fill();
    // Steps descending inside
    ctx.fillStyle = '#1f2937';
    for (let s = -18; s <= 14; s += 8) {
      ctx.fillRect(-22, s, 44, 4);
    }
    // Subtle emerald status LEDs on opened frame
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.arc(-32, -26, 3, 0, Math.PI * 2);
    ctx.arc(32, 24, 3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Heavy weathered steel blast hatch partially buried under concrete/moss
    const hg = ctx.createLinearGradient(-34, -28, 34, 28);
    hg.addColorStop(0, '#475569');
    hg.addColorStop(0.5, '#334155');
    hg.addColorStop(1, '#1e293b');
    ctx.fillStyle = hg;
    drawPolygonPath(ctx, [
      [-34, -28], [32, -26], [36, 26], [-30, 30],
    ]);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-30, 0);
    ctx.lineTo(32, 0);
    ctx.moveTo(0, -26);
    ctx.lineTo(0, 26);
    ctx.stroke();
    // Amber vault lock indicator light
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Overhanging broken concrete slab + rebar + creeping moss over vault edge
  const overhangPts: Array<[number, number]> = [
    [cx - 54, cy - 42], [cx - 12, cy - 52], [cx + 8, cy - 26], [cx - 24, cy - 18], [cx - 56, cy - 22],
  ];
  ctx.fillStyle = '#474c54';
  drawPolygonPath(ctx, overhangPts);
  ctx.fill();
  ctx.strokeStyle = '#5c311e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx + 2, cy - 34);
  ctx.lineTo(cx + 26, cy - 38);
  ctx.moveTo(cx - 8, cy - 24);
  ctx.lineTo(cx + 14, cy - 16);
  ctx.stroke();

  // Moss patches & perimeter rubble
  for (let i = 0; i < 8; i++) {
    const mx = cx + (rand() - 0.5) * 96;
    const my = cy + (rand() - 0.5) * 92;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(44, 70, 35, 0.72)' : 'rgba(66, 94, 48, 0.56)';
    ctx.beginPath();
    ctx.ellipse(mx, my, 8 + rand() * 9, 4.5 + rand() * 5.5, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Generates non-colliding layered forest floor textures:
 * dirt paths, bushes, ferns, wildflowers, fallen logs, dead leaves, and military debris.
 */
export function ensureForestDetailTextures(scene: Phaser.Scene) {
  const texManager = scene?.textures as (Phaser.Textures.TextureManager & { game?: unknown }) | undefined;
  if (!texManager || !texManager.game) return;

  // 1. Organic worn mud/dirt path segment
  if (!texManager.exists('tex_forest_dirt_node')) {
    const c = scene.textures.createCanvas('tex_forest_dirt_node', 96, 72)!;
    const ctx = c.getContext();
    const rand = seededRand(1101);
    const g = ctx.createRadialGradient(48, 36, 6, 48, 36, 44);
    g.addColorStop(0, 'rgba(68, 52, 36, 0.78)');
    g.addColorStop(0.58, 'rgba(54, 42, 29, 0.45)');
    g.addColorStop(1, 'rgba(38, 30, 22, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(48, 36, 44, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 24; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(92, 74, 52, 0.36)' : 'rgba(28, 20, 14, 0.42)';
      ctx.beginPath();
      ctx.arc(20 + rand() * 56, 16 + rand() * 40, 1 + rand() * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    c.refresh();
  }

  // 2. Layered bushes (3 variants)
  for (let v = 0; v < 3; v++) {
    const key = `tex_forest_bush_${v}`;
    if (texManager.exists(key)) continue;
    const c = scene.textures.createCanvas(key, 64, 64)!;
    const ctx = c.getContext();
    const rand = seededRand(2100 + v * 97);
    ctx.fillStyle = 'rgba(4, 6, 5, 0.48)';
    ctx.beginPath();
    ctx.ellipse(35, 36, 22, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    const tones =
      v === 0
        ? ['#1b311d', '#2b4a2b', '#41683b']
        : v === 1
          ? ['#21341f', '#34522a', '#4e733b']
          : ['#1c2e24', '#2a4736', '#3d634c'];
    for (let l = 0; l < 6; l++) {
      const ox = 22 + rand() * 20;
      const oy = 22 + rand() * 20;
      const r = 10 + rand() * 8;
      const pts = jitterPolygon(ox, oy, r, r * 0.9, 8, rand, 0.38);
      ctx.fillStyle = tones[l % 3];
      drawPolygonPath(ctx, pts);
      ctx.fill();
    }
    c.refresh();
  }

  // 3. Ferns / bracken (2 variants)
  for (let v = 0; v < 2; v++) {
    const key = `tex_forest_fern_${v}`;
    if (texManager.exists(key)) continue;
    const c = scene.textures.createCanvas(key, 56, 56)!;
    const ctx = c.getContext();
    const rand = seededRand(2400 + v * 131);
    const cx = 28;
    const cy = 28;
    const fronds = 7 + v * 2;
    for (let i = 0; i < fronds; i++) {
      const a = (i / fronds) * Math.PI * 2 + rand() * 0.25;
      const len = 16 + rand() * 9;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.fillStyle = i % 2 === 0 ? '#2f522c' : '#3e6a37';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(len * 0.5, -5, len, 0);
      ctx.quadraticCurveTo(len * 0.5, 5, 0, 0);
      ctx.fill();
      ctx.strokeStyle = '#1b3019';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(len * 0.92, 0);
      ctx.stroke();
      ctx.restore();
    }
    c.refresh();
  }

  // 4. Natural dark-toned wildflowers (3 variants — muted forest blooms, no cartoon neon)
  const bloomPalettes = [
    ['#6384a6', '#89a8c9'], // wild woodland bluebell
    ['#9e6b3b', '#c48b4d'], // muted amber woodland marigold
    ['#8c4a58', '#b06474'], // dusky crimson bramble blossom
  ];
  for (let v = 0; v < 3; v++) {
    const key = `tex_forest_flower_${v}`;
    if (texManager.exists(key)) continue;
    const c = scene.textures.createCanvas(key, 44, 44)!;
    const ctx = c.getContext();
    const rand = seededRand(2700 + v * 73);
    const [bDark, bLight] = bloomPalettes[v];
    // Dark leaf base
    for (let l = 0; l < 5; l++) {
      const a = (l / 5) * Math.PI * 2 + rand() * 0.4;
      ctx.fillStyle = '#233b22';
      ctx.beginPath();
      ctx.ellipse(22 + Math.cos(a) * 6, 22 + Math.sin(a) * 6, 6, 3, a, 0, Math.PI * 2);
      ctx.fill();
    }
    // Small blossom heads
    for (let f = 0; f < 4; f++) {
      const fx = 14 + rand() * 16;
      const fy = 14 + rand() * 16;
      ctx.fillStyle = f % 2 === 0 ? bDark : bLight;
      ctx.beginPath();
      ctx.arc(fx, fy, 2.6 + rand() * 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d4be87';
      ctx.beginPath();
      ctx.arc(fx, fy, 1, 0, Math.PI * 2);
      ctx.fill();
    }
    c.refresh();
  }

  // 5. Fallen mossy logs (2 variants)
  for (let v = 0; v < 2; v++) {
    const key = `tex_forest_log_${v}`;
    if (texManager.exists(key)) continue;
    const c = scene.textures.createCanvas(key, 96, 42)!;
    const ctx = c.getContext();
    const rand = seededRand(3100 + v * 193);
    ctx.fillStyle = 'rgba(4, 6, 5, 0.55)';
    ctx.beginPath();
    ctx.ellipse(50, 25, 40, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    const lg = ctx.createLinearGradient(10, 10, 10, 32);
    lg.addColorStop(0, '#4b3b2c');
    lg.addColorStop(0.5, '#36291e');
    lg.addColorStop(1, '#1d150f');
    ctx.fillStyle = lg;
    drawPolygonPath(ctx, [
      [10, 14], [38, 12], [78, 13], [88, 17], [84, 29], [46, 30], [12, 27],
    ]);
    ctx.fill();

    // Bark ridges & moss patches
    ctx.strokeStyle = 'rgba(18, 12, 8, 0.7)';
    ctx.lineWidth = 1.2;
    for (let k = 0; k < 6; k++) {
      const kx = 18 + rand() * 58;
      ctx.beginPath();
      ctx.moveTo(kx, 14 + rand() * 8);
      ctx.lineTo(kx + 8 + rand() * 10, 16 + rand() * 9);
      ctx.stroke();
    }
    for (let m = 0; m < 4; m++) {
      ctx.fillStyle = 'rgba(54, 82, 42, 0.72)';
      ctx.beginPath();
      ctx.ellipse(22 + m * 16, 15 + rand() * 8, 6 + rand() * 5, 3.5, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    c.refresh();
  }

  // 6. Dead leaves & forest litter cluster
  for (let v = 0; v < 2; v++) {
    const key = `tex_forest_leaves_${v}`;
    if (texManager.exists(key)) continue;
    const c = scene.textures.createCanvas(key, 56, 56)!;
    const ctx = c.getContext();
    const rand = seededRand(3400 + v * 113);
    const cols = ['#5c3820', '#704424', '#4a3a22', '#3d4f28'];
    for (let i = 0; i < 16; i++) {
      ctx.save();
      ctx.translate(12 + rand() * 32, 12 + rand() * 32);
      ctx.rotate(rand() * Math.PI * 2);
      ctx.fillStyle = cols[i % cols.length];
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.8 + rand() * 2, 1.8 + rand(), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    c.refresh();
  }

  // 7. Abandoned weathered military debris (3 variants)
  for (let v = 0; v < 3; v++) {
    const key = `tex_forest_mil_debris_${v}`;
    if (texManager.exists(key)) continue;
    const c = scene.textures.createCanvas(key, 72, 56)!;
    const ctx = c.getContext();
    ctx.fillStyle = 'rgba(4, 6, 8, 0.5)';
    ctx.beginPath();
    ctx.ellipse(38, 32, 26, 16, 0.15, 0, Math.PI * 2);
    ctx.fill();
    if (v === 0) {
      // Half-buried rusted armor bulkhead plate with faded hazard stripe & moss
      ctx.fillStyle = '#334155';
      drawPolygonPath(ctx, [[12, 18], [56, 12], [62, 38], [20, 44]]);
      ctx.fill();
      ctx.fillStyle = 'rgba(180, 83, 9, 0.45)';
      ctx.fillRect(18, 22, 26, 5);
      ctx.fillStyle = 'rgba(46, 74, 36, 0.72)';
      ctx.beginPath();
      ctx.ellipse(48, 34, 12, 7, -0.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (v === 1) {
      // Shattered supply frame & rusted pipes
      ctx.strokeStyle = '#47362b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(12, 38); ctx.lineTo(54, 16);
      ctx.moveTo(20, 14); ctx.lineTo(58, 40);
      ctx.stroke();
      ctx.fillStyle = '#27303f';
      ctx.fillRect(24, 22, 20, 14);
      ctx.fillStyle = 'rgba(54, 84, 40, 0.65)';
      ctx.beginPath();
      ctx.arc(36, 28, 7, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Cracked radar/comms dish casing overgrown with vines
      ctx.fillStyle = '#293241';
      ctx.beginPath();
      ctx.arc(36, 28, 16, 0.3, Math.PI * 1.75);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = 'rgba(48, 78, 38, 0.7)';
      ctx.beginPath();
      ctx.ellipse(26, 36, 9, 5, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    c.refresh();
  }
}

export function getForestGroundVariantKey(season: SeasonEnvironmentType): string {
  return `tex_ground_forest_${season}`;
}

export function isMultiVariantObstacleKind(kind: ObstacleKind): kind is 'tree' | 'rock' | 'ruin_wall' {
  return kind === 'tree' || kind === 'rock' || kind === 'ruin_wall';
}
