import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'public', 'assets', 'scifi');
const TMP = path.join('/tmp', 'xeno_svg_tmp');

async function ensureDirs() {
  const dirs = [
    OUT,
    path.join(OUT, 'player'),
    path.join(OUT, 'enemies', 'zombies'),
    path.join(OUT, 'enemies', 'aliens'),
    path.join(OUT, 'bosses'),
    path.join(OUT, 'environment'),
    path.join(OUT, 'buildings'),
    path.join(OUT, 'weapons'),
    path.join(OUT, 'vfx'),
    TMP,
  ];
  await Promise.all(dirs.map((d) => fs.mkdir(d, { recursive: true })));
}

async function renderSvgToPng(svgContent, destRelPath, width, height) {
  const destPath = path.join(OUT, destRelPath);
  const tmpSvg = path.join(TMP, `${destRelPath.replace(/[\\/]/g, '_')}.svg`);
  await fs.writeFile(tmpSvg, svgContent, 'utf8');
  await execFileAsync('ffmpeg', [
    '-y',
    '-v',
    'error',
    '-i',
    tmpSvg,
    '-vf',
    `scale=${width}:${height}`,
    '-pix_fmt',
    'rgba',
    destPath,
  ]);
}

async function copyGeneratedUiAssets() {
  const imagesDir = path.join(ROOT, 'src', 'assets', 'images');
  const files = await fs.readdir(imagesDir);
  const findLatest = (prefix) => {
    const matches = files.filter((f) => f.startsWith(prefix)).sort();
    return matches.length > 0 ? path.join(imagesDir, matches[matches.length - 1]) : null;
  };

  const backdrop = findLatest('title_key_art_') || findLatest('scifi_title_backdrop_');
  if (backdrop) {
    await execFileAsync('ffmpeg', [
      '-y',
      '-v',
      'error',
      '-i',
      backdrop,
      '-vf',
      'scale=1280:720',
      '-q:v',
      '3',
      path.join(OUT, 'vfx', 'title_backdrop.jpg'),
    ]);
  }

  const portrait = findLatest('hero_commander_art_') || findLatest('alien_hero_portrait_');
  if (portrait) {
    await execFileAsync('ffmpeg', [
      '-y',
      '-v',
      'error',
      '-i',
      portrait,
      '-vf',
      'scale=256:256',
      '-pix_fmt',
      'rgba',
      path.join(OUT, 'player', 'alien_portrait.png'),
    ]);
  }

  const crate = findLatest('armory_crate_art_') || findLatest('scifi_supply_pod_');
  if (crate) {
    await execFileAsync('ffmpeg', [
      '-y',
      '-v',
      'error',
      '-i',
      crate,
      '-vf',
      'scale=640:480',
      '-pix_fmt',
      'rgba',
      path.join(OUT, 'vfx', 'armory_crate.png'),
    ]);
  }

  const vaultBanner = findLatest('vault_ruin_art_') || findLatest('scifi_vault_banner_');
  if (vaultBanner) {
    await execFileAsync('ffmpeg', [
      '-y',
      '-v',
      'error',
      '-i',
      vaultBanner,
      '-vf',
      'scale=640:480',
      '-q:v',
      '3',
      path.join(OUT, 'vfx', 'vault_banner.jpg'),
    ]);
  }

  const sectorBanner = findLatest('campaign_sector_banner_');
  if (sectorBanner) {
    await execFileAsync('ffmpeg', [
      '-y',
      '-v',
      'error',
      '-i',
      sectorBanner,
      '-vf',
      'scale=1280:720',
      '-q:v',
      '3',
      path.join(OUT, 'vfx', 'campaign_sector_banner.jpg'),
    ]);
  }
}

