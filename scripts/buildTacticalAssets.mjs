import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';

const ROOT = process.cwd();
const SRC_IMAGES = path.join(ROOT, 'src', 'assets', 'images');
const OUT = path.join(ROOT, 'public', 'assets', 'scifi');
const CHROME_BIN = '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell';

async function ensureDirs() {
  const dirs = [
    OUT,
    path.join(OUT, 'avatars'),
    path.join(OUT, 'player'),
    path.join(OUT, 'units'),
    path.join(OUT, 'weapons'),
    path.join(OUT, 'environment'),
    path.join(OUT, 'buildings'),
    path.join(OUT, 'vfx'),
  ];
  await Promise.all(dirs.map((d) => fs.mkdir(d, { recursive: true })));
}

function startStaticServer() {
  const mime = {
    '.html': 'text/html; charset=utf-8',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.js': 'application/javascript',
  };
  return new Promise((resolve) => {
    const server = http.createServer(async (req, res) => {
      try {
        const urlPath = (req.url || '/').split('?')[0];
        if (urlPath === '/processor.html') {
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(PROCESSOR_HTML);
          return;
        }
        const safeRel = urlPath.replace(/^\/+/, '').replace(/\.\./g, '');
        const full = path.join(ROOT, safeRel);
        const data = await fs.readFile(full);
        const ext = path.extname(full).toLowerCase();
        res.writeHead(200, { 'Content-Type': mime[ext] || 'application/octet-stream' });
        res.end(data);
      } catch {
        res.writeHead(404);
        res.end('Not found');
      }
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

async function launchChromeAndConnect(url) {
  const proc = spawn(
    CHROME_BIN,
    [
      '--headless',
      '--no-sandbox',
      '--disable-gpu',
      '--disable-dev-shm-usage',
      '--remote-debugging-port=0',
      url,
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );

  const wsUrl = await new Promise((resolve, reject) => {
    let stderr = '';
    const timer = setTimeout(() => reject(new Error(`Timeout waiting for CDP WS. stderr=${stderr}`)), 15000);
    const onData = (chunk) => {
      const text = chunk.toString();
      stderr += text;
      const m = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) {
        clearTimeout(timer);
        resolve(m[1]);
      }
    };
    proc.stderr.on('data', onData);
    proc.stdout.on('data', onData);
    proc.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Chrome exited early (${code}): ${stderr}`));
    });
  });

  // Get first page target
  const httpBase = wsUrl.replace(/^ws:/, 'http:').replace(/\/devtools\/browser\/.*$/, '');
  let pageWs = null;
  for (let i = 0; i < 30; i++) {
    const res = await fetch(`${httpBase}/json/list`);
    const targets = await res.json();
    const page = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
    if (page) {
      pageWs = page.webSocketDebuggerUrl;
      break;
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  if (!pageWs) throw new Error('No page target found');

  const ws = new WebSocket(pageWs);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve);
    ws.addEventListener('error', reject);
  });

  let nextId = 1;
  const pending = new Map();
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    }
  });

  const cdp = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });

  await cdp('Runtime.enable');
  return {
    proc,
    ws,
    evalAsync: async (expression) => {
      const res = await cdp('Runtime.evaluate', {
        expression,
        awaitPromise: true,
        returnByValue: true,
      });
      if (res.exceptionDetails) {
        throw new Error(
          res.exceptionDetails.exception?.description ||
            res.exceptionDetails.text ||
            'Evaluation failed'
        );
      }
      return res.result?.value;
    },
    close: async () => {
      ws.close();
      proc.kill('SIGTERM');
    },
  };
}

const PROCESSOR_HTML = `<!doctype html>
<html>
<head><meta charset="utf-8" /></head>
<body>
<script>
function loadImg(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load ' + src));
    img.src = src;
  });
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function toDataUrl(canvas, format = 'image/png', quality = 0.92) {
  return canvas.toDataURL(format, quality);
}

// Perimeter flood-fill white background keying + anti-aliased halo removal
function keyWhiteBackground(canvas, lumaThresh = 234, chromaThresh = 24, softBand = 22) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const n = w * h;
  const visited = new Uint8Array(n);
  const bg = new Uint8Array(n);

  const isBgLike = (idx) => {
    const i = idx * 4;
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    return luma >= lumaThresh && (maxC - minC) <= chromaThresh;
  };

  const queue = new Int32Array(n);
  let head = 0, tail = 0;

  for (let x = 0; x < w; x++) {
    const top = x;
    const bot = (h - 1) * w + x;
    if (!visited[top] && isBgLike(top)) { visited[top] = 1; queue[tail++] = top; }
    if (!visited[bot] && isBgLike(bot)) { visited[bot] = 1; queue[tail++] = bot; }
  }
  for (let y = 0; y < h; y++) {
    const left = y * w;
    const right = y * w + (w - 1);
    if (!visited[left] && isBgLike(left)) { visited[left] = 1; queue[tail++] = left; }
    if (!visited[right] && isBgLike(right)) { visited[right] = 1; queue[tail++] = right; }
  }

  while (head < tail) {
    const p = queue[head++];
    bg[p] = 1;
    const x = p % w;
    const y = (p / w) | 0;
    if (x > 0) { const np = p - 1; if (!visited[np] && isBgLike(np)) { visited[np] = 1; queue[tail++] = np; } }
    if (x < w - 1) { const np = p + 1; if (!visited[np] && isBgLike(np)) { visited[np] = 1; queue[tail++] = np; } }
    if (y > 0) { const np = p - w; if (!visited[np] && isBgLike(np)) { visited[np] = 1; queue[tail++] = np; } }
    if (y < h - 1) { const np = p + w; if (!visited[np] && isBgLike(np)) { visited[np] = 1; queue[tail++] = np; } }
  }

  // Clear bg pixels and softly feather 1px neighbor pixels to kill white fringe
  for (let p = 0; p < n; p++) {
    const i = p * 4;
    if (bg[p]) {
      d[i + 3] = 0;
      continue;
    }
    const x = p % w;
    const y = (p / w) | 0;
    let bgNeighbors = 0;
    if (x > 0 && bg[p - 1]) bgNeighbors++;
    if (x < w - 1 && bg[p + 1]) bgNeighbors++;
    if (y > 0 && bg[p - w]) bgNeighbors++;
    if (y < h - 1 && bg[p + w]) bgNeighbors++;
    if (bgNeighbors > 0) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      if (maxC - minC <= chromaThresh + 8 && luma > lumaThresh - softBand) {
        const t = Math.max(0, Math.min(1, (lumaThresh - luma) / softBand));
        d[i + 3] = Math.round(d[i + 3] * t * 0.82);
      } else if (luma > 185 && maxC - minC < 26) {
        // Darken faint bright anti-alias edge against dark game terrain
        d[i] = Math.round(r * 0.55);
        d[i + 1] = Math.round(g * 0.55);
        d[i + 2] = Math.round(b * 0.55);
        d[i + 3] = Math.round(d[i + 3] * 0.78);
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

// Trim transparent pixels around subject and fit cleanly into dstW x dstH
function trimAndFit(srcCanvas, dstW, dstH, padRatio = 0.06, centerPivot = true) {
  const w = srcCanvas.width, h = srcCanvas.height;
  const ctx = srcCanvas.getContext('2d');
  const d = ctx.getImageData(0, 0, w, h).data;
  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return makeCanvas(dstW, dstH);
  const bw = maxX - minX + 1;
  const bh = maxY - minY + 1;
  const out = makeCanvas(dstW, dstH);
  const octx = out.getContext('2d');
  const availW = dstW * (1 - padRatio * 2);
  const availH = dstH * (1 - padRatio * 2);
  const scale = Math.min(availW / bw, availH / bh);
  const drawW = bw * scale;
  const drawH = bh * scale;
  const dx = centerPivot ? (dstW - drawW) / 2 : (dstW - drawW) / 2;
  const dy = (dstH - drawH) / 2;
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';
  octx.drawImage(srcCanvas, minX, minY, bw, bh, dx, dy, drawW, drawH);
  return out;
}

// Connected component extraction on alpha channel (groups separated sprites cleanly)
function extractComponents(canvas, minArea = 500) {
  const w = canvas.width, h = canvas.height;
  const d = canvas.getContext('2d').getImageData(0, 0, w, h).data;
  const visited = new Uint8Array(w * h);
  const comps = [];
  const q = new Int32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const start = y * w + x;
      if (visited[start] || d[start * 4 + 3] < 24) continue;
      let head = 0, tail = 0;
      visited[start] = 1;
      q[tail++] = start;
      let minX = x, maxX = x, minY = y, maxY = y, area = 0;
      while (head < tail) {
        const p = q[head++];
        area++;
        const px = p % w;
        const py = (p / w) | 0;
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
        for (let dy = -2; dy <= 2; dy++) {
          const ny = py + dy;
          if (ny < 0 || ny >= h) continue;
          for (let dx = -2; dx <= 2; dx++) {
            const nx = px + dx;
            if (nx < 0 || nx >= w) continue;
            const np = ny * w + nx;
            if (!visited[np] && d[np * 4 + 3] >= 24) {
              visited[np] = 1;
              q[tail++] = np;
            }
          }
        }
      }
      if (area >= minArea) {
        comps.push({
          minX, minY, maxX, maxY, area,
          cx: (minX + maxX) / 2,
          cy: (minY + maxY) / 2,
          w: maxX - minX + 1,
          h: maxY - minY + 1,
        });
      }
    }
  }
  return comps;
}

// Make a 256x256 terrain tile genuinely seamless using half-shift diamond blending
function makeSeamlessTile(img, sx, sy, sw, sh, size = 256) {
  const src = makeCanvas(size, size);
  const sctx = src.getContext('2d');
  sctx.imageSmoothingEnabled = true;
  sctx.imageSmoothingQuality = 'high';
  sctx.drawImage(img, sx, sy, sw, sh, 0, 0, size, size);

  const sd = sctx.getImageData(0, 0, size, size).data;
  const out = makeCanvas(size, size);
  const octx = out.getContext('2d');
  const od = octx.createImageData(size, size);
  const half = size / 2;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const sx2 = (x + half) % size;
      const sy2 = (y + half) % size;
      const idx2 = (sy2 * size + sx2) * 4;
      // Weight is 1 near center, 0 near seams
      const wx = 1 - Math.abs(x - half) / half;
      const wy = 1 - Math.abs(y - half) / half;
      const w1 = Math.min(wx, wy);
      const t = w1 * w1 * (3 - 2 * w1);
      // Wait: blend smoothly using diamond cross-fade
      const w2 = 1 - Math.max(Math.abs(sx2 - half), Math.abs(sy2 - half)) / half;
      const a = Math.max(0, t);
      const b = Math.max(0, w2 * w2 * (3 - 2 * w2));
      const sum = a + b + 1e-6;
      const wa = a / sum;
      const wb = b / sum;
      od.data[idx]     = Math.round(sd[idx] * wa + sd[idx2] * wb);
      od.data[idx + 1] = Math.round(sd[idx + 1] * wa + sd[idx2 + 1] * wb);
      od.data[idx + 2] = Math.round(sd[idx + 2] * wa + sd[idx2 + 2] * wb);
      od.data[idx + 3] = 255;
    }
  }
  octx.putImageData(od, 0, 0);
  return out;
}

function seededRand(seed) {
  let s = seed | 0;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 10000) / 10000;
  };
}

// Draw brushed weathered steel surface for buildings / interiors (NO cartoon outlines)
function paintSteelPlate(ctx, x, y, w, h, baseHex, seed = 1) {
  const rand = seededRand(seed);
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, baseHex[0]);
  grad.addColorStop(0.5, baseHex[1]);
  grad.addColorStop(1, baseHex[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  // Fine horizontal brushed grain + grime patches
  for (let i = 0; i < 42; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.12)';
    const py = y + rand() * h;
    ctx.fillRect(x + rand() * (w * 0.4), py, w * (0.2 + rand() * 0.5), 1.5);
  }
  for (let i = 0; i < 14; i++) {
    const gx = x + rand() * w;
    const gy = y + rand() * h;
    const gr = 12 + rand() * 34;
    const rg = ctx.createRadialGradient(gx, gy, 1, gx, gy, gr);
    rg.addColorStop(0, 'rgba(12,14,18,0.22)');
    rg.addColorStop(1, 'rgba(12,14,18,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(gx, gy, gr, 0, Math.PI * 2);
    ctx.fill();
  }
  // Bevel edge highlight & recessed shadow
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + 1, y + h - 1);
  ctx.lineTo(x + 1, y + 1);
  ctx.lineTo(x + w - 1, y + 1);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.moveTo(x + w - 1, y + 1);
  ctx.lineTo(x + w - 1, y + h - 1);
  ctx.lineTo(x + 1, y + h - 1);
  ctx.stroke();
}

function drawRivet(ctx, cx, cy) {
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.beginPath();
  ctx.arc(cx + 0.6, cy + 0.8, 2.2, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createRadialGradient(cx - 0.6, cy - 0.6, 0.3, cx, cy, 2);
  g.addColorStop(0, '#94a3b8');
  g.addColorStop(1, '#334155');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, 1.9, 0, Math.PI * 2);
  ctx.fill();
}

function drawOutpostBuilding(doorState) {
  const c = makeCanvas(280, 236);
  const ctx = c.getContext('2d');

  // Drop shadow on ground
  const sh = ctx.createRadialGradient(140, 118, 40, 140, 118, 138);
  sh.addColorStop(0, 'rgba(0,0,0,0.65)');
  sh.addColorStop(0.78, 'rgba(0,0,0,0.35)');
  sh.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sh;
  ctx.fillRect(0, 0, 280, 236);

  // Concrete / armored steel plinth base
  paintSteelPlate(ctx, 20, 16, 240, 192, ['#262b33', '#1c2026', '#13161b'], 10);

  // Upper armored roof slabs
  paintSteelPlate(ctx, 32, 26, 216, 170, ['#3a414d', '#2a303a', '#1e232b'], 22);
  paintSteelPlate(ctx, 48, 40, 184, 142, ['#454e5c', '#323944', '#242a33'], 33);

  // Louvered heat exhaust vents (left & right)
  for (const vx of [58, 192]) {
    ctx.fillStyle = '#0d1015';
    ctx.fillRect(vx, 52, 30, 108);
    ctx.strokeStyle = '#1f2630';
    ctx.lineWidth = 2;
    ctx.strokeRect(vx, 52, 30, 108);
    for (let ly = 58; ly < 156; ly += 8) {
      ctx.fillStyle = '#252c36';
      ctx.fillRect(vx + 3, ly, 24, 4);
      ctx.fillStyle = 'rgba(245, 158, 11, 0.25)';
      ctx.fillRect(vx + 5, ly + 4, 20, 1.2);
    }
  }

  // Central octagonal comms cupola / armored skylight turret
  const cx = 140, cy = 104;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.arc(cx + 2, cy + 4, 46, 0, Math.PI * 2);
  ctx.fill();

  const ringG = ctx.createLinearGradient(cx - 44, cy - 44, cx + 44, cy + 44);
  ringG.addColorStop(0, '#525c6b');
  ringG.addColorStop(0.5, '#303742');
  ringG.addColorStop(1, '#1a1f26');
  ctx.fillStyle = ringG;
  ctx.beginPath();
  ctx.arc(cx, cy, 44, 0, Math.PI * 2);
  ctx.fill();

  // Inner recessed beacon ring + cold cyan tactical light
  ctx.fillStyle = '#10141b';
  ctx.beginPath();
  ctx.arc(cx, cy, 28, 0, Math.PI * 2);
  ctx.fill();
  const coreG = ctx.createRadialGradient(cx - 5, cy - 5, 2, cx, cy, 24);
  coreG.addColorStop(0, '#cffafe');
  coreG.addColorStop(0.45, '#0891b2');
  coreG.addColorStop(1, '#082f49');
  ctx.fillStyle = coreG;
  ctx.beginPath();
  ctx.arc(cx, cy, 22, 0, Math.PI * 2);
  ctx.fill();

  // Cross steel ribs over cupola lens
  ctx.strokeStyle = '#232933';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - 24, cy); ctx.lineTo(cx + 24, cy);
  ctx.moveTo(cx, cy - 24); ctx.lineTo(cx, cy + 24);
  ctx.stroke();

  // Roof rivets & rust grime corner bolts
  for (const [rx, ry] of [[40, 34], [240, 34], [40, 188], [240, 188], [56, 48], [224, 48], [56, 174], [224, 174]]) {
    drawRivet(ctx, rx, ry);
  }

  // Hazard markings by airlock threshold
  ctx.save();
  ctx.beginPath();
  ctx.rect(86, 182, 108, 12);
  ctx.clip();
  ctx.fillStyle = '#d97706';
  for (let hx = 74; hx < 206; hx += 16) {
    ctx.beginPath();
    ctx.moveTo(hx, 194);
    ctx.lineTo(hx + 8, 182);
    ctx.lineTo(hx + 16, 182);
    ctx.lineTo(hx + 8, 194);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // South Blast Airlock Doorway
  const dx = 92, dy = 192, dw = 96, dh = 28;
  ctx.fillStyle = '#090b0f';
  ctx.fillRect(dx - 4, dy - 2, dw + 8, dh + 6);

  if (doorState === 'closed') {
    paintSteelPlate(ctx, dx, dy, dw / 2 - 1, dh, ['#4a5361', '#343b46', '#21262e'], 41);
    paintSteelPlate(ctx, dx + dw / 2 + 1, dy, dw / 2 - 1, dh, ['#4a5361', '#343b46', '#21262e'], 42);
    // Amber lock seal bar
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(dx + dw / 2 - 1.5, dy + 3, 3, dh - 6);
  } else if (doorState === 'half') {
    // Glowing interior stairwell/corridor strip
    const ig = ctx.createLinearGradient(0, dy, 0, dy + dh);
    ig.addColorStop(0, '#083344');
    ig.addColorStop(0.5, '#22d3ee');
    ig.addColorStop(1, 'rgba(34,211,238,0.15)');
    ctx.fillStyle = ig;
    ctx.fillRect(dx + 22, dy, dw - 44, dh);
    paintSteelPlate(ctx, dx, dy, 24, dh, ['#4a5361', '#343b46', '#21262e'], 43);
    paintSteelPlate(ctx, dx + dw - 24, dy, 24, dh, ['#4a5361', '#343b46', '#21262e'], 44);
  } else {
    const ig = ctx.createLinearGradient(0, dy, 0, dy + dh + 14);
    ig.addColorStop(0, '#0c4a6e');
    ig.addColorStop(0.35, '#38bdf8');
    ig.addColorStop(1, 'rgba(56,189,248,0)');
    ctx.fillStyle = ig;
    ctx.fillRect(dx + 6, dy, dw - 12, dh + 12);
    paintSteelPlate(ctx, dx - 6, dy, 12, dh, ['#4a5361', '#343b46', '#21262e'], 45);
    paintSteelPlate(ctx, dx + dw - 6, dy, 12, dh, ['#4a5361', '#343b46', '#21262e'], 46);
  }
  return c;
}

function drawInteriorAssets() {
  const results = {};

  // interior_floor.png (256x256 brushed gunmetal grating + concrete bunker slabs)
  {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    paintSteelPlate(ctx, 0, 0, 128, 128, ['#222730', '#1b2028', '#14181f'], 101);
    paintSteelPlate(ctx, 128, 0, 128, 128, ['#1e232c', '#181c24', '#12151b'], 102);
    paintSteelPlate(ctx, 0, 128, 128, 128, ['#1e232c', '#181c24', '#12151b'], 103);
    paintSteelPlate(ctx, 128, 128, 128, 128, ['#222730', '#1b2028', '#14181f'], 104);
    // Floor cable trench & subtle rivets
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(124, 0, 8, 256);
    ctx.fillRect(0, 124, 256, 8);
    for (const [rx, ry] of [[10,10],[118,10],[138,10],[246,10],[10,118],[118,118],[138,118],[246,118],[10,138],[118,138],[138,138],[246,138],[10,246],[118,246],[138,246],[246,246]]) {
      drawRivet(ctx, rx, ry);
    }
    results.interior_floor = c;
  }

  // interior_wall.png (96x96 reinforced bunker bulkhead block)
  {
    const c = makeCanvas(96, 96);
    const ctx = c.getContext('2d');
    paintSteelPlate(ctx, 0, 0, 96, 96, ['#3a414c', '#292f38', '#1b2027'], 201);
    paintSteelPlate(ctx, 10, 10, 76, 76, ['#2b313a', '#1f242c', '#161a20'], 202);
    drawRivet(ctx, 16, 16); drawRivet(ctx, 80, 16);
    drawRivet(ctx, 16, 80); drawRivet(ctx, 80, 80);
    results.interior_wall = c;
  }

  // interior_console.png (128x84 tactical server terminal)
  {
    const c = makeCanvas(128, 84);
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(6, 10, 118, 70);
    paintSteelPlate(ctx, 8, 8, 112, 66, ['#3d4654', '#2a303b', '#1b2028'], 301);
    // Twin glowing CRT/holo monitors
    for (const mx of [18, 68]) {
      ctx.fillStyle = '#061520';
      ctx.fillRect(mx, 16, 42, 30);
      const sg = ctx.createLinearGradient(mx, 16, mx, 46);
      sg.addColorStop(0, '#0ea5e9');
      sg.addColorStop(1, '#082f49');
      ctx.fillStyle = sg;
      ctx.globalAlpha = 0.72;
      ctx.fillRect(mx + 2, 18, 38, 26);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(mx + 5, 22, 24, 2);
      ctx.fillRect(mx + 5, 27, 30, 2);
      ctx.fillStyle = '#34d399';
      ctx.fillRect(mx + 5, 33, 18, 2);
    }
    // Keyboard tray + amber status LED
    paintSteelPlate(ctx, 20, 52, 76, 16, ['#1e242d', '#151920', '#0f1217'], 302);
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(108, 60, 4, 0, Math.PI * 2);
    ctx.fill();
    results.interior_console = c;
  }

  // interior_chest.png & interior_chest_opened.png (using hardcase tactical crate!)
  // interior_cryopod.png (96x128 cryo stasis pod)
  {
    const c = makeCanvas(96, 128);
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.ellipse(48, 66, 40, 56, 0, 0, Math.PI * 2);
    ctx.fill();
    paintSteelPlate(ctx, 14, 10, 68, 108, ['#434c59', '#2b323d', '#1a1f26'], 401);
    // Frosted cryo chamber window
    const cg = ctx.createRadialGradient(48, 60, 4, 48, 64, 38);
    cg.addColorStop(0, '#67e8f9');
    cg.addColorStop(0.5, '#0e7490');
    cg.addColorStop(1, '#082f49');
    ctx.fillStyle = cg;
    ctx.fillRect(24, 22, 48, 84);
    // Steel ribs across glass
    ctx.fillStyle = '#252b34';
    ctx.fillRect(22, 46, 52, 6);
    ctx.fillRect(22, 76, 52, 6);
    drawRivet(ctx, 20, 16); drawRivet(ctx, 76, 16);
    drawRivet(ctx, 20, 112); drawRivet(ctx, 76, 112);
    results.interior_cryopod = c;
  }

  // interior_exit_pad.png (128x84 armored extraction hatch pad)
  {
    const c = makeCanvas(128, 84);
    const ctx = c.getContext('2d');
    paintSteelPlate(ctx, 8, 8, 112, 68, ['#374151', '#1f2937', '#111827'], 501);
    ctx.fillStyle = '#062c22';
    ctx.fillRect(20, 18, 88, 48);
    const eg = ctx.createRadialGradient(64, 42, 4, 64, 42, 46);
    eg.addColorStop(0, 'rgba(52,211,153,0.65)');
    eg.addColorStop(1, 'rgba(6,78,59,0)');
    ctx.fillStyle = eg;
    ctx.fillRect(20, 18, 88, 48);
    // Directional extraction chevron
    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.moveTo(64, 58);
    ctx.lineTo(44, 38);
    ctx.lineTo(54, 38);
    ctx.lineTo(54, 24);
    ctx.lineTo(74, 24);
    ctx.lineTo(74, 38);
    ctx.lineTo(84, 38);
    ctx.closePath();
    ctx.fill();
    drawRivet(ctx, 14, 14); drawRivet(ctx, 114, 14);
    drawRivet(ctx, 14, 70); drawRivet(ctx, 114, 70);
    results.interior_exit_pad = c;
  }

  return results;
}

// Semi-realistic VFX assets (no cartoon ink lines)
function drawVfxAssets() {
  const out = {};

  // contact_shadow.png
  {
    const c = makeCanvas(96, 64);
    const ctx = c.getContext('2d');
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
    out.contact_shadow = c;
  }

  // bullet_plasma.png -> realistic hypervelocity tracer round (hot tungsten/cyan-amber streak)
  {
    const c = makeCanvas(40, 14);
    const ctx = c.getContext('2d');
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
    out.bullet_plasma = c;
  }

  // bullet_enemy_bio.png -> dark toxic bio-acid globule / caustic round
  {
    const c = makeCanvas(28, 14);
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(18, 7, 1, 16, 7, 10);
    g.addColorStop(0, '#fef08a');
    g.addColorStop(0.45, '#84cc16');
    g.addColorStop(0.85, 'rgba(63, 98, 18, 0.5)');
    g.addColorStop(1, 'rgba(63, 98, 18, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(15, 7, 12, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    out.bullet_enemy_bio = c;
  }

  // muzzle_plasma.png -> multi-lobe volumetric gunpowder/plasma flash
  {
    const c = makeCanvas(56, 40);
    const ctx = c.getContext('2d');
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
    out.muzzle_plasma = c;
  }

  return out;
}

window.processAllAssets = async function(sources) {
  const files = {};
  const add = (relPath, canvas, format = 'image/png', quality = 0.92) => {
    files[relPath] = toDataUrl(canvas, format, quality);
  };

  // 1. Key UI & Campaign Artwork
  {
    const bg = await loadImg(sources.titleBackdrop);
    const c = makeCanvas(1280, 720);
    c.getContext('2d').drawImage(bg, 0, 0, 1280, 720);
    add('vfx/title_backdrop.jpg', c, 'image/jpeg', 0.90);
  }
  {
    const war = await loadImg(sources.campaignWarroom);
    const c = makeCanvas(1280, 720);
    c.getContext('2d').drawImage(war, 0, 0, 1280, 720);
    add('vfx/campaign_sector_banner.jpg', c, 'image/jpeg', 0.90);
  }
  {
    const arm = await loadImg(sources.armoryBench);
    const c = makeCanvas(768, 576);
    c.getContext('2d').drawImage(arm, 0, 0, 768, 576);
    add('vfx/armory_crate.png', c, 'image/png');
  }
  {
    const vlt = await loadImg(sources.vaultArt);
    const c = makeCanvas(768, 576);
    c.getContext('2d').drawImage(vlt, 0, 0, 768, 576);
    add('vfx/vault_banner.jpg', c, 'image/jpeg', 0.90);
  }

  // 2. 6 Operator Avatars (zero text/patches)
  {
    const op = await loadImg(sources.opPortrait);
    const c1 = makeCanvas(256, 256);
    c1.getContext('2d').drawImage(op, 0, 0, 256, 256);
    add('avatars/op_vanguard.jpg', c1, 'image/jpeg', 0.92);
    add('player/alien_portrait.png', c1, 'image/png');

    const sq = await loadImg(sources.squadPortraits);
    const sw = sq.width, sh = sq.height;
    const hw = Math.floor(sw / 2), hh = Math.floor(sh / 2);
    // TL: Recon NVG Sniper
    const c2 = makeCanvas(256, 256);
    c2.getContext('2d').drawImage(sq, 10, 10, hw - 24, hh - 24, 0, 0, 256, 256);
    add('avatars/op_recon.jpg', c2, 'image/jpeg', 0.92);
    // TR: Heavy Exo-Trooper
    const c3 = makeCanvas(256, 256);
    c3.getContext('2d').drawImage(sq, hw + 14, 10, hw - 24, hh - 24, 0, 0, 256, 256);
    add('avatars/op_heavy.jpg', c3, 'image/jpeg', 0.92);
    // BL: Cyber-Medic (tighter crop above shoulder patch)
    const c4 = makeCanvas(256, 256);
    c4.getContext('2d').drawImage(sq, 24, hh + 14, hw - 76, Math.floor((hh - 20) * 0.78), 0, 0, 256, 256);
    add('avatars/op_medic.jpg', c4, 'image/jpeg', 0.92);
    // BR: Carbon Respirator Commander (tighter crop above shoulder patch)
    const c5 = makeCanvas(256, 256);
    c5.getContext('2d').drawImage(sq, hw + 28, hh + 14, hw - 76, Math.floor((hh - 20) * 0.78), 0, 0, 256, 256);
    add('avatars/op_commander.jpg', c5, 'image/jpeg', 0.92);

    // 6th: Sentinel Outpost Watch (dramatic crop from military_title_backdrop)
    const bg = await loadImg(sources.titleBackdrop);
    const c6 = makeCanvas(256, 256);
    const cropSz = Math.floor(bg.height * 0.56);
    c6.getContext('2d').drawImage(bg, Math.floor(bg.width * 0.52), Math.floor(bg.height * 0.25), cropSz, cropSz, 0, 0, 256, 256);
    add('avatars/op_sentinel.jpg', c6, 'image/jpeg', 0.92);
  }

  // 3. Slice & Alpha-Key Weapons Arsenal
  {
    const wImg = await loadImg(sources.weaponsArsenal);
    const full = makeCanvas(wImg.width, wImg.height);
    full.getContext('2d').drawImage(wImg, 0, 0);
    keyWhiteBackground(full, 232, 24, 24);
    const comps = extractComponents(full, 1200);
    // Sort by rough visual slots based on normalized cx, cy
    const mapped = {};
    for (const box of comps) {
      const nx = box.cx / full.width;
      const ny = box.cy / full.height;
      let name = null;
      if (ny < 0.36 && nx < 0.24) name = 'plasma_pistol';
      else if (ny < 0.36 && nx >= 0.24 && nx < 0.50) name = 'plasma_smg';
      else if (ny < 0.36 && nx >= 0.50) name = 'plasma_rifle';
      else if (ny >= 0.36 && ny < 0.66 && nx < 0.50) name = 'rail_sniper';
      else if (ny >= 0.34 && ny < 0.54 && nx >= 0.50) name = 'plasma_shotgun';
      else if (ny >= 0.54 && ny < 0.73 && nx >= 0.50) name = 'battle_rifle';
      else if (ny >= 0.66 && nx < 0.46) name = 'heavy_blaster';
      else if (ny >= 0.72 && nx >= 0.46 && nx < 0.76) name = 'omega_railcarbine';
      else if (ny >= 0.72 && nx >= 0.76) name = 'tactical_case';
      if (!name) continue;
      // If multiple small disconnected fragments, take largest area or merge
      if (!mapped[name] || box.area > mapped[name].area) {
        mapped[name] = box;
      }
    }
    for (const [name, box] of Object.entries(mapped)) {
      const sub = makeCanvas(box.w + 8, box.h + 8);
      sub.getContext('2d').drawImage(full, box.minX, box.minY, box.w, box.h, 4, 4, box.w, box.h);
      const isSquareish = name === 'tactical_case';
      const fitted = trimAndFit(sub, isSquareish ? 256 : 360, isSquareish ? 192 : 170, 0.05);
      add('weapons/' + name + '.png', fitted, 'image/png');
      if (name === 'tactical_case') {
        // Also generate interior chest open & closed from tactical case!
        const chestClosed = trimAndFit(sub, 96, 72, 0.06);
        add('buildings/interior_chest.png', chestClosed, 'image/png');
        const chestOpened = makeCanvas(96, 72);
        const coctx = chestOpened.getContext('2d');
        coctx.globalAlpha = 0.55;
        coctx.drawImage(chestClosed, 0, 0);
        coctx.globalAlpha = 1;
        coctx.fillStyle = '#0f172a';
        coctx.fillRect(16, 18, 64, 34);
        coctx.strokeStyle = '#334155';
        coctx.lineWidth = 2;
        coctx.strokeRect(16, 18, 64, 34);
        add('buildings/interior_chest_opened.png', chestOpened, 'image/png');

        // And prop_crate.png (top-down dark tactical supply crate)
        const crate = makeCanvas(128, 128);
        const crctx = crate.getContext('2d');
        crctx.fillStyle = 'rgba(0,0,0,0.45)';
        crctx.fillRect(16, 18, 98, 98);
        paintSteelPlate(crctx, 14, 14, 100, 100, ['#3f4938', '#2e3628', '#1e241a'], 701);
        paintSteelPlate(crctx, 24, 24, 80, 80, ['#4c5743', '#363f30', '#252b20'], 702);
        crctx.strokeStyle = '#181c15';
        crctx.lineWidth = 3;
        crctx.beginPath();
        crctx.moveTo(26, 26); crctx.lineTo(102, 102);
        crctx.moveTo(102, 26); crctx.lineTo(26, 102);
        crctx.stroke();
        crctx.fillStyle = '#d97706';
        crctx.fillRect(54, 58, 20, 12);
        drawRivet(crctx, 20, 20); drawRivet(crctx, 108, 20);
        drawRivet(crctx, 20, 108); drawRivet(crctx, 108, 108);
        add('environment/prop_crate.png', crate, 'image/png');
      }
    }
  }

  // 4. Player Top-Down Cutout (+ unarmed variant for modular weapon rendering)
  {
    const pImg = await loadImg(sources.playerTopdown);
    const full = makeCanvas(pImg.width, pImg.height);
    full.getContext('2d').drawImage(pImg, 0, 0);
    keyWhiteBackground(full, 232, 24, 24);
    const fullFitted = trimAndFit(full, 256, 256, 0.08);
    add('units/player_preview.png', fullFitted, 'image/png');

    // Also create clean base body without rifle barrel extending east of front hand,
    // so equipped weapon sprites sit cleanly in the soldier's gloved hands.
    // Erase rifle barrel protrusion AFTER fullFitted so torso/hands stay aligned identically to player_preview!
    const bodyOnly = makeCanvas(256, 256);
    const bctx = bodyOnly.getContext('2d');
    bctx.drawImage(fullFitted, 0, 0);
    const bImg = bctx.getImageData(0, 0, 256, 256);
    const bd = bImg.data;
    let minX = 256, maxX = 0, minY = 256, maxY = 0;
    for (let y = 0; y < 256; y++) {
      for (let x = 0; x < 256; x++) {
        if (bd[(y * 256 + x) * 4 + 3] > 20) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    const cutX = Math.round(minX + (maxX - minX) * 0.725);
    const cutYMin = Math.round(minY + (maxY - minY) * 0.42);
    const cutYMax = Math.round(minY + (maxY - minY) * 0.70);
    for (let y = cutYMin; y <= cutYMax; y++) {
      for (let x = cutX; x < 256; x++) {
        bd[(y * 256 + x) * 4 + 3] = 0;
      }
    }
    bctx.putImageData(bImg, 0, 0);
    add('units/player_base.png', bodyOnly, 'image/png');
  }

  // 5. 6 Enemies (3x2 grid) + Dedicated Key Carrier
  {
    const eImg = await loadImg(sources.enemiesTopdown);
    const cw = eImg.width / 3;
    const ch = eImg.height / 2;
    const names = [
      ['grunt', 'scout', 'heavy_trooper'],
      ['sniper_trooper', 'grenadier', 'elite_commander'],
    ];
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 3; c++) {
        const pad = 16;
        const cell = makeCanvas(Math.floor(cw - pad * 2), Math.floor(ch - pad * 2));
        cell.getContext('2d').drawImage(
          eImg,
          c * cw + pad, r * ch + pad, cw - pad * 2, ch - pad * 2,
          0, 0, cell.width, cell.height
        );
        keyWhiteBackground(cell, 232, 24, 24);
        const fitted = trimAndFit(cell, 256, 256, 0.08);
        add('units/' + names[r][c] + '.png', fitted, 'image/png');

        if (names[r][c] === 'elite_commander') {
          // Kitbash distinct amber/gold Key Carrier courier: shift crimson armor -> tarnished gold/bronze + rear amber canister pack behind torso
          const kc = makeCanvas(256, 256);
          const kctx = kc.getContext('2d');

          // Draw angled armored relay cylinder BEHIND left/west backpack so it's unmistakably visible
          kctx.save();
          kctx.translate(38, 92);
          kctx.rotate(-0.48);
          paintSteelPlate(kctx, -20, -34, 40, 68, ['#3f3f46', '#27272a', '#18181b'], 801);
          const cg = kctx.createLinearGradient(-12, -26, 12, 26);
          cg.addColorStop(0, '#fef08a');
          cg.addColorStop(0.3, '#f59e0b');
          cg.addColorStop(0.85, '#b45309');
          cg.addColorStop(1, '#451a03');
          kctx.fillStyle = cg;
          kctx.fillRect(-12, -26, 24, 52);
          kctx.strokeStyle = '#18181b';
          kctx.lineWidth = 2;
          kctx.strokeRect(-12, -26, 24, 52);
          kctx.fillStyle = '#fffbeb';
          kctx.fillRect(-6, -18, 5, 36);
          drawRivet(kctx, -16, -28);
          drawRivet(kctx, 16, -28);
          drawRivet(kctx, -16, 28);
          drawRivet(kctx, 16, 28);
          kctx.restore();

          // Shift crimson trim on a copy of elite_commander to molten amber-gold
          const shifted = makeCanvas(256, 256);
          shifted.getContext('2d').drawImage(fitted, 0, 0);
          const kd = shifted.getContext('2d').getImageData(0, 0, 256, 256);
          for (let i = 0; i < kd.data.length; i += 4) {
            if (kd.data[i + 3] < 20) continue;
            const rCh = kd.data[i], gCh = kd.data[i + 1], bCh = kd.data[i + 2];
            if (rCh > gCh * 1.35 && rCh > 75) {
              kd.data[i] = Math.min(255, Math.round(rCh * 1.15));
              kd.data[i + 1] = Math.min(255, Math.round(rCh * 0.78));
              kd.data[i + 2] = Math.round(bCh * 0.35);
            }
          }
          shifted.getContext('2d').putImageData(kd, 0, 0);
          kctx.drawImage(shifted, 0, 0);
          add('units/key_carrier.png', kc, 'image/png');
        }
      }
    }
  }

  // 6. 3 Bosses (1x3 horizontal) — extract strictly largest connected component per slice
  {
    const bImg = await loadImg(sources.bossesTopdown);
    const full = makeCanvas(bImg.width, bImg.height);
    full.getContext('2d').drawImage(bImg, 0, 0);
    keyWhiteBackground(full, 232, 24, 24);
    const thirds = [
      ['boss_juggernaut', 0.0, 0.365],
      ['boss_phantom', 0.372, 0.675],
      ['boss_dreadnought', 0.682, 1.0],
    ];
    for (const [name, x0, x1] of thirds) {
      const sx = Math.floor(full.width * x0);
      const sw = Math.floor(full.width * (x1 - x0));
      const sub = makeCanvas(sw, full.height);
      sub.getContext('2d').drawImage(full, sx, 0, sw, full.height, 0, 0, sw, full.height);
      const comps = extractComponents(sub, 4000).sort((a, b) => b.area - a.area);
      const mainBox = comps[0];
      const clean = makeCanvas(mainBox ? mainBox.w + 8 : sw, mainBox ? mainBox.h + 8 : full.height);
      if (mainBox) {
        clean.getContext('2d').drawImage(sub, mainBox.minX, mainBox.minY, mainBox.w, mainBox.h, 4, 4, mainBox.w, mainBox.h);
      } else {
        clean.getContext('2d').drawImage(sub, 0, 0);
      }
      const fitted = trimAndFit(clean, 320, 320, 0.06);
      add('units/' + name + '.png', fitted, 'image/png');
    }
  }

  // 7. 6 Seamless Biome Tiles (3x2 grid)
  {
    const tImg = await loadImg(sources.tilesSheet);
    const cw = tImg.width / 3;
    const ch = tImg.height / 2;
    const map = [
      ['forest', 'city', 'base'],
      ['industrial', 'desert', 'restricted'],
    ];
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 3; c++) {
        const inset = 6;
        const seamless = makeSeamlessTile(
          tImg,
          c * cw + inset, r * ch + inset, cw - inset * 2, ch - inset * 2,
          256
        );
        add('environment/tile_' + map[r][c] + '.png', seamless, 'image/png');
      }
    }
  }

  // 8. 6 Environment Props (3x2 grid with widened cell 0 for unclipped tree)
  {
    const pImg = await loadImg(sources.propsEnv);
    const w = pImg.width;
    const ch = pImg.height / 2;
    const specs = [
      { name: 'tree', x0: 0.0, x1: 0.37, r: 0, dw: 192, dh: 192 },
      { name: 'ruin_wall', x0: 0.37, x1: 0.675, r: 0, dw: 192, dh: 128 },
      { name: 'barrier', x0: 0.675, x1: 1.0, r: 0, dw: 192, dh: 128 },
      { name: 'warehouse', x0: 0.0, x1: 0.365, r: 1, dw: 224, dh: 168 },
      { name: 'tank', x0: 0.365, x1: 0.665, r: 1, dw: 224, dh: 168 },
      { name: 'rock', x0: 0.665, x1: 1.0, r: 1, dw: 160, dh: 160 },
    ];
    for (const s of specs) {
      const sx = Math.floor(s.x0 * w) + 4;
      const sw = Math.floor((s.x1 - s.x0) * w) - 8;
      const sy = Math.floor(s.r * ch) + 4;
      const sh = Math.floor(ch) - 8;
      const cell = makeCanvas(sw, sh);
      cell.getContext('2d').drawImage(pImg, sx, sy, sw, sh, 0, 0, sw, sh);
      keyWhiteBackground(cell, 232, 24, 24);
      const fitted = trimAndFit(cell, s.dw, s.dh, 0.05);
      add('environment/prop_' + s.name + '.png', fitted, 'image/png');
    }
  }

  // 9. 6 Interactive Props (strictly cropped above text captions!)
  {
    const iImg = await loadImg(sources.propsInteractive);
    const cw = iImg.width / 3;
    const ch = iImg.height / 2;
    const cells = [
      { name: 'ruin_vault_locked.png', c: 0, r: 0, yStart: 0.02, yEnd: 0.94, dw: 192, dh: 192 },
      { name: 'ruin_vault_opened.png', c: 1, r: 0, yStart: 0.02, yEnd: 0.94, dw: 192, dh: 192 },
      { name: 'evt_supply_drop.png', c: 2, r: 0, yStart: 0.04, yEnd: 0.80, dw: 160, dh: 160 },
      { name: 'evt_equipment_warehouse.png', c: 0, r: 1, yStart: 0.04, yEnd: 0.78, dw: 192, dh: 160 },
      { name: 'evt_survivor_rescue.png', c: 1, r: 1, yStart: 0.04, yEnd: 0.78, dw: 192, dh: 160 },
      { name: 'evt_ambush.png', c: 2, r: 1, yStart: 0.04, yEnd: 0.78, dw: 160, dh: 160 },
    ];
    for (const item of cells) {
      const sx = Math.floor(item.c * cw + 8);
      const sw = Math.floor(cw - 16);
      const sy = Math.floor(item.r * ch + ch * item.yStart);
      const sh = Math.floor(ch * (item.yEnd - item.yStart));
      const cell = makeCanvas(sw, sh);
      cell.getContext('2d').drawImage(iImg, sx, sy, sw, sh, 0, 0, sw, sh);
      keyWhiteBackground(cell, 232, 24, 24);
      const fitted = trimAndFit(cell, item.dw, item.dh, 0.05);
      add('environment/' + item.name, fitted, 'image/png');
    }
  }

  // 10. Outpost Buildings, Interior Facilities & VFX
  add('buildings/building_outpost_closed.png', drawOutpostBuilding('closed'));
  add('buildings/building_outpost_door_half.png', drawOutpostBuilding('half'));
  add('buildings/building_outpost_open.png', drawOutpostBuilding('open'));

  const interiors = drawInteriorAssets();
  for (const [k, canvas] of Object.entries(interiors)) {
    add('buildings/' + k + '.png', canvas);
  }

  const vfx = drawVfxAssets();
  for (const [k, canvas] of Object.entries(vfx)) {
    add('vfx/' + k + '.png', canvas);
  }

  return files;
};
</script>
</body>
</html>`;

async function main() {
  await ensureDirs();
  const { server, port } = await startStaticServer();
  const baseUrl = `http://127.0.0.1:${port}`;
  let chrome = null;
  try {
    chrome = await launchChromeAndConnect(`${baseUrl}/processor.html`);
    for (let i = 0; i < 40; i++) {
      const ready = await chrome.evalAsync('typeof window.processAllAssets === "function"');
      if (ready) break;
      await new Promise((r) => setTimeout(r, 100));
    }
    const sources = {
      titleBackdrop: `${baseUrl}/src/assets/images/military_title_backdrop_1796998172269.jpg`,
      campaignWarroom: `${baseUrl}/src/assets/images/scifi_campaign_warroom_1797191540903.jpg`,
      armoryBench: `${baseUrl}/src/assets/images/supply_package_armory_1796998172628.jpg`,
      vaultArt: `${baseUrl}/src/assets/images/ruin_vault_art_1796998173116.jpg`,
      opPortrait: `${baseUrl}/src/assets/images/operator_portrait_1796998171525.jpg`,
      squadPortraits: `${baseUrl}/src/assets/images/scifi_squad_portraits_1797191541853.jpg`,
      weaponsArsenal: `${baseUrl}/src/assets/images/scifi_weapons_arsenal_1797191541067.jpg`,
      playerTopdown: `${baseUrl}/src/assets/images/scifi_player_topdown_1797191542402.jpg`,
      enemiesTopdown: `${baseUrl}/src/assets/images/scifi_enemies_topdown_1797191544640.jpg`,
      bossesTopdown: `${baseUrl}/src/assets/images/scifi_bosses_topdown_1797191545118.jpg`,
      tilesSheet: `${baseUrl}/src/assets/images/tiles_biomes_sheet_1797003755622.jpg`,
      propsEnv: `${baseUrl}/src/assets/images/props_environment_sheet_1797003757805.jpg`,
      propsInteractive: `${baseUrl}/src/assets/images/props_interactive_sheet_1797003756327.jpg`,
    };

    const outputFiles = await chrome.evalAsync(`window.processAllAssets(${JSON.stringify(sources)})`);
    let count = 0;
    for (const [rel, dataUrl] of Object.entries(outputFiles)) {
      const base64 = dataUrl.split(',')[1];
      const buf = Buffer.from(base64, 'base64');
      await fs.writeFile(path.join(OUT, rel), buf);
      count++;
    }
    console.log(`Built ${count} dark semi-realistic sci-fi assets in public/assets/scifi`);
  } finally {
    if (chrome) await chrome.close().catch(() => {});
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