// ---------- Strict 90° Top-Down Alien Hero Spritesheet (1024x640, 8x5 of 128x128) ----------
// Facing RIGHT (+X = 0 radians) so sprite.rotation rotates cleanly 360°.
function buildAlienHeroFrame(idx) {
  const col = idx % 8;
  const row = Math.floor(idx / 8);
  const ox = col * 128;
  const oy = row * 128;

  // Determine pose parameters across all 13 states (frames 0..39)
  let bodyBob = 0;
  let bodyRot = 0;
  let footL = 0;
  let footR = 0;
  let headRot = 0;
  let armStretch = 0;
  let recoil = 0;
  let muzzleLevel = 0; // 0 none, 1 single, 2 heavy
  let thruster = 0;
  let reloadPhase = 0; // 0 none, 1..4 cell swap
  let hurtTint = false;
  let deadStage = 0; // 0 alive, 1..4 collapse
  let interactReach = 0;
  let lootOrb = false;
  let visorBlink = false;
  let antennaSway = 0;

  if (idx === 0 || idx === 1) {
    bodyBob = idx === 1 ? 1.5 : 0;
    antennaSway = idx === 1 ? 3 : -2;
  } else if (idx >= 2 && idx <= 5) {
    // idle_var
    const p = idx - 2;
    headRot = [-14, 16, -6, 0][p];
    visorBlink = p === 2;
    antennaSway = [6, -6, 4, 0][p];
  } else if (idx >= 6 && idx <= 9) {
    // walk
    const phase = idx - 6;
    footL = [11, 0, -11, 0][phase];
    footR = [-11, 0, 11, 0][phase];
    bodyRot = [-4, 0, 4, 0][phase];
    antennaSway = [-4, 0, 4, 0][phase];
  } else if (idx >= 10 && idx <= 13) {
    // run
    const phase = idx - 10;
    footL = [16, 4, -16, -4][phase];
    footR = [-16, -4, 16, 4][phase];
    bodyRot = [-7, -2, 7, 2][phase];
    thruster = phase % 2 === 0 ? 1 : 0.7;
    antennaSway = [-7, -4, 7, 4][phase];
  } else if (idx === 14 || idx === 15) {
    // turn
    bodyRot = idx === 14 ? -18 : 18;
    headRot = idx === 14 ? -12 : 12;
  } else if (idx === 16 || idx === 17) {
    // aim
    armStretch = 4;
    muzzleLevel = 0;
    bodyBob = idx === 17 ? 1 : 0;
  } else if (idx === 18 || idx === 19) {
    // shoot
    recoil = idx === 18 ? -6 : -2;
    muzzleLevel = idx === 18 ? 2 : 1;
  } else if (idx >= 20 && idx <= 22) {
    // continuous_fire
    const p = idx - 20;
    recoil = [-7, -3, -6][p];
    muzzleLevel = p === 1 ? 1 : 2;
    bodyRot = [-2, 2, -1][p];
  } else if (idx >= 23 && idx <= 26) {
    // reload
    reloadPhase = idx - 22;
    bodyRot = -8;
  } else if (idx === 27 || idx === 28) {
    // hurt
    hurtTint = true;
    recoil = idx === 27 ? -9 : -5;
    bodyRot = idx === 27 ? -15 : 12;
    antennaSway = idx === 27 ? -10 : 10;
  } else if (idx >= 29 && idx <= 32) {
    // death
    deadStage = idx - 28;
  } else if (idx >= 33 && idx <= 35) {
    // interact
    interactReach = [8, 15, 10][idx - 33];
    bodyRot = 5;
  } else if (idx >= 36 && idx <= 38) {
    // collect_loot
    interactReach = [10, 14, 6][idx - 36];
    lootOrb = true;
  }

  if (deadStage > 0) {
    const rot = [25, 60, 88, 95][deadStage - 1];
    const scale = [0.98, 0.94, 0.9, 0.88][deadStage - 1];
    const opacity = [0.95, 0.85, 0.72, 0.58][deadStage - 1];
    return `
      <g transform="translate(${ox + 64}, ${oy + 64}) rotate(${rot}) scale(${scale})" opacity="${opacity}">
        <ellipse cx="0" cy="0" rx="34" ry="22" fill="#0f172a" opacity="0.5"/>
        <ellipse cx="-2" cy="0" rx="22" ry="18" fill="#1e40af" stroke="#07101f" stroke-width="3"/>
        <circle cx="-18" cy="-16" r="10" fill="#1d4ed8" stroke="#07101f" stroke-width="2.5"/>
        <circle cx="-18" cy="16" r="10" fill="#1d4ed8" stroke="#07101f" stroke-width="2.5"/>
        <circle cx="8" cy="0" r="16" fill="#22c55e" stroke="#07101f" stroke-width="3"/>
        <path d="M12 -10 C20 -6, 20 6, 12 10 Z" fill="#1e293b" stroke="#07101f" stroke-width="2"/>
        ${deadStage >= 3 ? '<circle cx="14" cy="-8" r="3" fill="#22d3ee" opacity="0.4"/><circle cx="-10" cy="14" r="4" fill="#a855f7" opacity="0.45"/>' : ''}
      </g>
    `;
  }

  const ink = '#07101f';
  const armorMain = hurtTint ? '#ef4444' : '#2563eb';
  const armorDark = hurtTint ? '#991b1b' : '#1e3a8a';
  const armorHi = hurtTint ? '#fca5a5' : '#60a5fa';
  const skin = hurtTint ? '#fca5a5' : '#34d399';
  const skinDark = hurtTint ? '#dc2626' : '#059669';

  return `
    <g transform="translate(${ox + 64}, ${oy + 64}) rotate(${bodyRot})">
      <!-- Thruster Exhaust (run) -->
      ${
        thruster > 0
          ? `<g opacity="${thruster}">
               <ellipse cx="-30" cy="-10" rx="13" ry="5" fill="#22d3ee" opacity="0.75"/>
               <ellipse cx="-30" cy="10" rx="13" ry="5" fill="#22d3ee" opacity="0.75"/>
               <ellipse cx="-28" cy="-10" rx="7" ry="2.5" fill="#ffffff"/>
               <ellipse cx="-28" cy="10" rx="7" ry="2.5" fill="#ffffff"/>
             </g>`
          : ''
      }

      <!-- Boots / Stride (Strict 90° top-down) -->
      <ellipse cx="${footL - 2}" cy="-13" rx="10" ry="6" fill="#0f172a" stroke="${ink}" stroke-width="2.5"/>
      <ellipse cx="${footL + 1}" cy="-13" rx="5" ry="3.5" fill="#38bdf8"/>
      <ellipse cx="${footR - 2}" cy="13" rx="10" ry="6" fill="#0f172a" stroke="${ink}" stroke-width="2.5"/>
      <ellipse cx="${footR + 1}" cy="13" rx="5" ry="3.5" fill="#38bdf8"/>

      <!-- Exo Jetpack (left / back side) -->
      <rect x="-25" y="-15" width="14" height="30" rx="5" fill="#1e293b" stroke="${ink}" stroke-width="3"/>
      <rect x="-23" y="-11" width="5" height="22" rx="2" fill="#22d3ee"/>
      <line x1="-20" y1="-11" x2="-20" y2="11" stroke="#cffafe" stroke-width="1.5"/>

      <!-- Torso / Exo-Suit Shoulders (top-down wide shoulders) -->
      <ellipse cx="0" cy="${bodyBob * 0.4}" rx="17" ry="24" fill="${armorMain}" stroke="${ink}" stroke-width="3"/>
      <path d="M-8 -21 C4 -21, 13 -12, 13 0 C13 12, 4 21, -8 21 C-2 12, -2 -12, -8 -21 Z" fill="${armorHi}" opacity="0.55"/>

      <!-- Shoulder Pauldrons -->
      <ellipse cx="-2" cy="-21" rx="11" ry="8" fill="${armorDark}" stroke="${ink}" stroke-width="2.8"/>
      <ellipse cx="-1" cy="-21" rx="6" ry="4" fill="#22d3ee" opacity="0.8"/>
      <ellipse cx="-2" cy="21" rx="11" ry="8" fill="${armorDark}" stroke="${ink}" stroke-width="2.8"/>
      <ellipse cx="-1" cy="21" rx="6" ry="4" fill="#22d3ee" opacity="0.8"/>

      <!-- Arms & Plasma Rifle (or Interact/Loot gesture) -->
      ${
        interactReach > 0
          ? `
            <path d="M4 -17 Q18 -14 ${18 + interactReach} -5" fill="none" stroke="${armorMain}" stroke-width="8" stroke-linecap="round"/>
            <path d="M4 -17 Q18 -14 ${18 + interactReach} -5" fill="none" stroke="${ink}" stroke-width="2.5" stroke-linecap="round"/>
            <circle cx="${20 + interactReach}" cy="-5" r="5.5" fill="${skin}" stroke="${ink}" stroke-width="2.5"/>
            <path d="M4 17 Q16 14 ${16 + interactReach * 0.7} 7" fill="none" stroke="${armorMain}" stroke-width="8" stroke-linecap="round"/>
            <circle cx="${18 + interactReach * 0.7}" cy="7" r="5" fill="${skin}" stroke="${ink}" stroke-width="2.5"/>
            ${
              lootOrb
                ? `<circle cx="${28 + interactReach * 0.6}" cy="0" r="10" fill="#fbbf24" stroke="${ink}" stroke-width="2"/>
                   <circle cx="${28 + interactReach * 0.6}" cy="0" r="5" fill="#fef08a"/>`
                : `<circle cx="${26 + interactReach}" cy="-4" r="8" fill="none" stroke="#22d3ee" stroke-width="2.5"/>
                   <circle cx="${26 + interactReach}" cy="-4" r="3" fill="#a5f3fc"/>`
            }
          `
          : `
            <g transform="translate(${recoil + armStretch}, 0)">
              <!-- Left support arm -->
              <path d="M3 -18 Q15 -14 23 -3" fill="none" stroke="${armorMain}" stroke-width="7.5" stroke-linecap="round"/>
              <circle cx="24" cy="-3" r="5" fill="${skin}" stroke="${ink}" stroke-width="2.2"/>
              <!-- Right trigger arm -->
              <path d="M3 18 Q13 13 17 5" fill="none" stroke="${armorMain}" stroke-width="7.5" stroke-linecap="round"/>
              <circle cx="17" cy="5" r="5" fill="${skin}" stroke="${ink}" stroke-width="2.2"/>

              <!-- Plasma Carbine Rifle (Top-down profile pointing RIGHT +X) -->
              <rect x="11" y="-4" width="33" height="8" rx="3" fill="#0f172a" stroke="${ink}" stroke-width="2.5"/>
              <rect x="16" y="-2.5" width="21" height="5" rx="2" fill="#38bdf8"/>
              <rect x="24" y="-1.5" width="18" height="3" rx="1" fill="#cffafe"/>
              <rect x="38" y="-3.5" width="7" height="7" rx="1.5" fill="#334155" stroke="${ink}" stroke-width="2"/>
              ${
                reloadPhase > 0
                  ? `<g transform="translate(${reloadPhase === 1 ? 16 : reloadPhase === 2 ? 12 : reloadPhase === 3 ? 19 : 24}, ${reloadPhase <= 2 ? -14 : -9})">
                       <rect x="-4" y="-3" width="10" height="6" rx="2" fill="#22d3ee" stroke="${ink}" stroke-width="2"/>
                     </g>`
                  : ''
              }
              ${
                muzzleLevel > 0
                  ? `<g transform="translate(46, 0)">
                       <circle cx="5" cy="0" r="${muzzleLevel === 2 ? 14 : 9}" fill="#22d3ee" opacity="0.45"/>
                       <path d="M0 0 L18 -8 L10 0 L18 8 Z" fill="#67e8f9" stroke="#083344" stroke-width="1.2"/>
                       <circle cx="5" cy="0" r="${muzzleLevel === 2 ? 6 : 4}" fill="#ffffff"/>
                     </g>`
                  : ''
              }
              ${
                idx === 16 || idx === 17
                  ? `<circle cx="48" cy="0" r="2.5" fill="#22d3ee"/>`
                  : ''
              }
            </g>
          `
      }

      <!-- Alien Hero Head (strict top-down dome + glowing eyes + twin antennae) -->
      <g transform="translate(1, 0) rotate(${headRot})">
        <!-- Helmet / Cranium -->
        <ellipse cx="0" cy="0" rx="16" ry="15" fill="${skin}" stroke="${ink}" stroke-width="3"/>
        <ellipse cx="-2" cy="-3" rx="9" ry="7" fill="#6ee7b7" opacity="0.65"/>
        <!-- Helmet Rim / Collar -->
        <path d="M-14 -11 C-4 -16, 6 -14, 10 -10" fill="none" stroke="${armorMain}" stroke-width="4" stroke-linecap="round"/>
        <path d="M-14 11 C-4 16, 6 14, 10 10" fill="none" stroke="${armorMain}" stroke-width="4" stroke-linecap="round"/>
        <!-- Glowing Cyan Visor / Eyes pointing RIGHT (+X) -->
        ${
          visorBlink
            ? `<line x1="8" y1="-8" x2="11" y2="-4" stroke="#064e3b" stroke-width="2.5" stroke-linecap="round"/>
               <line x1="8" y1="8" x2="11" y2="4" stroke="#064e3b" stroke-width="2.5" stroke-linecap="round"/>`
            : `<path d="M7 -10 C15 -7, 15 7, 7 10 C10 4, 10 -4, 7 -10 Z" fill="#0f172a" stroke="${ink}" stroke-width="2"/>
               <ellipse cx="10" cy="-5" rx="2.8" ry="3.8" fill="#22d3ee"/>
               <ellipse cx="10" cy="5" rx="2.8" ry="3.8" fill="#22d3ee"/>
               <circle cx="11" cy="-5" r="1.2" fill="#ffffff"/>
               <circle cx="11" cy="5" r="1.2" fill="#ffffff"/>`
        }
        <!-- Twin Alien Antennae (curving backwards/outwards with glowing cyan bulbs) -->
        <path d="M-4 -10 Q-16 ${-20 + antennaSway * 0.4} -21 ${-17 + antennaSway * 0.5}" fill="none" stroke="${skinDark}" stroke-width="3.5" stroke-linecap="round"/>
        <circle cx="-21" cy="${-17 + antennaSway * 0.5}" r="4" fill="#22d3ee" stroke="${ink}" stroke-width="2"/>
        <path d="M-4 10 Q-16 ${20 - antennaSway * 0.4} -21 ${17 - antennaSway * 0.5}" fill="none" stroke="${skinDark}" stroke-width="3.5" stroke-linecap="round"/>
        <circle cx="-21" cy="${17 - antennaSway * 0.5}" r="4" fill="#22d3ee" stroke="${ink}" stroke-width="2"/>
      </g>

      ${hurtTint ? `<circle cx="0" cy="0" r="32" fill="none" stroke="#f43f5e" stroke-width="3.5" opacity="0.85"/>` : ''}
    </g>
  `;
}

function buildAlienHeroSheetSvg() {
  const frames = [];
  for (let i = 0; i < 40; i++) {
    frames.push(buildAlienHeroFrame(i));
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="640" viewBox="0 0 1024 640">${frames.join('\n')}</svg>`;
}

// ---------- Strict 90° Top-Down Enemy Sheets (6x4 grid of cellSize x cellSize, frames 0..23) ----------
const ENEMY_PALETTES = {
  // Zombies
  grunt: {
    kind: 'zombie',
    skin: '#84cc16',
    skinDark: '#4d7c0f',
    suit: '#475569',
    accent: '#a3e635',
    eye: '#fef08a',
    scale: 0.92,
  },
  heavy_trooper: {
    kind: 'brute_zombie',
    skin: '#7e22ce',
    skinDark: '#581c87',
    suit: '#334155',
    accent: '#fb923c',
    eye: '#fde047',
    scale: 1.15,
  },
  grenadier: {
    kind: 'blight_zombie',
    skin: '#65a30d',
    skinDark: '#3f6212',
    suit: '#312e81',
    accent: '#bef264',
    eye: '#ef4444',
    scale: 1.0,
  },
  // Aliens
  scout: {
    kind: 'alien_lurker',
    skin: '#06b6d4',
    skinDark: '#0e7490',
    suit: '#312e81',
    accent: '#f472b6',
    eye: '#fde047',
    scale: 0.9,
  },
  sniper_trooper: {
    kind: 'alien_spitter',
    skin: '#f59e0b',
    skinDark: '#b45309',
    suit: '#4c1d95',
    accent: '#a3e635',
    eye: '#fef08a',
    scale: 0.94,
  },
  elite_commander: {
    kind: 'alien_commander',
    skin: '#a855f7',
    skinDark: '#6b21a8',
    suit: '#1e1b4b',
    accent: '#22d3ee',
    eye: '#38bdf8',
    scale: 1.08,
  },
  key_carrier: {
    kind: 'alien_carrier',
    skin: '#10b981',
    skinDark: '#047857',
    suit: '#1e293b',
    accent: '#fbbf24',
    eye: '#fef08a',
    scale: 1.0,
  },
  // Bosses (192x192 cells)
  boss_juggernaut: {
    kind: 'boss_goliath',
    skin: '#dc2626',
    skinDark: '#7f1d1d',
    suit: '#1e293b',
    accent: '#fb923c',
    eye: '#fef08a',
    scale: 1.45,
  },
  boss_phantom: {
    kind: 'boss_phantom',
    skin: '#7c3aed',
    skinDark: '#4c1d95',
    suit: '#0f172a',
    accent: '#22d3ee',
    eye: '#67e8f9',
    scale: 1.4,
  },
  boss_dreadnought: {
    kind: 'boss_cyborg',
    skin: '#334155',
    skinDark: '#0f172a',
    suit: '#1e293b',
    accent: '#f43f5e',
    eye: '#fb7185',
    scale: 1.5,
  },
};

function buildEnemyFrame(id, pal, idx, cell) {
  const col = idx % 6;
  const row = Math.floor(idx / 6);
  const ox = col * cell;
  const oy = row * cell;
  const ink = '#07101f';

  let bob = 0;
  let rot = 0;
  let stride = 0;
  let lunge = 0;
  let clawSpread = 0;
  let windup = false;
  let rangedFlare = false;
  let hurt = false;
  let deadStage = 0;

  if (idx === 1) bob = 2;
  else if (idx >= 2 && idx <= 5) {
    stride = [10, 0, -10, 0][idx - 2];
    rot = [-5, 0, 5, 0][idx - 2];
  } else if (idx >= 6 && idx <= 9) {
    stride = [16, 4, -16, -4][idx - 6];
    rot = [-9, -3, 9, 3][idx - 6];
  } else if (idx === 10 || idx === 11) {
    rot = idx === 10 ? -20 : 20;
  } else if (idx === 12 || idx === 13) {
    windup = true;
    lunge = -6;
    clawSpread = 10;
  } else if (idx >= 14 && idx <= 16) {
    lunge = [12, 16, 6][idx - 14];
    clawSpread = [6, -6, 0][idx - 14];
  } else if (idx === 17 || idx === 18) {
    rangedFlare = true;
    lunge = idx === 17 ? -4 : 5;
  } else if (idx === 19 || idx === 20) {
    hurt = true;
    lunge = -8;
    rot = idx === 19 ? -14 : 14;
  } else if (idx >= 21) {
    deadStage = idx - 20; // 1..3
  }

  const skin = hurt ? '#fca5a5' : pal.skin;
  const suit = hurt ? '#ef4444' : pal.suit;
  const acc = pal.accent;

  if (deadStage > 0) {
    const op = [0.92, 0.72, 0.5][deadStage - 1];
    const r = [30, 75, 110][deadStage - 1];
    return `
      <g transform="translate(${ox + cell / 2}, ${oy + cell / 2}) rotate(${r}) scale(${pal.scale * 0.9})" opacity="${op}">
        <ellipse cx="0" cy="0" rx="26" ry="18" fill="${acc}" opacity="0.35"/>
        <ellipse cx="0" cy="0" rx="20" ry="15" fill="${suit}" stroke="${ink}" stroke-width="3"/>
        <circle cx="10" cy="0" r="13" fill="${skin}" stroke="${ink}" stroke-width="2.5"/>
        <circle cx="-12" cy="-12" r="5" fill="${acc}" opacity="0.6"/>
      </g>
    `;
  }

  const isCyborg = pal.kind === 'boss_cyborg';
  const isPhantom = pal.kind === 'boss_phantom';
  const isGoliath = pal.kind === 'boss_goliath';
  const isCarrier = pal.kind === 'alien_carrier';
  const isSpitter = pal.kind === 'alien_spitter';
  const isZombie = pal.kind.includes('zombie');

  return `
    <g transform="translate(${ox + cell / 2 + lunge}, ${oy + cell / 2 + bob * 0.4}) rotate(${rot}) scale(${pal.scale})">
      ${windup ? `<circle cx="0" cy="0" r="32" fill="none" stroke="${acc}" stroke-width="2.5" stroke-dasharray="6 4" opacity="0.9"/>` : ''}
      ${hurt ? `<circle cx="0" cy="0" r="32" fill="#f43f5e" opacity="0.32"/>` : ''}

      <!-- Feet / Legs / Spider-Mech Claws / Energy Cloak -->
      ${
        isCyborg
          ? `
            <path d="M-10 -18 L-24 -30 M-1 -20 L-3 -33 M10 -18 L24 -28" stroke="#64748b" stroke-width="5" stroke-linecap="round"/>
            <path d="M-10 18 L-24 30 M-1 20 L-3 33 M10 18 L24 28" stroke="#64748b" stroke-width="5" stroke-linecap="round"/>
            <circle cx="-24" cy="-30" r="3.5" fill="${acc}" stroke="${ink}" stroke-width="1.5"/>
            <circle cx="-24" cy="30" r="3.5" fill="${acc}" stroke="${ink}" stroke-width="1.5"/>
          `
          : isPhantom
            ? `
              <path d="M-4 -26 Q-26 -22 -28 0 Q-26 22 -4 26 Q-12 0 -4 -26 Z" fill="#4c1d95" stroke="${ink}" stroke-width="2.5"/>
              <path d="M-10 -19 Q-22 -14 -24 0 Q-22 14 -10 19" fill="none" stroke="#22d3ee" stroke-width="2.2" opacity="0.8"/>
            `
            : `
              <ellipse cx="${stride - 2}" cy="-13" rx="9" ry="5.5" fill="#0f172a" stroke="${ink}" stroke-width="2.2"/>
              <ellipse cx="${-stride - 2}" cy="13" rx="9" ry="5.5" fill="#0f172a" stroke="${ink}" stroke-width="2.2"/>
            `
      }

      <!-- Torso / Carapace / Mech Hull -->
      ${
        isCyborg
          ? `<polygon points="-20,-18 14,-22 24,-10 24,10 14,22 -20,18 -24,0" fill="#1e293b" stroke="${ink}" stroke-width="3"/>
             <circle cx="-8" cy="0" r="10" fill="#0f172a" stroke="${acc}" stroke-width="2.5"/>`
          : `<ellipse cx="0" cy="0" rx="${isGoliath ? 21 : 18}" ry="${isGoliath ? 26 : 23}" fill="${suit}" stroke="${ink}" stroke-width="3"/>`
      }
      ${
        isZombie
          ? `<circle cx="-8" cy="-12" r="6" fill="${acc}" stroke="${ink}" stroke-width="2"/>
             <circle cx="-11" cy="9" r="5" fill="${acc}" stroke="${ink}" stroke-width="2"/>`
          : isGoliath
            ? `<rect x="-18" y="-17" width="12" height="12" rx="3" fill="#fb923c" stroke="${ink}" stroke-width="2"/>
               <rect x="-18" y="5" width="12" height="12" rx="3" fill="#fb923c" stroke="${ink}" stroke-width="2"/>`
            : `<path d="M-12 -16 L4 -12 L8 0 L4 12 L-12 16 Z" fill="${pal.skinDark}" stroke="${ink}" stroke-width="2"/>`
      }

      ${
        isCarrier
          ? `<rect x="-24" y="-13" width="14" height="26" rx="4" fill="#fbbf24" stroke="${ink}" stroke-width="2.5"/>
             <circle cx="-17" cy="0" r="5" fill="#fef08a"/>`
          : ''
      }
      ${
        pal.kind === 'blight_zombie'
          ? `<circle cx="-16" cy="-7" r="9" fill="#a3e635" stroke="${ink}" stroke-width="2.5"/>
             <circle cx="-16" cy="7" r="8" fill="#bef264" stroke="${ink}" stroke-width="2.5"/>`
          : ''
      }
      ${
        isPhantom
          ? `<circle cx="-14" cy="-24" r="5" fill="#22d3ee" stroke="${ink}" stroke-width="2"/>
             <circle cx="-14" cy="24" r="5" fill="#22d3ee" stroke="${ink}" stroke-width="2"/>
             <circle cx="14" cy="-25" r="4.5" fill="#c084fc" stroke="${ink}" stroke-width="1.8"/>
             <circle cx="14" cy="25" r="4.5" fill="#c084fc" stroke="${ink}" stroke-width="1.8"/>`
          : ''
      }

      <!-- Outstretched Claws / Heavy Spiked Fists / Twin Cyborg Cannons -->
      ${
        isCyborg
          ? `<rect x="6" y="-22" width="26" height="8" rx="3" fill="#475569" stroke="${ink}" stroke-width="2.5"/>
             <rect x="26" y="-20" width="8" height="4" fill="#fb7185"/>
             <rect x="6" y="14" width="26" height="8" rx="3" fill="#475569" stroke="${ink}" stroke-width="2.5"/>
             <rect x="26" y="16" width="8" height="4" fill="#fb7185"/>`
          : `<g>
               <path d="M4 -19 Q18 ${-19 - clawSpread * 0.4} 26 ${-11 - clawSpread * 0.4}" fill="none" stroke="${skin}" stroke-width="${isGoliath ? 10 : 7.5}" stroke-linecap="round"/>
               <path d="M4 -19 Q18 ${-19 - clawSpread * 0.4} 26 ${-11 - clawSpread * 0.4}" fill="none" stroke="${ink}" stroke-width="2.5" stroke-linecap="round"/>
               <path d="M25 ${-12 - clawSpread * 0.4} L34 ${-9 - clawSpread * 0.4}" stroke="${acc}" stroke-width="4" stroke-linecap="round"/>

               <path d="M4 19 Q18 ${19 + clawSpread * 0.4} 26 ${11 + clawSpread * 0.4}" fill="none" stroke="${skin}" stroke-width="${isGoliath ? 10 : 7.5}" stroke-linecap="round"/>
               <path d="M4 19 Q18 ${19 + clawSpread * 0.4} 26 ${11 + clawSpread * 0.4}" fill="none" stroke="${ink}" stroke-width="2.5" stroke-linecap="round"/>
               <path d="M25 ${12 + clawSpread * 0.4} L34 ${9 + clawSpread * 0.4}" stroke="${acc}" stroke-width="4" stroke-linecap="round"/>
             </g>`
      }

      <!-- Head / Dome (Top-Down pointing RIGHT +X) -->
      ${
        isCyborg
          ? `<circle cx="4" cy="0" r="14" fill="#334155" stroke="${ink}" stroke-width="3"/>
             <circle cx="11" cy="0" r="6" fill="#f43f5e" stroke="${ink}" stroke-width="2"/>
             <circle cx="13" cy="0" r="2.5" fill="#fecdd3"/>`
          : `<ellipse cx="4" cy="0" rx="${isSpitter ? 17 : 14}" ry="${isGoliath ? 16 : 14}" fill="${skin}" stroke="${ink}" stroke-width="3"/>
             ${
               isZombie
                 ? `<path d="M-4 -6 Q4 -10 8 -4 Q2 2 -5 -1 Z" fill="${acc}" stroke="${ink}" stroke-width="1.5"/>`
                 : `<path d="M-8 -12 L4 -18 L2 -8 M-8 12 L4 18 L2 8" fill="${acc}" stroke="${ink}" stroke-width="2"/>`
             }
             ${
               isGoliath
                 ? `<path d="M6 -14 L18 -22 L12 -8 M6 14 L18 22 L12 8" fill="#fef08a" stroke="${ink}" stroke-width="2"/>`
                 : ''
             }
             <circle cx="12" cy="-5.5" r="3.4" fill="${pal.eye}" stroke="${ink}" stroke-width="1.5"/>
             <circle cx="12" cy="5.5" r="3.4" fill="${pal.eye}" stroke="${ink}" stroke-width="1.5"/>
             ${
               pal.kind === 'alien_lurker'
                 ? `<circle cx="7" cy="-9" r="2.2" fill="${pal.eye}"/><circle cx="7" cy="9" r="2.2" fill="${pal.eye}"/>`
                 : ''
             }
             ${
               isPhantom
                 ? `<circle cx="14" cy="0" r="2.8" fill="#22d3ee" stroke="${ink}" stroke-width="1.2"/>`
                 : ''
             }`
      }

      <!-- Ranged Bio/Plasma Spit/Shot Flare -->
      ${
        rangedFlare
          ? `<circle cx="28" cy="0" r="10" fill="${acc}" opacity="0.65"/>
             <circle cx="28" cy="0" r="5" fill="#ffffff"/>`
          : ''
      }
    </g>
  `;
}

function buildEnemySheetSvg(id, pal, cell) {
  const w = cell * 6;
  const h = cell * 4;
  const frames = [];
  for (let i = 0; i < 24; i++) {
    frames.push(buildEnemyFrame(id, pal, i, cell));
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${frames.join('\n')}</svg>`;
}

// ---------- Seamless 256x256 Sci-Fi Biome Tiles ----------
function buildTileSvg(biome) {
  const themes = {
    forest: { bg: '#10322e', p1: '#154b43', acc: '#2dd4bf', acc2: '#a855f7', line: '#0a2220' },
    city: { bg: '#182236', p1: '#21304b', acc: '#38bdf8', acc2: '#818cf8', line: '#0c1322' },
    base: { bg: '#1d283a', p1: '#26354d', acc: '#22d3ee', acc2: '#fbbf24', line: '#0d1522' },
    industrial: { bg: '#1b1f2e', p1: '#272d42', acc: '#f59e0b', acc2: '#22d3ee', line: '#0e111b' },
    desert: { bg: '#73381f', p1: '#8c4627', acc: '#fb923c', acc2: '#f43f5e', line: '#4d2211' },
    restricted: { bg: '#161129', p1: '#221940', acc: '#c084fc', acc2: '#f43f5e', line: '#0a0714' },
  };
  const c = themes[biome];
  return `
    <svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
      <rect width="256" height="256" fill="${c.bg}"/>
      ${
        biome === 'forest' || biome === 'desert'
          ? `
            <circle cx="48" cy="52" r="28" fill="${c.p1}" opacity="0.65"/>
            <circle cx="176" cy="180" r="36" fill="${c.p1}" opacity="0.6"/>
            <circle cx="212" cy="58" r="22" fill="${c.p1}" opacity="0.5"/>
            <circle cx="64" cy="204" r="24" fill="${c.p1}" opacity="0.55"/>
            <path d="M0 96 Q64 82 128 96 T256 96" fill="none" stroke="${c.line}" stroke-width="3" opacity="0.45"/>
            <path d="M0 216 Q64 202 128 216 T256 216" fill="none" stroke="${c.line}" stroke-width="3" opacity="0.4"/>
            <path d="M40 50 L45 40 M48 52 L54 42 M180 176 L186 165 M188 180 L194 170" stroke="${c.acc}" stroke-width="2.5" stroke-linecap="round" opacity="0.45"/>
            <circle cx="84" cy="70" r="4" fill="${c.acc}" opacity="0.6"/>
            <circle cx="192" cy="138" r="5" fill="${c.acc2}" opacity="0.55"/>
            <circle cx="38" cy="166" r="3.5" fill="${c.acc}" opacity="0.5"/>
            <circle cx="220" cy="222" r="4" fill="${c.acc2}" opacity="0.5"/>
          `
          : `
            <g stroke="${c.line}" stroke-width="3">
              <rect x="0" y="0" width="128" height="128" fill="${c.bg}"/>
              <rect x="128" y="0" width="128" height="128" fill="${c.p1}" opacity="0.55"/>
              <rect x="0" y="128" width="128" height="128" fill="${c.p1}" opacity="0.55"/>
              <rect x="128" y="128" width="128" height="128" fill="${c.bg}"/>
            </g>
            <g stroke="${c.acc}" stroke-width="2" opacity="0.28" fill="none">
              <path d="M16 16 L48 16 L58 26 L112 26"/>
              <path d="M144 144 L176 144 L188 156 L240 156"/>
              <circle cx="112" cy="26" r="3" fill="${c.acc}"/>
              <circle cx="240" cy="156" r="3" fill="${c.acc2}"/>
            </g>
            <g fill="${c.line}" opacity="0.7">
              <circle cx="12" cy="12" r="2.5"/><circle cx="116" cy="12" r="2.5"/>
              <circle cx="12" cy="116" r="2.5"/><circle cx="116" cy="116" r="2.5"/>
              <circle cx="140" cy="140" r="2.5"/><circle cx="244" cy="140" r="2.5"/>
              <circle cx="140" cy="244" r="2.5"/><circle cx="244" cy="244" r="2.5"/>
            </g>
          `
      }
    </svg>
  `;
}

// ---------- Top-Down Sci-Fi Props, Vaults & Events ----------
function buildPropsSvgs() {
  const ink = '#07101f';
  return {
    'environment/prop_tree.png': [128, 128, `
      <svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
        <circle cx="64" cy="64" r="52" fill="#0f766e" stroke="${ink}" stroke-width="4"/>
        <circle cx="46" cy="48" r="28" fill="#14b8a6" stroke="${ink}" stroke-width="3"/>
        <circle cx="82" cy="50" r="25" fill="#7c3aed" stroke="${ink}" stroke-width="3"/>
        <circle cx="62" cy="80" r="26" fill="#2dd4bf" stroke="${ink}" stroke-width="3"/>
        <circle cx="64" cy="64" r="14" fill="#a855f7" stroke="${ink}" stroke-width="3"/>
        <circle cx="59" cy="59" r="5" fill="#e9d5ff"/>
        <circle cx="38" cy="44" r="5" fill="#99f6e4"/>
        <circle cx="88" cy="54" r="4" fill="#67e8f9"/>
      </svg>
    `],
    'environment/prop_barrier.png': [128, 64, `
      <svg xmlns="http://www.w3.org/2000/svg" width="128" height="64" viewBox="0 0 128 64">
        <rect x="6" y="14" width="116" height="36" rx="8" fill="#1e293b" stroke="${ink}" stroke-width="4"/>
        <rect x="14" y="20" width="100" height="12" rx="4" fill="#334155"/>
        <rect x="18" y="23" width="92" height="6" rx="3" fill="#22d3ee"/>
        <rect x="14" y="38" width="22" height="7" rx="2" fill="#f59e0b"/>
        <rect x="92" y="38" width="22" height="7" rx="2" fill="#f59e0b"/>
      </svg>
    `],
    'environment/prop_ruin_wall.png': [128, 64, `
      <svg xmlns="http://www.w3.org/2000/svg" width="128" height="64" viewBox="0 0 128 64">
        <rect x="6" y="12" width="116" height="40" rx="6" fill="#312e81" stroke="${ink}" stroke-width="4"/>
        <rect x="12" y="18" width="46" height="28" rx="3" fill="#4338ca" stroke="${ink}" stroke-width="2"/>
        <rect x="64" y="18" width="52" height="28" rx="3" fill="#3730a3" stroke="${ink}" stroke-width="2"/>
        <path d="M22 32 L48 32 M78 26 L104 26 M82 38 L100 38" stroke="#22d3ee" stroke-width="3" stroke-linecap="round"/>
      </svg>
    `],
    'environment/prop_tank.png': [144, 112, `
      <svg xmlns="http://www.w3.org/2000/svg" width="144" height="112" viewBox="0 0 144 112">
        <rect x="16" y="14" width="112" height="84" rx="14" fill="#1e293b" stroke="${ink}" stroke-width="4"/>
        <rect x="10" y="10" width="124" height="22" rx="8" fill="#0f172a" stroke="${ink}" stroke-width="3"/>
        <rect x="10" y="80" width="124" height="22" rx="8" fill="#0f172a" stroke="${ink}" stroke-width="3"/>
        <circle cx="72" cy="56" r="24" fill="#334155" stroke="${ink}" stroke-width="3.5"/>
        <rect x="72" y="50" width="56" height="12" rx="4" fill="#475569" stroke="${ink}" stroke-width="3"/>
        <circle cx="72" cy="56" r="10" fill="#f43f5e"/>
        <circle cx="72" cy="56" r="5" fill="#fecdd3"/>
      </svg>
    `],
    'environment/prop_rock.png': [96, 96, `
      <svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">
        <polygon points="18,62 14,34 38,14 72,18 84,48 70,80 34,82" fill="#334155" stroke="${ink}" stroke-width="4"/>
        <polygon points="24,42 40,22 64,26 54,54 28,56" fill="#475569"/>
        <polygon points="56,30 74,22 72,46" fill="#22d3ee" stroke="${ink}" stroke-width="2.5"/>
        <polygon points="44,64 60,54 62,74" fill="#a855f7" stroke="${ink}" stroke-width="2.5"/>
      </svg>
    `],
    'environment/prop_crate.png': [80, 80, `
      <svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80">
        <rect x="10" y="10" width="60" height="60" rx="9" fill="#1d4ed8" stroke="${ink}" stroke-width="4"/>
        <rect x="18" y="18" width="44" height="44" rx="5" fill="#1e3a8a" stroke="${ink}" stroke-width="2"/>
        <line x1="18" y1="18" x2="62" y2="62" stroke="#22d3ee" stroke-width="3"/>
        <line x1="62" y1="18" x2="18" y2="62" stroke="#22d3ee" stroke-width="3"/>
        <circle cx="40" cy="40" r="8" fill="#38bdf8" stroke="${ink}" stroke-width="2.5"/>
      </svg>
    `],
    'environment/prop_warehouse.png': [144, 112, `
      <svg xmlns="http://www.w3.org/2000/svg" width="144" height="112" viewBox="0 0 144 112">
        <rect x="10" y="12" width="124" height="88" rx="10" fill="#1e293b" stroke="${ink}" stroke-width="4"/>
        <rect x="20" y="22" width="104" height="68" rx="6" fill="#334155" stroke="${ink}" stroke-width="2.5"/>
        <line x1="20" y1="44" x2="124" y2="44" stroke="#0f172a" stroke-width="3"/>
        <line x1="20" y1="68" x2="124" y2="68" stroke="#0f172a" stroke-width="3"/>
        <rect x="52" y="34" width="40" height="44" rx="5" fill="#0f172a" stroke="${ink}" stroke-width="2.5"/>
        <circle cx="72" cy="56" r="10" fill="#fbbf24"/>
      </svg>
    `],
    'environment/ruin_vault_locked.png': [112, 112, `
      <svg xmlns="http://www.w3.org/2000/svg" width="112" height="112" viewBox="0 0 112 112">
        <polygon points="24,10 88,10 102,56 88,102 24,102 10,56" fill="#1e1b4b" stroke="${ink}" stroke-width="4"/>
        <circle cx="56" cy="56" r="32" fill="#312e81" stroke="#a855f7" stroke-width="4"/>
        <circle cx="56" cy="56" r="18" fill="#0f172a" stroke="#22d3ee" stroke-width="3"/>
        <circle cx="56" cy="56" r="7" fill="#fbbf24"/>
      </svg>
    `],
    'environment/ruin_vault_opened.png': [112, 112, `
      <svg xmlns="http://www.w3.org/2000/svg" width="112" height="112" viewBox="0 0 112 112">
        <polygon points="24,10 88,10 102,56 88,102 24,102 10,56" fill="#064e3b" stroke="${ink}" stroke-width="4"/>
        <circle cx="56" cy="56" r="32" fill="#0f172a" stroke="#34d399" stroke-width="4"/>
        <circle cx="56" cy="56" r="16" fill="#10b981" opacity="0.45"/>
        <path d="M44 56 L53 65 L70 46" fill="none" stroke="#6ee7b7" stroke-width="5" stroke-linecap="round"/>
      </svg>
    `],
    'environment/evt_supply_drop.png': [96, 96, `
      <svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">
        <circle cx="48" cy="48" r="34" fill="#0284c7" stroke="${ink}" stroke-width="4"/>
        <polygon points="48,18 74,48 48,78 22,48" fill="#22d3ee" stroke="${ink}" stroke-width="3"/>
        <circle cx="48" cy="48" r="10" fill="#ffffff"/>
      </svg>
    `],
    'environment/evt_ambush.png': [96, 96, `
      <svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">
        <polygon points="48,10 86,80 10,80" fill="#dc2626" stroke="${ink}" stroke-width="4"/>
        <rect x="44" y="34" width="8" height="24" rx="3" fill="#fef08a"/>
        <circle cx="48" cy="68" r="5" fill="#fef08a"/>
      </svg>
    `],
    'environment/evt_survivor_rescue.png': [96, 96, `
      <svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">
        <circle cx="48" cy="48" r="36" fill="#1e293b" stroke="${ink}" stroke-width="4"/>
        <circle cx="48" cy="48" r="24" fill="none" stroke="#34d399" stroke-width="5" stroke-dasharray="10 6"/>
        <circle cx="48" cy="48" r="10" fill="#22d3ee"/>
      </svg>
    `],
    'environment/evt_equipment_warehouse.png': [96, 96, `
      <svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">
        <rect x="14" y="18" width="68" height="60" rx="10" fill="#7c3aed" stroke="${ink}" stroke-width="4"/>
        <rect x="24" y="28" width="48" height="40" rx="5" fill="#1e1b4b"/>
        <rect x="34" y="38" width="28" height="20" rx="3" fill="#fbbf24" stroke="${ink}" stroke-width="2.5"/>
      </svg>
    `],
  };
}

// ---------- Enterable Outpost Buildings & Interior Facilities ----------
function buildOutpostRoofSvg(doorState) {
  const ink = '#07101f';
  const doorVisual =
    doorState === 'closed'
      ? `<rect x="64" y="132" width="64" height="22" rx="4" fill="#334155" stroke="${ink}" stroke-width="3"/>
         <line x1="96" y1="132" x2="96" y2="154" stroke="#22d3ee" stroke-width="3"/>`
      : doorState === 'half'
        ? `<rect x="64" y="132" width="64" height="22" rx="4" fill="#091326" stroke="${ink}" stroke-width="3"/>
           <rect x="64" y="132" width="18" height="22" rx="3" fill="#475569" stroke="${ink}" stroke-width="2.5"/>
           <rect x="110" y="132" width="18" height="22" rx="3" fill="#475569" stroke="${ink}" stroke-width="2.5"/>
           <rect x="84" y="134" width="24" height="18" fill="#22d3ee" opacity="0.7"/>`
        : `<rect x="64" y="132" width="64" height="22" rx="4" fill="#062e3a" stroke="#22d3ee" stroke-width="3"/>
           <rect x="70" y="136" width="52" height="14" rx="2" fill="#67e8f9" opacity="0.85"/>`;

  return `
    <svg xmlns="http://www.w3.org/2000/svg" width="192" height="160" viewBox="0 0 192 160">
      <rect x="14" y="12" width="164" height="130" rx="16" fill="#1e293b" stroke="${ink}" stroke-width="5"/>
      <rect x="26" y="22" width="140" height="106" rx="10" fill="#27364f" stroke="${ink}" stroke-width="3"/>
      <!-- Sci-Fi Colony Roof Dome & Energy Vents -->
      <circle cx="96" cy="70" r="34" fill="#1d4ed8" stroke="${ink}" stroke-width="4"/>
      <circle cx="96" cy="70" r="20" fill="#22d3ee" stroke="${ink}" stroke-width="3"/>
      <circle cx="91" cy="64" r="7" fill="#cffafe"/>
      <rect x="36" y="34" width="22" height="72" rx="4" fill="#0f172a" stroke="${ink}" stroke-width="2.5"/>
      <rect x="41" y="42" width="12" height="56" rx="2" fill="#38bdf8" opacity="0.65"/>
      <rect x="134" y="34" width="22" height="72" rx="4" fill="#0f172a" stroke="${ink}" stroke-width="2.5"/>
      <rect x="139" y="42" width="12" height="56" rx="2" fill="#38bdf8" opacity="0.65"/>
      <!-- South Airlock Door -->
      ${doorVisual}
    </svg>
  `;
}

function buildInteriorAssetsSvgs() {
  const ink = '#07101f';
  return {
    'buildings/interior_floor.png': [256, 256, `
      <svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
        <rect width="256" height="256" fill="#0f1b2e"/>
        <g stroke="#1e293b" stroke-width="3">
          <rect x="0" y="0" width="64" height="64" fill="#14233b"/>
          <rect x="64" y="0" width="64" height="64" fill="#0f1b2e"/>
          <rect x="128" y="0" width="64" height="64" fill="#14233b"/>
          <rect x="192" y="0" width="64" height="64" fill="#0f1b2e"/>
          <rect x="0" y="64" width="64" height="64" fill="#0f1b2e"/>
          <rect x="64" y="64" width="64" height="64" fill="#14233b"/>
          <rect x="128" y="64" width="64" height="64" fill="#0f1b2e"/>
          <rect x="192" y="64" width="64" height="64" fill="#14233b"/>
          <rect x="0" y="128" width="64" height="64" fill="#14233b"/>
          <rect x="64" y="128" width="64" height="64" fill="#0f1b2e"/>
          <rect x="128" y="128" width="64" height="64" fill="#14233b"/>
          <rect x="192" y="128" width="64" height="64" fill="#0f1b2e"/>
          <rect x="0" y="192" width="64" height="64" fill="#0f1b2e"/>
          <rect x="64" y="192" width="64" height="64" fill="#14233b"/>
          <rect x="128" y="192" width="64" height="64" fill="#0f1b2e"/>
          <rect x="192" y="192" width="64" height="64" fill="#14233b"/>
        </g>
        <path d="M0 128 L256 128 M128 0 L128 256" stroke="#22d3ee" stroke-width="1.5" opacity="0.18"/>
      </svg>
    `],
    'buildings/interior_wall.png': [64, 64, `
      <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
        <rect x="2" y="2" width="60" height="60" rx="6" fill="#1e293b" stroke="${ink}" stroke-width="3"/>
        <rect x="10" y="10" width="44" height="44" rx="4" fill="#334155"/>
        <rect x="16" y="28" width="32" height="8" rx="2" fill="#22d3ee" opacity="0.55"/>
      </svg>
    `],
    'buildings/interior_console.png': [96, 64, `
      <svg xmlns="http://www.w3.org/2000/svg" width="96" height="64" viewBox="0 0 96 64">
        <rect x="8" y="10" width="80" height="44" rx="8" fill="#1e293b" stroke="${ink}" stroke-width="3.5"/>
        <rect x="16" y="16" width="64" height="24" rx="4" fill="#083344" stroke="#22d3ee" stroke-width="2"/>
        <line x1="22" y1="24" x2="54" y2="24" stroke="#67e8f9" stroke-width="3" stroke-linecap="round"/>
        <line x1="22" y1="32" x2="70" y2="32" stroke="#34d399" stroke-width="2.5" stroke-linecap="round"/>
        <circle cx="70" cy="24" r="4" fill="#fbbf24"/>
      </svg>
    `],
    'buildings/interior_chest.png': [72, 72, `
      <svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" viewBox="0 0 72 72">
        <rect x="10" y="14" width="52" height="44" rx="8" fill="#1d4ed8" stroke="${ink}" stroke-width="3.5"/>
        <rect x="16" y="20" width="40" height="32" rx="4" fill="#2563eb"/>
        <rect x="10" y="31" width="52" height="10" fill="#0f172a"/>
        <circle cx="36" cy="36" r="7" fill="#22d3ee" stroke="${ink}" stroke-width="2"/>
      </svg>
    `],
    'buildings/interior_chest_opened.png': [72, 72, `
      <svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" viewBox="0 0 72 72">
        <rect x="10" y="14" width="52" height="44" rx="8" fill="#1e293b" stroke="${ink}" stroke-width="3.5"/>
        <rect x="18" y="22" width="36" height="28" rx="4" fill="#091326"/>
        <path d="M26 36 L33 43 L47 29" fill="none" stroke="#34d399" stroke-width="4" stroke-linecap="round"/>
      </svg>
    `],
    'buildings/interior_cryopod.png': [72, 84, `
      <svg xmlns="http://www.w3.org/2000/svg" width="72" height="84" viewBox="0 0 72 84">
        <rect x="12" y="10" width="48" height="64" rx="16" fill="#0f172a" stroke="${ink}" stroke-width="3.5"/>
        <rect x="20" y="18" width="32" height="48" rx="12" fill="#06b6d4" opacity="0.65" stroke="#67e8f9" stroke-width="2"/>
        <ellipse cx="36" cy="42" rx="9" ry="15" fill="#34d399" opacity="0.75"/>
      </svg>
    `],
    'buildings/interior_exit_pad.png': [96, 64, `
      <svg xmlns="http://www.w3.org/2000/svg" width="96" height="64" viewBox="0 0 96 64">
        <rect x="8" y="8" width="80" height="48" rx="10" fill="#064e3b" stroke="${ink}" stroke-width="3.5"/>
        <rect x="16" y="14" width="64" height="36" rx="6" fill="#10b981" opacity="0.35" stroke="#34d399" stroke-width="2.5"/>
        <path d="M48 44 L36 28 L44 28 L44 18 L52 18 L52 28 L60 28 Z" fill="#6ee7b7"/>
      </svg>
    `],
  };
}

// ---------- Weapon Icons & VFX ----------
function buildWeaponAndVfxSvgs() {
  const ink = '#07101f';
  const weapon = (color, body) => `
    <svg xmlns="http://www.w3.org/2000/svg" width="128" height="64" viewBox="0 0 128 64">
      <g stroke="${ink}" stroke-width="3" stroke-linejoin="round">
        ${body(color)}
      </g>
    </svg>
  `;
  return {
    'weapons/plasma_pistol.png': [128, 64, weapon('#22d3ee', (c) => `
      <path d="M24 22 L86 22 L92 32 L48 34 L40 52 L24 52 Z" fill="#1e293b"/>
      <rect x="32" y="24" width="46" height="6" rx="2" fill="${c}"/>
    `)],
    'weapons/plasma_smg.png': [128, 64, weapon('#38bdf8', (c) => `
      <rect x="18" y="22" width="84" height="14" rx="4" fill="#1e293b"/>
      <rect x="50" y="34" width="12" height="20" rx="3" fill="#334155"/>
      <rect x="28" y="25" width="56" height="7" rx="2" fill="${c}"/>
    `)],
    'weapons/plasma_rifle.png': [128, 64, weapon('#22d3ee', (c) => `
      <rect x="10" y="22" width="104" height="14" rx="4" fill="#1d4ed8"/>
      <rect x="52" y="34" width="14" height="20" rx="3" fill="#0f172a"/>
      <rect x="28" y="25" width="74" height="6" rx="2" fill="${c}"/>
    `)],
    'weapons/plasma_shotgun.png': [128, 64, weapon('#fb923c', (c) => `
      <rect x="10" y="24" width="104" height="12" rx="4" fill="#334155"/>
      <rect x="44" y="34" width="42" height="8" rx="3" fill="${c}"/>
      <rect x="26" y="26" width="78" height="5" rx="2" fill="#fde047"/>
    `)],
    'weapons/rail_sniper.png': [128, 64, weapon('#c084fc', (c) => `
      <rect x="8" y="24" width="112" height="10" rx="3" fill="#312e81"/>
      <rect x="38" y="13" width="32" height="8" rx="3" fill="${c}"/>
      <rect x="20" y="27" width="94" height="4" rx="1.5" fill="#67e8f9"/>
    `)],
    'weapons/heavy_blaster.png': [128, 64, weapon('#34d399', (c) => `
      <rect x="12" y="18" width="100" height="22" rx="6" fill="#1e293b"/>
      <rect x="34" y="40" width="38" height="14" rx="3" fill="#0f172a"/>
      <rect x="24" y="23" width="78" height="10" rx="3" fill="${c}"/>
    `)],
    'vfx/muzzle_plasma.png': [64, 48, `
      <svg xmlns="http://www.w3.org/2000/svg" width="64" height="48" viewBox="0 0 64 48">
        <circle cx="24" cy="24" r="20" fill="#22d3ee" opacity="0.45"/>
        <path d="M6 24 L56 10 L32 24 L56 38 Z" fill="#67e8f9" stroke="#083344" stroke-width="2"/>
        <circle cx="22" cy="24" r="9" fill="#ffffff"/>
      </svg>
    `],
    'vfx/bullet_plasma.png': [36, 16, `
      <svg xmlns="http://www.w3.org/2000/svg" width="36" height="16" viewBox="0 0 36 16">
        <rect x="2" y="3" width="32" height="10" rx="5" fill="#22d3ee" stroke="#083344" stroke-width="1.5"/>
        <rect x="10" y="5" width="22" height="6" rx="3" fill="#ffffff"/>
      </svg>
    `],
    'vfx/bullet_enemy_bio.png': [28, 16, `
      <svg xmlns="http://www.w3.org/2000/svg" width="28" height="16" viewBox="0 0 28 16">
        <rect x="3" y="3" width="22" height="10" rx="5" fill="#84cc16" stroke="#1a2e05" stroke-width="1.5"/>
        <circle cx="18" cy="8" r="3.5" fill="#fef08a"/>
      </svg>
    `],
    'vfx/contact_shadow.png': [96, 64, `
      <svg xmlns="http://www.w3.org/2000/svg" width="96" height="64" viewBox="0 0 96 64">
        <defs>
          <radialGradient id="sg" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#050914" stop-opacity="0.6"/>
            <stop offset="65%" stop-color="#050914" stop-opacity="0.28"/>
            <stop offset="100%" stop-color="#050914" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <ellipse cx="48" cy="32" rx="44" ry="28" fill="url(#sg)"/>
      </svg>
    `],
  };
}

async function runPool(tasks, concurrency = 6) {
  let i = 0;
  async function worker() {
    while (i < tasks.length) {
      const task = tasks[i++];
      await task();
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
}

async function main() {
  await ensureDirs();

  const tasks = [];
  tasks.push(() => copyGeneratedUiAssets());

  // Player spritesheet (8x5 of 128x128 = 1024x640)
  tasks.push(() => renderSvgToPng(buildAlienHeroSheetSvg(), 'player/alien_hero_sheet.png', 1024, 640));

  // Enemy & Boss spritesheets
  for (const [id, pal] of Object.entries(ENEMY_PALETTES)) {
    const isBoss = id.startsWith('boss_');
    const isZombie = pal.kind.includes('zombie');
    const cell = isBoss ? 192 : 128;
    const rel = isBoss
      ? `bosses/${id}_sheet.png`
      : isZombie
        ? `enemies/zombies/${id}_sheet.png`
        : `enemies/aliens/${id}_sheet.png`;
    tasks.push(() => renderSvgToPng(buildEnemySheetSvg(id, pal, cell), rel, cell * 6, cell * 4));
  }

  // Biomes
  for (const b of ['forest', 'city', 'base', 'industrial', 'desert', 'restricted']) {
    tasks.push(() => renderSvgToPng(buildTileSvg(b), `environment/tile_${b}.png`, 256, 256));
  }

  // Outpost roof frames
  tasks.push(() => renderSvgToPng(buildOutpostRoofSvg('closed'), 'buildings/building_outpost_closed.png', 192, 160));
  tasks.push(() => renderSvgToPng(buildOutpostRoofSvg('half'), 'buildings/building_outpost_door_half.png', 192, 160));
  tasks.push(() => renderSvgToPng(buildOutpostRoofSvg('open'), 'buildings/building_outpost_open.png', 192, 160));

  // Props, Vaults, Events, Interiors, Weapons, VFX
  const allSingles = {
    ...buildPropsSvgs(),
    ...buildInteriorAssetsSvgs(),
    ...buildWeaponAndVfxSvgs(),
  };
  for (const [rel, [w, h, svg]] of Object.entries(allSingles)) {
    tasks.push(() => renderSvgToPng(svg, rel, w, h));
  }

  await runPool(tasks, 8);
  await fs.rm(TMP, { recursive: true, force: true });
  console.log(`Generated ${tasks.length} sci-fi cartoon assets cleanly under ${OUT}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
