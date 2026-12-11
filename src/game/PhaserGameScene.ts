import Phaser from 'phaser';
import { ABILITIES_CATALOG } from '../data/abilities';
import { ENEMIES_CATALOG } from '../data/enemies';
import { instantiateEquipment } from '../data/equipment';
import { getStageConfig } from '../data/stages';
import { WEAPONS_CATALOG } from '../data/weapons';
import {
  formatTemplate,
  getLocalizedRuinName,
  getLocalizedStageTitle,
  getTranslations,
} from '../i18n';
import { audioSystem } from '../systems/audioSystem';
import { computeAdaptiveZoom } from '../systems/cameraMath';
import { buildStageResult } from '../systems/rewardSettlement';
import { computePlayerStats } from '../systems/statCalculator';
import { CHUNK_SIZE, GeneratedChunk, ObstacleRect, generateChunk } from '../systems/worldGenerator';
import {
  AbilityId,
  ComputedPlayerStats,
  EnemyConfig,
  EquipmentItem,
  HudSnapshot,
  KeyType,
  Rarity,
  RuinData,
  SaveData,
  StageConfig,
  StageResult,
  TempUpgradeOption,
  WeatherType,
  WorldEventData,
} from '../types/game';
import { bakePlayerTexture, ensureBaseTextures } from './textures/TextureFactory';
import {
  AMBUSH_TRIGGER_RADIUS,
  ActiveWorldEventState,
  RESCUE_HOLD_DURATION_SEC,
  RESCUE_ZONE_RADIUS,
  SUPPLY_HOLD_DURATION_SEC,
  SUPPLY_ZONE_RADIUS,
  advanceTimedEventState,
  buildEventCompletionReward,
  createActiveEventState,
  getAmbushSpawnIds,
  getRescueWaveIds,
  openWarehouseCache,
} from './worldEvents';

function getRuinNameIndex(r: RuinData): number {
  if (typeof r.nameIndex === 'number') return r.nameIndex;
  let h = 0;
  for (let i = 0; i < r.id.length; i++) {
    h = (h * 31 + r.id.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

type PlayerDirectionRow = 'e' | 'se' | 's' | 'nw' | 'n';

function mapAngleToDirection(angleRad: number): { dir: PlayerDirectionRow; flipX: boolean } {
  const deg = (angleRad * 180) / Math.PI;
  if (deg >= -22.5 && deg < 22.5) return { dir: 'e', flipX: false };
  if (deg >= 22.5 && deg < 67.5) return { dir: 'se', flipX: false };
  if (deg >= 67.5 && deg < 112.5) return { dir: 's', flipX: false };
  if (deg >= 112.5 && deg < 157.5) return { dir: 'se', flipX: true };
  if (deg >= 157.5 || deg < -157.5) return { dir: 'e', flipX: true };
  if (deg >= -157.5 && deg < -112.5) return { dir: 'nw', flipX: false };
  if (deg >= -112.5 && deg < -67.5) return { dir: 'n', flipX: false };
  return { dir: 'nw', flipX: true };
}

export interface GameBridge {
  getSaveData: () => SaveData;
  onHudUpdate: (hud: HudSnapshot) => void;
  onCheckpointChoices: () => void;
  onStageFinished: (result: StageResult) => void;
  onCollectLoot: (payload: {
    coins?: number;
    gems?: number;
    score?: number;
    materials?: number;
    key?: KeyType;
    item?: EquipmentItem;
    ruinOpenedId?: string;
    ruinKeyUsed?: KeyType;
    ruinDiscoveredId?: string;
    eventCompletedId?: string;
    kills?: number;
    elites?: number;
    bosses?: number;
    damageDealt?: number;
  }) => void;
  onToast: (message: string, tone?: 'info' | 'loot' | 'warning') => void;
}

interface ActiveEnemy {
  uid: number;
  cfg: EnemyConfig;
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Image;
  hpBg: Phaser.GameObjects.Rectangle;
  hpFill: Phaser.GameObjects.Rectangle;
  health: number;
  maxHealth: number;
  isMissionEnemy: boolean;
  ambushEventId?: string;
  attackCooldown: number;
  specialCooldown: number;
  attackAnimTimer: number;
  phase: number;
  hitFlashTimer: number;
  slowTimer: number;
  alive: boolean;
}

interface ActiveBullet {
  sprite: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  damage: number;
  isCrit: boolean;
  fromPlayer: boolean;
  lifeMs: number;
  pierceLeft: number;
  hitIds: Set<number>;
  slowsTarget: boolean;
  ignoreArmorPct: number;
  active: boolean;
}

interface LoadedChunkVisuals {
  data: GeneratedChunk;
  groundTile: Phaser.GameObjects.TileSprite;
  ambientGraphics: Phaser.GameObjects.Graphics;
  obstacleSprites: Phaser.GameObjects.Image[];
  ruinSprite?: Phaser.GameObjects.Image;
  ruinLabel?: Phaser.GameObjects.Text;
  eventSprite?: Phaser.GameObjects.Image;
  eventLabel?: Phaser.GameObjects.Text;
  warehouseCrateSprites?: Phaser.GameObjects.Image[];
}

export class PhaserGameScene extends Phaser.Scene {
  private bridge!: GameBridge;
  private stageConfig!: StageConfig;
  private stats!: ComputedPlayerStats;

  private playerShadow!: Phaser.GameObjects.Image;
  private playerSprite!: Phaser.GameObjects.Sprite;
  private playerAimAngle = 0;
  private playerShootAnimTimer = 0;
  private aimLaser!: Phaser.GameObjects.Graphics;
  private muzzleSprite!: Phaser.GameObjects.Image;
  private targetReticle!: Phaser.GameObjects.Graphics;
  private reloadBg!: Phaser.GameObjects.Rectangle;
  private reloadFill!: Phaser.GameObjects.Rectangle;
  private droneSprite: Phaser.GameObjects.Image | null = null;

  private worldLayer!: Phaser.GameObjects.Container;
  private eventZoneGraphics!: Phaser.GameObjects.Graphics;
  private weatherGraphics!: Phaser.GameObjects.Graphics;
  private nightOverlay!: Phaser.GameObjects.Graphics;

  private loadedChunks = new Map<string, LoadedChunkVisuals>();
  private persistentRuins = new Map<string, RuinData>();
  private persistentEvents = new Map<string, WorldEventData>();
  private completedEvents = new Set<string>();
  private activeWorldEvent: ActiveWorldEventState | null = null;
  private warehouseStates = new Map<string, ActiveWorldEventState>();

  private enemies: ActiveEnemy[] = [];
  private nextEnemyUid = 1;
  private bullets: ActiveBullet[] = [];
  private activeTelegraphs: Array<{
    x: number;
    y: number;
    radius: number;
    timer: number;
    duration: number;
    damage: number;
    graphics: Phaser.GameObjects.Graphics;
  }> = [];

  // Input state
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: {
    w: Phaser.Input.Keyboard.Key;
    a: Phaser.Input.Keyboard.Key;
    s: Phaser.Input.Keyboard.Key;
    d: Phaser.Input.Keyboard.Key;
    q: Phaser.Input.Keyboard.Key;
    e: Phaser.Input.Keyboard.Key;
    f: Phaser.Input.Keyboard.Key;
  };
  private mobileMoveVec = { x: 0, y: 0 };
  private mouseFireHeld = false;
  private touchFireHeld = false;

  // Combat & Stage State
  private paused = false;
  private stageEnded = false;
  private hitstopMs = 0;
  private shakeIntensity = 0;

  private playerHealth = 100;
  private ammo = 5;
  private isReloading = false;
  private reloadElapsed = 0;
  private fireCooldown = 0;
  private recoilKick = 0;
  private hurtFlashTimer = 0;
  private heavyRegenAccum = 0;

  private lockedEnemy: ActiveEnemy | null = null;
  private tempUpgrades: TempUpgradeOption[] = [];
  private adrenalineTimer = 0;
  private droneTimer = 0;
  private droneFireCooldown = 0;
  private abilityCooldowns: Record<AbilityId, number> = {
    grenade: 0,
    medkit: 0,
    drone: 0,
    airstrike: 0,
    adrenaline: 0,
  };

  // Stage wave tracking
  private currentWaveIdx = 0;
  private bossSpawned = false;
  private bossDefeated = false;
  private stageElapsedSec = 0;
  private timeRemainingSec = 330;

  // Session metrics
  private sessionKills = 0;
  private sessionElites = 0;
  private sessionDamageDealt = 0;
  private sessionDamageReceived = 0;
  private sessionCoins = 0;
  private sessionGems = 0;
  private sessionScore = 0;
  private sessionMaterials = 0;
  private sessionLoot: EquipmentItem[] = [];

  private hudAccumMs = 0;
  private weatherParticles: Array<{ x: number; y: number; len: number; speed: number }> = [];

  constructor() {
    super({ key: 'PlayScene' });
  }

  public configure(bridge: GameBridge) {
    this.bridge = bridge;
  }

  public setMobileMove(vx: number, vy: number) {
    this.mobileMoveVec.x = vx;
    this.mobileMoveVec.y = vy;
  }

  public setTouchFire(held: boolean) {
    this.touchFireHeld = held;
  }

  public isSceneActive(): boolean {
    const texManager = this.textures as (Phaser.Textures.TextureManager & { game?: unknown }) | undefined;
    return Boolean(
      this.bridge &&
        this.sys &&
        this.sys.isActive() &&
        this.game &&
        texManager?.game &&
        this.playerSprite?.scene
    );
  }

  private canMutateScene(): boolean {
    const texManager = this.textures as (Phaser.Textures.TextureManager & { game?: unknown }) | undefined;
    return Boolean(
      this.bridge &&
        this.sys &&
        this.game &&
        texManager?.game &&
        this.playerSprite?.scene
    );
  }

  public preload() {
    this.load.on('loaderror', (file: { key?: string; src?: string }) => {
      console.warn('Sprite asset failed to preload, falling back gracefully:', file?.key ?? file?.src);
    });

    this.load.spritesheet('sheet_player', '/assets/sprites/player_sheet.png', {
      frameWidth: 128,
      frameHeight: 128,
    });

    Object.values(ENEMIES_CATALOG).forEach((cfg) => {
      const fSize = cfg.isBoss ? 192 : 128;
      this.load.spritesheet(`sheet_enemy_${cfg.id}`, `/assets/sprites/enemies/${cfg.id}_sheet.png`, {
        frameWidth: fSize,
        frameHeight: fSize,
      });
    });

    (['forest', 'city', 'base', 'industrial', 'desert', 'restricted'] as const).forEach((biome) => {
      this.load.image(`tex_ground_${biome}`, `/assets/sprites/tiles/${biome}.png`);
    });

    (['tree', 'ruin_wall', 'barrier', 'warehouse', 'tank', 'rock', 'crate'] as const).forEach((kind) => {
      this.load.image(`tex_obs_${kind}`, `/assets/sprites/props/${kind}.png`);
    });

    this.load.image('tex_ruin_locked', '/assets/sprites/props/ruin_locked.png');
    this.load.image('tex_ruin_opened', '/assets/sprites/props/ruin_opened.png');

    (['supply_drop', 'ambush', 'survivor_rescue', 'equipment_warehouse'] as const).forEach((evType) => {
      this.load.image(`tex_evt_${evType}`, `/assets/sprites/props/${evType}.png`);
    });
  }

  private registerSpriteAnimations() {
    if (this.textures.exists('sheet_player')) {
      const dirs: Array<{ dir: Exclude<PlayerDirectionRow, 'n'>; row: number }> = [
        { dir: 'e', row: 0 },
        { dir: 'se', row: 1 },
        { dir: 's', row: 2 },
        { dir: 'nw', row: 3 },
      ];
      for (const { dir, row } of dirs) {
        const b = row * 8;
        if (!this.anims.exists(`player_idle_${dir}`)) {
          this.anims.create({
            key: `player_idle_${dir}`,
            frames: this.anims.generateFrameNumbers('sheet_player', { frames: [b, b + 1] }),
            frameRate: 3,
            repeat: -1,
          });
        }
        if (!this.anims.exists(`player_walk_${dir}`)) {
          this.anims.create({
            key: `player_walk_${dir}`,
            frames: this.anims.generateFrameNumbers('sheet_player', { frames: [b + 2, b + 3, b + 4, b + 5] }),
            frameRate: 10,
            repeat: -1,
          });
        }
        if (!this.anims.exists(`player_shoot_${dir}`)) {
          this.anims.create({
            key: `player_shoot_${dir}`,
            frames: this.anims.generateFrameNumbers('sheet_player', { frames: [b + 6, b + 2] }),
            frameRate: 14,
            repeat: 0,
          });
        }
        if (!this.anims.exists(`player_reload_${dir}`)) {
          this.anims.create({
            key: `player_reload_${dir}`,
            frames: this.anims.generateFrameNumbers('sheet_player', { frames: [b + 7, b] }),
            frameRate: 4,
            repeat: -1,
          });
        }
      }

      if (!this.anims.exists('player_idle_n')) {
        this.anims.create({
          key: 'player_idle_n',
          frames: this.anims.generateFrameNumbers('sheet_player', { frames: [32] }),
          frameRate: 2,
          repeat: -1,
        });
      }
      if (!this.anims.exists('player_walk_n')) {
        this.anims.create({
          key: 'player_walk_n',
          frames: this.anims.generateFrameNumbers('sheet_player', { frames: [32, 33, 34, 35] }),
          frameRate: 10,
          repeat: -1,
        });
      }
      if (!this.anims.exists('player_shoot_n')) {
        this.anims.create({
          key: 'player_shoot_n',
          frames: this.anims.generateFrameNumbers('sheet_player', { frames: [33, 32] }),
          frameRate: 14,
          repeat: 0,
        });
      }
      if (!this.anims.exists('player_reload_n')) {
        this.anims.create({
          key: 'player_reload_n',
          frames: this.anims.generateFrameNumbers('sheet_player', { frames: [35, 32] }),
          frameRate: 4,
          repeat: -1,
        });
      }
      if (!this.anims.exists('player_hurt')) {
        this.anims.create({
          key: 'player_hurt',
          frames: this.anims.generateFrameNumbers('sheet_player', { frames: [36, 37] }),
          frameRate: 12,
          repeat: 0,
        });
      }
      if (!this.anims.exists('player_death')) {
        this.anims.create({
          key: 'player_death',
          frames: this.anims.generateFrameNumbers('sheet_player', { frames: [38, 39] }),
          frameRate: 6,
          repeat: 0,
        });
      }
    }

    Object.values(ENEMIES_CATALOG).forEach((cfg) => {
      const sheetKey = `sheet_enemy_${cfg.id}`;
      if (!this.textures.exists(sheetKey)) return;
      if (!this.anims.exists(`enemy_idle_${cfg.id}`)) {
        this.anims.create({
          key: `enemy_idle_${cfg.id}`,
          frames: this.anims.generateFrameNumbers(sheetKey, { frames: [0] }),
          frameRate: 2,
          repeat: -1,
        });
      }
      if (!this.anims.exists(`enemy_walk_${cfg.id}`)) {
        this.anims.create({
          key: `enemy_walk_${cfg.id}`,
          frames: this.anims.generateFrameNumbers(sheetKey, { frames: [1, 0, 2, 0] }),
          frameRate: 7,
          repeat: -1,
        });
      }
      if (!this.anims.exists(`enemy_attack_${cfg.id}`)) {
        this.anims.create({
          key: `enemy_attack_${cfg.id}`,
          frames: this.anims.generateFrameNumbers(sheetKey, { frames: [3, 0] }),
          frameRate: 10,
          repeat: 0,
        });
      }
    });
  }

  public triggerAbilitySlot(slotIndex: 0 | 1) {
    if (!this.canMutateScene() || this.paused || this.stageEnded) return;
    const save = this.bridge.getSaveData();
    const abilityId = save.equippedAbilities[slotIndex];
    this.activateAbility(abilityId);
  }

  public triggerInteract() {
    if (!this.canMutateScene() || this.paused || this.stageEnded) return;
    this.tryInteractNearby();
  }

  public applyTempUpgrade(option: TempUpgradeOption) {
    if (!this.canMutateScene()) return;
    this.tempUpgrades.push(option);
    this.recomputeStats();
    if (option.healPct) {
      this.playerHealth = Math.min(this.stats.maxHealth, this.playerHealth + Math.round(this.stats.maxHealth * option.healPct));
    }
    this.paused = false;
    audioSystem.playLootChime();
    const save = this.bridge.getSaveData();
    const t = getTranslations(save.settings.language);
    const localizedTitle = t.catalog.tempUpgrades[option.id]?.title ?? option.title;
    this.bridge.onToast(formatTemplate(t.notifications.tempUpgrade, { title: localizedTitle }), 'loot');
  }

  public setSimulationPaused(paused: boolean) {
    if (!this.sys || !this.game) return;
    this.paused = paused;
    if (paused) {
      this.mouseFireHeld = false;
      this.touchFireHeld = false;
    }
  }

  private applyCameraZoom(save: SaveData) {
    if (!this.cameras?.main || !this.scale) return;
    const zoom = computeAdaptiveZoom(this.scale.width, this.scale.height, save.settings.cameraZoom);
    this.cameras.main.setZoom(zoom);
  }

  private yDepth(y: number): number {
    return 10 + (0.5 + Math.atan(y / 2500) / Math.PI) * 2;
  }

  public refreshPlayerAppearanceAndStats() {
    if (!this.canMutateScene()) return;
    const save = this.bridge.getSaveData();
    const t = getTranslations(save.settings.language);
    const fontFamily = t.meta.dir === 'rtl' ? 'Vazirmatn, sans-serif' : 'Plus Jakarta Sans, sans-serif';
    const playerKey = bakePlayerTexture(this, save);
    if (this.playerSprite.texture.key !== playerKey) {
      this.playerSprite.setTexture(playerKey, 0);
    }
    this.applyCameraZoom(save);
    this.recomputeStats();

    for (const vis of this.loadedChunks.values()) {
      if (vis.ruinLabel && vis.data.ruin) {
        const r = this.persistentRuins.get(vis.data.ruin.id) ?? vis.data.ruin;
        const text = r.opened
          ? t.hud.openedRuinLabel
          : getLocalizedRuinName(save.settings.language, r.ruinType, getRuinNameIndex(r));
        vis.ruinLabel.setText(text).setStyle({ fontFamily });
      }
      if (vis.eventLabel && vis.data.event && !this.completedEvents.has(vis.data.event.id)) {
        const title = t.catalog.eventTitles[vis.data.event.type] ?? vis.data.event.title;
        vis.eventLabel.setText(title).setStyle({ fontFamily });
      }
    }
    this.pushHudSnapshot();
  }

  public startNewStage(stageNumber: number) {
    if (!this.canMutateScene()) return;
    this.clearStageEntities();
    const save = this.bridge.getSaveData();
    this.stageConfig = getStageConfig(stageNumber);
    this.completedEvents = new Set(save.completedWorldEvents ?? []);
    this.activeWorldEvent = null;
    this.warehouseStates.clear();
    this.eventZoneGraphics?.clear();

    this.tempUpgrades = [];
    this.adrenalineTimer = 0;
    this.droneTimer = 0;
    this.abilityCooldowns = { grenade: 0, medkit: 0, drone: 0, airstrike: 0, adrenaline: 0 };

    this.recomputeStats();
    this.playerHealth = this.stats.maxHealth;
    this.ammo = this.stats.magazineCapacity;
    this.isReloading = false;
    this.reloadElapsed = 0;

    this.currentWaveIdx = 0;
    this.bossSpawned = false;
    this.bossDefeated = false;
    this.stageEnded = false;
    this.paused = false;
    this.stageElapsedSec = 0;
    this.timeRemainingSec = this.stageConfig.timeLimitSeconds;

    this.sessionKills = 0;
    this.sessionElites = 0;
    this.sessionDamageDealt = 0;
    this.sessionDamageReceived = 0;
    this.sessionCoins = 0;
    this.sessionGems = 0;
    this.sessionScore = 0;
    this.sessionMaterials = 0;
    this.sessionLoot = [];

    const playerKey = bakePlayerTexture(this, save);
    this.playerSprite.setTexture(playerKey, 0);
    this.playerSprite.setDisplaySize(76, 76);
    this.playerSprite.setRotation(0);
    this.playerSprite.setFlipX(false);
    this.playerSprite.clearTint();
    this.playerSprite.setPosition(0, 0);
    this.playerShadow.setPosition(0, 20).setVisible(save.settings.shadowsEnabled);
    this.playerAimAngle = 0;
    this.playerShootAnimTimer = 0;

    this.cameras.main.centerOn(0, 0);
    this.applyCameraZoom(save);

    this.updateChunksAroundPlayer();
    this.spawnCurrentWave();
    this.pushHudSnapshot();
  }

  public create() {
    ensureBaseTextures(this);
    this.registerSpriteAnimations();
    const save = this.bridge.getSaveData();
    const playerKey = bakePlayerTexture(this, save);

    this.worldLayer = this.add.container(0, 0).setDepth(1);
    this.eventZoneGraphics = this.add.graphics().setDepth(4);
    this.aimLaser = this.add.graphics().setDepth(9.5);

    this.playerShadow = this.add.image(0, 20, 'tex_contact_shadow').setDisplaySize(44, 24).setDepth(9);
    this.playerSprite = this.add.sprite(0, 0, playerKey, 0).setDisplaySize(76, 76).setDepth(this.yDepth(0));
    this.targetReticle = this.add.graphics().setDepth(15);
    this.muzzleSprite = this.add.image(0, 0, 'tex_muzzle').setDepth(14).setVisible(false);
    this.reloadBg = this.add.rectangle(0, 34, 42, 6, 0x09090b, 0.85).setDepth(16).setVisible(false);
    this.reloadFill = this.add.rectangle(0, 34, 40, 4, 0xf59e0b, 1).setDepth(17).setVisible(false);

    this.weatherGraphics = this.add.graphics().setScrollFactor(0).setDepth(30);
    this.nightOverlay = this.add.graphics().setScrollFactor(0).setDepth(28);

    for (let i = 0; i < 95; i++) {
      this.weatherParticles.push({
        x: Math.random() * 1600,
        y: Math.random() * 1000,
        len: 10 + Math.random() * 14,
        speed: 360 + Math.random() * 240,
      });
    }

    this.cameras.main.startFollow(this.playerSprite, true, 0.14, 0.14);
    this.applyCameraZoom(save);
    this.scale.on('resize', () => {
      if (!this.bridge || !this.cameras?.main) return;
      this.applyCameraZoom(this.bridge.getSaveData());
    });

    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.wasd = {
        w: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        a: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        s: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
        d: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
        q: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.Q),
        e: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E),
        f: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.F),
      };
      this.wasd.q.on('down', () => this.triggerAbilitySlot(0));
      this.wasd.e.on('down', () => this.triggerAbilitySlot(1));
      this.wasd.f.on('down', () => this.triggerInteract());
    }

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.paused || this.stageEnded) return;
      if (pointer.wasTouch) return;
      if (pointer.leftButtonDown()) {
        this.mouseFireHeld = true;
      }
    });
    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (!pointer.wasTouch) {
        this.mouseFireHeld = false;
      }
    });
    window.addEventListener('blur', this.handleWindowBlur);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener('blur', this.handleWindowBlur);
    });
    this.events.once(Phaser.Scenes.Events.DESTROY, () => {
      window.removeEventListener('blur', this.handleWindowBlur);
    });

    this.startNewStage(save.currentStage);
  }

  private handleWindowBlur = () => {
    this.mouseFireHeld = false;
    this.touchFireHeld = false;
    this.mobileMoveVec.x = 0;
    this.mobileMoveVec.y = 0;
  };

  public shutdown() {
    window.removeEventListener('blur', this.handleWindowBlur);
  }

  private recomputeStats() {
    const save = this.bridge.getSaveData();
    this.stats = computePlayerStats(save, this.tempUpgrades, this.adrenalineTimer > 0);
  }

  private clearStageEntities() {
    for (const e of this.enemies) {
      e.sprite.destroy();
      e.shadow.destroy();
      e.hpBg.destroy();
      e.hpFill.destroy();
    }
    this.enemies = [];
    for (const b of this.bullets) {
      b.sprite.destroy();
    }
    this.bullets = [];
    for (const t of this.activeTelegraphs) {
      t.graphics.destroy();
    }
    this.activeTelegraphs = [];
    if (this.droneSprite) {
      this.droneSprite.destroy();
      this.droneSprite = null;
    }
    for (const chunk of this.loadedChunks.values()) {
      this.destroyChunkVisuals(chunk);
    }
    this.loadedChunks.clear();
    this.persistentRuins.clear();
    this.persistentEvents.clear();
    this.warehouseStates.clear();
    this.activeWorldEvent = null;
    this.eventZoneGraphics?.clear();
    this.aimLaser?.clear();
    this.lockedEnemy = null;
  }

  private destroyChunkVisuals(vis: LoadedChunkVisuals) {
    vis.groundTile.destroy();
    vis.ambientGraphics.destroy();
    vis.obstacleSprites.forEach((s) => s.destroy());
    vis.ruinSprite?.destroy();
    vis.ruinLabel?.destroy();
    vis.eventSprite?.destroy();
    vis.eventLabel?.destroy();
    vis.warehouseCrateSprites?.forEach((c) => c.destroy());
  }

  private updateChunksAroundPlayer() {
    const save = this.bridge.getSaveData();
    const pcx = Math.floor(this.playerSprite.x / CHUNK_SIZE);
    const pcy = Math.floor(this.playerSprite.y / CHUNK_SIZE);

    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const cx = pcx + dx;
        const cy = pcy + dy;
        const key = `${cx},${cy}`;
        if (!this.loadedChunks.has(key)) {
          this.loadChunkVisuals(cx, cy, save);
        }
      }
    }

    for (const [key, vis] of this.loadedChunks.entries()) {
      if (Math.abs(vis.data.cx - pcx) > 2 || Math.abs(vis.data.cy - pcy) > 2) {
        this.destroyChunkVisuals(vis);
        this.loadedChunks.delete(key);
      }
    }
  }

  private loadChunkVisuals(cx: number, cy: number, save: SaveData) {
    const openedSet = new Set(save.openedRuins);
    const discoveredSet = new Set(save.discoveredRuins);
    const data = generateChunk(
      save.worldSeed,
      cx,
      cy,
      this.stageConfig.biome,
      openedSet,
      discoveredSet,
      this.completedEvents
    );

    const wx = cx * CHUNK_SIZE;
    const wy = cy * CHUNK_SIZE;

    const groundTile = this.add
      .tileSprite(wx + CHUNK_SIZE / 2, wy + CHUNK_SIZE / 2, CHUNK_SIZE, CHUNK_SIZE, `tex_ground_${data.biome}`)
      .setDepth(0);
    this.worldLayer.add(groundTile);

    // Subtle battlefield wear details (craters, tire tracks, terrain patches)
    const ambientGraphics = this.add.graphics().setDepth(1);
    for (const prop of data.ambientProps) {
      if (prop.kind === 'crater') {
        ambientGraphics.fillStyle(0x090b0d, 0.34);
        ambientGraphics.fillEllipse(prop.x, prop.y, 34 * prop.scale, 24 * prop.scale);
        ambientGraphics.lineStyle(1.5, 0x334155, 0.25);
        ambientGraphics.strokeEllipse(prop.x, prop.y, 38 * prop.scale, 27 * prop.scale);
      } else if (prop.kind === 'track') {
        ambientGraphics.lineStyle(2, 0x0f172a, 0.22);
        const dx = Math.cos(prop.angle) * 28 * prop.scale;
        const dy = Math.sin(prop.angle) * 28 * prop.scale;
        ambientGraphics.lineBetween(prop.x - dx, prop.y - dy, prop.x + dx, prop.y + dy);
        ambientGraphics.lineBetween(prop.x - dx + 7, prop.y - dy + 5, prop.x + dx + 7, prop.y + dy + 5);
      } else {
        ambientGraphics.fillStyle(0x000000, 0.12);
        ambientGraphics.fillEllipse(prop.x, prop.y, 44 * prop.scale, 28 * prop.scale);
      }
    }

    const t = getTranslations(save.settings.language);
    const labelFont = t.meta.dir === 'rtl' ? 'Vazirmatn, sans-serif' : 'Plus Jakarta Sans, sans-serif';

    const obstacleSprites: Phaser.GameObjects.Image[] = [];
    for (const obs of data.obstacles) {
      const sp = this.add.image(obs.x, obs.y, `tex_obs_${obs.kind}`).setDepth(this.yDepth(obs.y));
      const drawW = Math.round(obs.w * 1.26);
      const drawH = Math.round(obs.h * 1.26);
      sp.setDisplaySize(Math.max(drawW, 68), Math.max(drawH, 68));
      obstacleSprites.push(sp);
    }

    let ruinSprite: Phaser.GameObjects.Image | undefined;
    let ruinLabel: Phaser.GameObjects.Text | undefined;
    if (data.ruin) {
      const savedRuin = this.persistentRuins.get(data.ruin.id) ?? data.ruin;
      this.persistentRuins.set(savedRuin.id, savedRuin);
      ruinSprite = this.add
        .image(savedRuin.x, savedRuin.y, savedRuin.opened ? 'tex_ruin_opened' : 'tex_ruin_locked')
        .setDisplaySize(102, 102)
        .setDepth(savedRuin.opened ? 3 : this.yDepth(savedRuin.y));
      const ruinText = savedRuin.opened
        ? t.hud.openedRuinLabel
        : getLocalizedRuinName(save.settings.language, savedRuin.ruinType, getRuinNameIndex(savedRuin));
      ruinLabel = this.add
        .text(savedRuin.x, savedRuin.y - 58, ruinText, {
          fontFamily: labelFont,
          fontSize: '11px',
          color: savedRuin.opened ? '#10b981' : '#fbbf24',
          backgroundColor: 'rgba(11,14,17,0.82)',
          padding: { x: 6, y: 2 },
        })
        .setOrigin(0.5)
        .setDepth(18)
        .setVisible(savedRuin.discovered);
    }

    let eventSprite: Phaser.GameObjects.Image | undefined;
    let eventLabel: Phaser.GameObjects.Text | undefined;
    let warehouseCrateSprites: Phaser.GameObjects.Image[] | undefined;

    if (data.event && !this.completedEvents.has(data.event.id)) {
      this.persistentEvents.set(data.event.id, data.event);

      // Initialize or recover persistent warehouse multi-crate state for this stage run
      const whState =
        data.event.type === 'equipment_warehouse'
          ? this.warehouseStates.get(data.event.id) ?? createActiveEventState(data.event)
          : null;
      if (whState) {
        this.warehouseStates.set(data.event.id, whState);
      }

      const mainStillVisible = !whState || !whState.caches[0].opened;
      if (mainStillVisible) {
        eventSprite = this.add
          .image(data.event.x, data.event.y, `tex_evt_${data.event.type}`)
          .setDisplaySize(84, 84)
          .setDepth(this.yDepth(data.event.y));
      }

      if (whState) {
        warehouseCrateSprites = [];
        for (const node of whState.caches.slice(1)) {
          if (!node.opened) {
            const crateSp = this.add
              .image(node.x, node.y, 'tex_obs_crate')
              .setDisplaySize(54, 54)
              .setDepth(this.yDepth(node.y));
            warehouseCrateSprites.push(crateSp);
          }
        }
      }

      const eventTitle = t.catalog.eventTitles[data.event.type] ?? data.event.title;
      eventLabel = this.add
        .text(data.event.x, data.event.y - 46, eventTitle, {
          fontFamily: labelFont,
          fontSize: '11px',
          color: '#38bdf8',
          backgroundColor: 'rgba(11,14,17,0.82)',
          padding: { x: 6, y: 2 },
        })
        .setOrigin(0.5)
        .setDepth(18);
    }

    this.loadedChunks.set(data.key, {
      data,
      groundTile,
      ambientGraphics,
      obstacleSprites,
      ruinSprite,
      ruinLabel,
      eventSprite,
      eventLabel,
      warehouseCrateSprites,
    });
  }

  private getActiveObstacles(): ObstacleRect[] {
    const out: ObstacleRect[] = [];
    for (const chunk of this.loadedChunks.values()) {
      for (const obs of chunk.data.obstacles) {
        out.push(obs);
      }
    }
    return out;
  }

  private spawnCurrentWave() {
    if (this.currentWaveIdx >= this.stageConfig.waves.length) {
      if (!this.bossSpawned) {
        this.spawnBoss();
      }
      return;
    }

    const wave = this.stageConfig.waves[this.currentWaveIdx];
    const save = this.bridge.getSaveData();
    const t = getTranslations(save.settings.language);
    this.bridge.onToast(
      formatTemplate(t.notifications.waveIncoming, { n: wave.waveNumber, total: this.stageConfig.waves.length }),
      'info'
    );

    for (const entry of wave.enemies) {
      const cfg = ENEMIES_CATALOG[entry.enemyId];
      if (!cfg) continue;
      for (let i = 0; i < entry.count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const dist = wave.spawnRadiusMin + Math.random() * (wave.spawnRadiusMax - wave.spawnRadiusMin);
        const sx = this.playerSprite.x + Math.cos(angle) * dist;
        const sy = this.playerSprite.y + Math.sin(angle) * dist;
        this.spawnEnemy(cfg, sx, sy, true);
      }
    }
  }

  private spawnBoss() {
    this.bossSpawned = true;
    const cfg = ENEMIES_CATALOG[this.stageConfig.bossId] ?? ENEMIES_CATALOG.boss_juggernaut;
    const angle = Math.random() * Math.PI * 2;
    const sx = this.playerSprite.x + Math.cos(angle) * 440;
    const sy = this.playerSprite.y + Math.sin(angle) * 440;
    this.spawnEnemy(cfg, sx, sy, true);
    this.shakeIntensity = Math.max(this.shakeIntensity, 9);
    audioSystem.playExplosion();
    const save = this.bridge.getSaveData();
    const t = getTranslations(save.settings.language);
    const bossName = t.catalog.enemies[cfg.id] ?? cfg.name;
    this.bridge.onToast(formatTemplate(t.notifications.bossDeployed, { name: bossName }), 'warning');
  }

  private spawnEnemy(cfg: EnemyConfig, x: number, y: number, isMissionEnemy: boolean, ambushEventId?: string) {
    const stageMult = 1 + (this.stageConfig.stageNumber - 1) * 0.22;
    const maxHealth = Math.round(cfg.health * stageMult);
    const shadow = this.add
      .image(x, y + cfg.radius * 0.65, 'tex_contact_shadow')
      .setDisplaySize(cfg.radius * 2.0, cfg.radius * 1.1)
      .setDepth(9);

    const displayPx = cfg.isBoss ? Math.round(cfg.radius * 3.1) : Math.round(cfg.radius * 3.15);
    const sprite = this.add
      .sprite(x, y, `sheet_enemy_${cfg.id}`, 0)
      .setDisplaySize(displayPx, displayPx)
      .setDepth(this.yDepth(y));

    if (this.anims.exists(`enemy_idle_${cfg.id}`)) {
      sprite.play(`enemy_idle_${cfg.id}`);
    }

    const barW = cfg.isBoss ? 68 : 34;
    const hpBg = this.add.rectangle(x, y - cfg.radius - 14, barW, 5, 0x09090b, 0.85).setDepth(15);
    const hpFill = this.add.rectangle(x, y - cfg.radius - 14, barW - 2, 3, cfg.isBoss ? 0xf59e0b : 0xef4444, 1).setDepth(16);

    this.enemies.push({
      uid: this.nextEnemyUid++,
      cfg,
      sprite,
      shadow,
      hpBg,
      hpFill,
      health: maxHealth,
      maxHealth,
      isMissionEnemy,
      ambushEventId,
      attackCooldown: 0.4 + Math.random() * 0.5,
      specialCooldown: 3.5,
      attackAnimTimer: 0,
      phase: 1,
      hitFlashTimer: 0,
      slowTimer: 0,
      alive: true,
    });
  }

  public update(_time: number, rawDeltaMs: number) {
    if (this.stageEnded || this.paused) return;

    const dtMs = Math.min(rawDeltaMs, 50);
    if (this.hitstopMs > 0) {
      this.hitstopMs -= dtMs;
      return;
    }

    const dt = dtMs / 1000;
    this.stageElapsedSec += dt;
    this.timeRemainingSec = Math.max(0, this.timeRemainingSec - dt);

    if (this.timeRemainingSec <= 0) {
      this.finishStage(false, 'timeout');
      return;
    }

    for (const id of Object.keys(this.abilityCooldowns) as AbilityId[]) {
      if (this.abilityCooldowns[id] > 0) {
        this.abilityCooldowns[id] = Math.max(0, this.abilityCooldowns[id] - dt);
      }
    }
    if (this.adrenalineTimer > 0) {
      this.adrenalineTimer = Math.max(0, this.adrenalineTimer - dt);
      if (this.adrenalineTimer === 0) this.recomputeStats();
    }
    if (this.playerShootAnimTimer > 0) {
      this.playerShootAnimTimer = Math.max(0, this.playerShootAnimTimer - dt);
    }

    if (this.stats.activeSets.some((s) => s.setId === 'heavy' && s.unlockedTiers.includes(5))) {
      this.heavyRegenAccum += dt;
      if (this.heavyRegenAccum >= 1) {
        this.heavyRegenAccum -= 1;
        this.playerHealth = Math.min(this.stats.maxHealth, this.playerHealth + 2);
      }
    }

    const obstacles = this.getActiveObstacles();

    const isMoving = this.updatePlayerMovement(dt, obstacles);
    this.updateChunksAroundPlayer();
    this.updateTargeting(obstacles);
    this.updatePlayerAnimation(isMoving);
    this.updateShootingAndReload(dt);
    this.updateDrone(dt, obstacles);
    this.updateBullets(dt, obstacles);
    this.updateEnemies(dt, obstacles);
    this.updateTelegraphs(dt);
    this.updateWorldInteractions(dt);
    this.updateCameraAndWeather(dt);

    const missionLiving = this.enemies.filter((e) => e.alive && e.isMissionEnemy).length;
    if (missionLiving === 0) {
      if (this.currentWaveIdx < this.stageConfig.waves.length - 1) {
        this.currentWaveIdx++;
        this.spawnCurrentWave();
        this.paused = true;
        this.bridge.onCheckpointChoices();
      } else if (!this.bossSpawned) {
        this.currentWaveIdx = this.stageConfig.waves.length;
        this.spawnBoss();
        this.paused = true;
        this.bridge.onCheckpointChoices();
      } else if (this.bossDefeated) {
        this.finishStage(true);
        return;
      }
    }

    this.hudAccumMs += dtMs;
    if (this.hudAccumMs >= 90) {
      this.hudAccumMs = 0;
      this.pushHudSnapshot();
    }
  }

  private updatePlayerMovement(dt: number, obstacles: ObstacleRect[]): boolean {
    let mx = this.mobileMoveVec.x;
    let my = this.mobileMoveVec.y;

    if (this.wasd && this.cursors) {
      if (this.wasd.a.isDown || this.cursors.left.isDown) mx -= 1;
      if (this.wasd.d.isDown || this.cursors.right.isDown) mx += 1;
      if (this.wasd.w.isDown || this.cursors.up.isDown) my -= 1;
      if (this.wasd.s.isDown || this.cursors.down.isDown) my += 1;
    }

    const mag = Math.hypot(mx, my);
    let moving = false;
    if (mag > 0.01) {
      moving = true;
      const nx = mx / Math.max(1, mag);
      const ny = my / Math.max(1, mag);
      const step = this.stats.movementSpeed * Math.min(1, mag) * dt;

      const nextPos = this.resolveObstacleSlide(this.playerSprite.x + nx * step, this.playerSprite.y + ny * step, 17, obstacles);
      this.playerSprite.setPosition(nextPos.x, nextPos.y);
      this.playerSprite.setDepth(this.yDepth(nextPos.y));
      this.playerShadow.setPosition(nextPos.x, nextPos.y + 20);

      if (!this.lockedEnemy) {
        this.playerAimAngle = Math.atan2(ny, nx);
      }
    } else {
      this.playerSprite.setDepth(this.yDepth(this.playerSprite.y));
      this.playerShadow.setPosition(this.playerSprite.x, this.playerSprite.y + 20);
    }

    if (this.hurtFlashTimer > 0) {
      this.hurtFlashTimer -= dt;
      if (this.hurtFlashTimer <= 0) {
        this.playerSprite.clearTint();
      }
    }

    this.reloadBg.setPosition(this.playerSprite.x, this.playerSprite.y + 34);
    this.reloadFill.setPosition(this.playerSprite.x, this.playerSprite.y + 34);
    return moving;
  }

  private updatePlayerAnimation(isMoving: boolean) {
    if (this.hurtFlashTimer > 0.06 && this.anims.exists('player_hurt')) {
      if (this.playerSprite.anims.currentAnim?.key !== 'player_hurt') {
        this.playerSprite.play('player_hurt', true);
      }
      return;
    }

    const { dir, flipX } = mapAngleToDirection(this.playerAimAngle);
    this.playerSprite.setRotation(0);
    this.playerSprite.setFlipX(flipX);

    let state = 'idle';
    if (this.isReloading) {
      state = 'reload';
    } else if (this.playerShootAnimTimer > 0) {
      state = 'shoot';
    } else if (isMoving) {
      state = 'walk';
    }

    const animKey = `player_${state}_${dir}`;
    if (this.anims.exists(animKey) && this.playerSprite.anims.currentAnim?.key !== animKey) {
      this.playerSprite.play(animKey, true);
    }
  }

  private resolveObstacleSlide(x: number, y: number, radius: number, obstacles: ObstacleRect[]): { x: number; y: number } {
    let rx = x;
    let ry = y;
    for (const obs of obstacles) {
      const hw = obs.w * 0.5;
      const hh = obs.h * 0.5;
      const closestX = Math.max(obs.x - hw, Math.min(rx, obs.x + hw));
      const closestY = Math.max(obs.y - hh, Math.min(ry, obs.y + hh));
      const dx = rx - closestX;
      const dy = ry - closestY;
      const distSq = dx * dx + dy * dy;
      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq) || 0.001;
        const push = radius - dist;
        rx += (dx / dist) * push;
        ry += (dy / dist) * push;
      }
    }
    return { x: rx, y: ry };
  }

  private hasLineOfSight(x1: number, y1: number, x2: number, y2: number, obstacles: ObstacleRect[]): boolean {
    const line = new Phaser.Geom.Line(x1, y1, x2, y2);
    for (const obs of obstacles) {
      if (!obs.blocksBullets) continue;
      const rect = new Phaser.Geom.Rectangle(obs.x - obs.w * 0.45, obs.y - obs.h * 0.45, obs.w * 0.9, obs.h * 0.9);
      if (Phaser.Geom.Intersects.LineToRectangle(line, rect)) {
        return false;
      }
    }
    return true;
  }

  private scoreTarget(enemy: ActiveEnemy, priority: SaveData['settings']['targetPriority']): number {
    const dist = Phaser.Math.Distance.Between(this.playerSprite.x, this.playerSprite.y, enemy.sprite.x, enemy.sprite.y);
    if (priority === 'nearest') {
      return -dist;
    }
    if (priority === 'strongest') {
      return enemy.maxHealth * 2 + (enemy.cfg.isBoss ? 5000 : 0) - dist * 0.25;
    }
    const threat = enemy.cfg.damage * enemy.cfg.attackRate * 15 + (enemy.cfg.isBoss ? 1200 : 0) + Math.max(0, 500 - dist);
    return threat;
  }

  private updateTargeting(obstacles: ObstacleRect[]) {
    const save = this.bridge.getSaveData();
    const priority = save.settings.targetPriority;
    const maxRange = this.stats.effectiveRange;

    const isValid = (e: ActiveEnemy | null, rangeFactor = 1.0): e is ActiveEnemy => {
      if (!e || !e.alive) return false;
      const d = Phaser.Math.Distance.Between(this.playerSprite.x, this.playerSprite.y, e.sprite.x, e.sprite.y);
      if (d > maxRange * rangeFactor) return false;
      return this.hasLineOfSight(this.playerSprite.x, this.playerSprite.y, e.sprite.x, e.sprite.y, obstacles);
    };

    const validEnemies = this.enemies.filter((e) => isValid(e, 1.0));
    let best: ActiveEnemy | null = null;
    let bestScore = -Infinity;
    for (const e of validEnemies) {
      const sc = this.scoreTarget(e, priority);
      if (sc > bestScore) {
        bestScore = sc;
        best = e;
      }
    }

    if (isValid(this.lockedEnemy, 1.15)) {
      const curScore = this.scoreTarget(this.lockedEnemy, priority);
      if (!best || best.uid === this.lockedEnemy.uid || bestScore < curScore + Math.abs(curScore) * 0.35 + 45) {
        best = this.lockedEnemy;
      }
    }

    this.lockedEnemy = best;
    this.targetReticle.clear();
    this.aimLaser.clear();

    if (this.lockedEnemy) {
      this.playerAimAngle = Phaser.Math.Angle.Between(
        this.playerSprite.x,
        this.playerSprite.y,
        this.lockedEnemy.sprite.x,
        this.lockedEnemy.sprite.y
      );

      const ex = this.lockedEnemy.sprite.x;
      const ey = this.lockedEnemy.sprite.y;
      const r = this.lockedEnemy.cfg.radius + 10;

      // Subtle tactical laser sight to locked hostile
      this.aimLaser.lineStyle(1.2, 0xf59e0b, 0.28);
      this.aimLaser.lineBetween(
        this.playerSprite.x + Math.cos(this.playerAimAngle) * 26,
        this.playerSprite.y + Math.sin(this.playerAimAngle) * 26,
        ex,
        ey
      );

      this.targetReticle.lineStyle(2, 0xf59e0b, 0.92);
      this.targetReticle.strokeCircle(ex, ey, r);
      this.targetReticle.lineBetween(ex - r - 4, ey, ex - r + 4, ey);
      this.targetReticle.lineBetween(ex + r - 4, ey, ex + r + 4, ey);
      this.targetReticle.lineBetween(ex, ey - r - 4, ex, ey - r + 4);
      this.targetReticle.lineBetween(ex, ey + r - 4, ex, ey + r + 4);
    }
  }

  private updateShootingAndReload(dt: number) {
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.recoilKick > 0) this.recoilKick = Math.max(0, this.recoilKick - dt * 28);

    if (this.isReloading) {
      this.reloadElapsed += dt;
      const ratio = Math.min(1, this.reloadElapsed / this.stats.reloadTime);
      this.reloadBg.setVisible(true);
      this.reloadFill.setVisible(true);
      this.reloadFill.width = Math.max(2, 40 * ratio);
      if (this.reloadElapsed >= this.stats.reloadTime) {
        this.isReloading = false;
        this.ammo = this.stats.magazineCapacity;
        this.reloadBg.setVisible(false);
        this.reloadFill.setVisible(false);
      }
      return;
    }

    const fireHeld = this.mouseFireHeld || this.touchFireHeld;
    if (!fireHeld || this.fireCooldown > 0) return;

    if (this.ammo <= 0) {
      this.startReload();
      return;
    }

    const save = this.bridge.getSaveData();
    const wep = WEAPONS_CATALOG[save.equippedWeaponId] ?? WEAPONS_CATALOG.m9_service;
    const angle = this.playerAimAngle;
    const pellets = wep.pellets ?? 1;
    const maxSpread = (1 - this.stats.accuracy) * 0.36 + (pellets > 1 ? 0.14 : 0);

    const muzzleX = this.playerSprite.x + Math.cos(angle) * (wep.barrelLength + 10);
    const muzzleY = this.playerSprite.y + Math.sin(angle) * (wep.barrelLength + 10);

    for (let p = 0; p < pellets; p++) {
      const spread = (Math.random() - 0.5) * 2 * maxSpread;
      const shotAngle = angle + spread;
      const isCrit = Math.random() < this.stats.critChance;
      const dmg = Math.round(this.stats.attackDamage * (isCrit ? 1.75 : 1.0));

      const bulletSprite = this.add.image(muzzleX, muzzleY, 'tex_bullet_player').setDepth(13);
      bulletSprite.rotation = shotAngle;

      this.bullets.push({
        sprite: bulletSprite,
        vx: Math.cos(shotAngle) * wep.projectileSpeed,
        vy: Math.sin(shotAngle) * wep.projectileSpeed,
        damage: dmg,
        isCrit,
        fromPlayer: true,
        lifeMs: (this.stats.effectiveRange / wep.projectileSpeed) * 1000 + 80,
        pierceLeft: wep.piercing ?? 1,
        hitIds: new Set<number>(),
        slowsTarget: wep.id === 'vx9_vector',
        ignoreArmorPct: wep.id === 'arc7_railcarbine' ? 0.5 : 0,
        active: true,
      });
    }

    this.playerShootAnimTimer = 0.16;
    this.muzzleSprite.setPosition(muzzleX, muzzleY);
    this.muzzleSprite.rotation = angle;
    this.muzzleSprite.setScale(0.95 + Math.random() * 0.25);
    this.muzzleSprite.setVisible(true);
    this.time.delayedCall(45, () => {
      if (this.muzzleSprite) this.muzzleSprite.setVisible(false);
    });

    if (save.settings.graphicsQuality !== 'low') {
      const casing = this.add.image(this.playerSprite.x, this.playerSprite.y, 'tex_casing').setDepth(5);
      const ejectAng = angle + Math.PI * 0.55 + (Math.random() - 0.5) * 0.5;
      this.tweens.add({
        targets: casing,
        x: casing.x + Math.cos(ejectAng) * (20 + Math.random() * 14),
        y: casing.y + Math.sin(ejectAng) * (20 + Math.random() * 14),
        angle: Math.random() * 360,
        alpha: 0,
        duration: 420,
        onComplete: () => casing.destroy(),
      });
    }

    audioSystem.playGunshot(wep.category);
    this.shakeIntensity = Math.max(this.shakeIntensity, wep.category === 'Shotgun' || wep.category === 'Sniper Rifle' ? 3.2 : 1.3);
    this.ammo--;
    this.fireCooldown = 1 / this.stats.fireRate;

    if (this.ammo <= 0) {
      this.startReload();
    }
  }

  private startReload() {
    if (this.isReloading) return;
    this.isReloading = true;
    this.reloadElapsed = 0;
    audioSystem.playReload();
  }

  private updateDrone(dt: number, obstacles: ObstacleRect[]) {
    if (this.droneTimer <= 0) {
      if (this.droneSprite) {
        this.droneSprite.destroy();
        this.droneSprite = null;
      }
      return;
    }
    this.droneTimer -= dt;
    if (!this.droneSprite) {
      this.droneSprite = this.add.image(this.playerSprite.x, this.playerSprite.y - 36, 'tex_drone').setDepth(16);
    }
    const orbitAng = this.stageElapsedSec * 2.8;
    const dx = this.playerSprite.x + Math.cos(orbitAng) * 44;
    const dy = this.playerSprite.y + Math.sin(orbitAng) * 44;
    this.droneSprite.setPosition(dx, dy);

    this.droneFireCooldown -= dt;
    if (this.droneFireCooldown <= 0) {
      const target = this.enemies.find(
        (e) =>
          e.alive &&
          Phaser.Math.Distance.Between(dx, dy, e.sprite.x, e.sprite.y) < 380 &&
          this.hasLineOfSight(dx, dy, e.sprite.x, e.sprite.y, obstacles)
      );
      if (target) {
        const save = this.bridge.getSaveData();
        const lvl = save.abilities.drone.level;
        const ang = Phaser.Math.Angle.Between(dx, dy, target.sprite.x, target.sprite.y);
        const b = this.add.image(dx, dy, 'tex_bullet_player').setDepth(13).setTint(0x38bdf8);
        b.rotation = ang;
        this.bullets.push({
          sprite: b,
          vx: Math.cos(ang) * 950,
          vy: Math.sin(ang) * 950,
          damage: 16 + lvl * 5,
          isCrit: false,
          fromPlayer: true,
          lifeMs: 450,
          pierceLeft: 1,
          hitIds: new Set(),
          slowsTarget: false,
          ignoreArmorPct: 0,
          active: true,
        });
        this.droneFireCooldown = 0.28;
      }
    }
  }

  private updateBullets(dt: number, obstacles: ObstacleRect[]) {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      if (!b.active) {
        b.sprite.destroy();
        this.bullets.splice(i, 1);
        continue;
      }

      b.sprite.x += b.vx * dt;
      b.sprite.y += b.vy * dt;
      b.lifeMs -= dt * 1000;

      if (b.lifeMs <= 0) {
        b.active = false;
        continue;
      }

      let hitWall = false;
      for (const obs of obstacles) {
        if (!obs.blocksBullets) continue;
        if (
          b.sprite.x >= obs.x - obs.w * 0.5 &&
          b.sprite.x <= obs.x + obs.w * 0.5 &&
          b.sprite.y >= obs.y - obs.h * 0.5 &&
          b.sprite.y <= obs.y + obs.h * 0.5
        ) {
          hitWall = true;
          break;
        }
      }
      if (hitWall) {
        this.spawnImpactSpark(b.sprite.x, b.sprite.y, 0xfbbf24, 5);
        b.active = false;
        continue;
      }

      if (b.fromPlayer) {
        for (const e of this.enemies) {
          if (!e.alive || b.hitIds.has(e.uid)) continue;
          const d = Phaser.Math.Distance.Between(b.sprite.x, b.sprite.y, e.sprite.x, e.sprite.y);
          if (d <= e.cfg.radius + 9) {
            b.hitIds.add(e.uid);
            this.damageEnemy(e, b.damage, b.isCrit, b.ignoreArmorPct, b.slowsTarget);
            b.pierceLeft--;
            if (b.pierceLeft <= 0) {
              b.active = false;
              break;
            }
          }
        }
      } else {
        const d = Phaser.Math.Distance.Between(b.sprite.x, b.sprite.y, this.playerSprite.x, this.playerSprite.y);
        if (d <= 18) {
          this.damagePlayer(b.damage);
          b.active = false;
        }
      }
    }
  }

  private damageEnemy(e: ActiveEnemy, rawDamage: number, isCrit: boolean, ignoreArmorPct: number, slowsTarget: boolean) {
    const save = this.bridge.getSaveData();
    const wep = WEAPONS_CATALOG[save.equippedWeaponId];
    let dmg = rawDamage;
    if (wep?.id === 'mk18_carbine' && (e.cfg.category === 'elite' || e.cfg.isBoss)) {
      dmg = Math.round(dmg * 1.15);
    }
    const effectiveArmor = e.cfg.armor * (1 - ignoreArmorPct);
    const mitigation = effectiveArmor / (effectiveArmor + 75);
    const finalDmg = Math.max(2, Math.round(dmg * (1 - mitigation)));

    e.health -= finalDmg;
    e.hitFlashTimer = 0.08;
    e.sprite.setTint(0xfef08a);
    if (slowsTarget && Math.random() < 0.2) e.slowTimer = 1.6;

    this.sessionDamageDealt += finalDmg;
    audioSystem.playHit(isCrit);
    this.spawnImpactSpark(e.sprite.x, e.sprite.y, isCrit ? 0xf59e0b : 0xef4444, isCrit ? 8 : 5);

    if (isCrit && this.stats.activeSets.some((s) => s.setId === 'assault' && s.unlockedTiers.includes(5))) {
      this.playerHealth = Math.min(this.stats.maxHealth, this.playerHealth + 4);
    }

    if (e.health <= 0) {
      e.alive = false;
      this.handleEnemyKilled(e);
    }
  }

  private handleEnemyKilled(e: ActiveEnemy) {
    const ex = e.sprite.x;
    const ey = e.sprite.y;
    this.spawnExplosionVfx(ex, ey, e.cfg.isBoss ? 1.5 : 0.72, e.cfg.accentHex);

    e.sprite.destroy();
    e.shadow.destroy();
    e.hpBg.destroy();
    e.hpFill.destroy();

    const save = this.bridge.getSaveData();
    this.sessionKills++;
    if (e.cfg.category === 'elite' || e.cfg.category === 'key_carrier') {
      this.sessionElites++;
    }
    if (e.cfg.isBoss) {
      this.bossDefeated = true;
      this.hitstopMs = 55;
      this.shakeIntensity = Math.max(this.shakeIntensity, 12);
      audioSystem.playExplosion();
    } else if (e.cfg.category === 'heavy' || e.cfg.category === 'elite') {
      this.hitstopMs = 30;
    }

    const coins = e.cfg.rewardCoins;
    const score = e.cfg.rewardScore;
    this.sessionCoins += coins;
    this.sessionScore += score;

    const t = getTranslations(save.settings.language);
    let droppedKey: KeyType | undefined;
    if (e.cfg.keyDropChance > 0) {
      const pityTriggered = save.keyPityCounter >= 4;
      if (pityTriggered || Math.random() < e.cfg.keyDropChance) {
        const keyTypes: KeyType[] = ['shelter', 'weapon_storage', 'vault', 'classified'];
        const idx = e.cfg.isBoss
          ? Math.min(3, Math.floor(this.stageConfig.stageNumber / 2))
          : Math.floor(Math.random() * Math.min(4, 1 + Math.ceil(this.stageConfig.stageNumber / 2)));
        droppedKey = keyTypes[idx];
        const keyLabel = t.enums.keys[droppedKey] ?? droppedKey;
        this.bridge.onToast(formatTemplate(t.notifications.keyRecovered, { key: keyLabel }), 'loot');
        audioSystem.playLootChime();
      }
    }

    let droppedItem: EquipmentItem | undefined;
    if (e.cfg.isBoss || (e.cfg.category === 'elite' && Math.random() < 0.35)) {
      const rarities: Rarity[] = e.cfg.isBoss ? ['Rare', 'Epic', 'Legendary'] : ['Uncommon', 'Rare', 'Epic'];
      const rarity = rarities[Math.floor(Math.random() * rarities.length)];
      const pool = ['assault_helmet', 'assault_vest', 'recon_gloves', 'recon_boots', 'heavy_vest', 'heavy_pants', 'std_gloves'];
      droppedItem = instantiateEquipment(pool[Math.floor(Math.random() * pool.length)], rarity, Math.max(1, this.stageConfig.stageNumber));
      this.sessionLoot.push(droppedItem);
      const rarityLabel = t.enums.rarities[droppedItem.rarity] ?? droppedItem.rarity;
      const itemName = t.catalog.equipment[droppedItem.templateId]?.name ?? droppedItem.name;
      this.bridge.onToast(formatTemplate(t.notifications.lootDrop, { rarity: rarityLabel, name: itemName }), 'loot');
    }

    this.bridge.onCollectLoot({
      coins,
      score,
      key: droppedKey,
      item: droppedItem,
      kills: 1,
      elites: e.cfg.category === 'elite' || e.cfg.category === 'key_carrier' ? 1 : 0,
      bosses: e.cfg.isBoss ? 1 : 0,
      damageDealt: 0,
    });
  }

  private damagePlayer(rawDamage: number) {
    if (this.stageEnded) return;
    const dmg = Math.max(1, Math.round(rawDamage * (1 - this.stats.damageReduction)));
    this.playerHealth -= dmg;
    this.sessionDamageReceived += dmg;
    this.hurtFlashTimer = 0.14;
    this.playerSprite.setTint(0xef4444);
    this.shakeIntensity = Math.max(this.shakeIntensity, 4.5);

    if (this.playerHealth <= 0) {
      this.playerHealth = 0;
      if (this.anims.exists('player_death')) {
        this.playerSprite.play('player_death', true);
      }
      this.finishStage(false, 'killed');
    }
  }

  private updateEnemies(dt: number, obstacles: ObstacleRect[]) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.alive) {
        this.enemies.splice(i, 1);
        continue;
      }

      if (e.hitFlashTimer > 0) {
        e.hitFlashTimer -= dt;
        if (e.hitFlashTimer <= 0) e.sprite.clearTint();
      }
      if (e.slowTimer > 0) e.slowTimer -= dt;
      if (e.attackCooldown > 0) e.attackCooldown -= dt;
      if (e.specialCooldown > 0) e.specialCooldown -= dt;
      if (e.attackAnimTimer > 0) e.attackAnimTimer = Math.max(0, e.attackAnimTimer - dt);

      const dist = Phaser.Math.Distance.Between(e.sprite.x, e.sprite.y, this.playerSprite.x, this.playerSprite.y);
      const angleToPlayer = Phaser.Math.Angle.Between(e.sprite.x, e.sprite.y, this.playerSprite.x, this.playerSprite.y);

      // Keep 2.5D enemy upright and mirror horizontally based on player position
      e.sprite.setRotation(0);
      e.sprite.setFlipX(this.playerSprite.x < e.sprite.x);

      if (e.cfg.isBoss) {
        if (e.health < e.maxHealth * 0.5 && e.phase === 1) {
          e.phase = 2;
          const tBoss = getTranslations(this.bridge.getSaveData().settings.language);
          const bossName = tBoss.catalog.enemies[e.cfg.id] ?? e.cfg.name;
          this.bridge.onToast(formatTemplate(tBoss.notifications.bossPhase2, { name: bossName }), 'warning');
          this.shakeIntensity = Math.max(this.shakeIntensity, 7);
        }
        if (e.specialCooldown <= 0) {
          this.executeBossSpecial(e);
          e.specialCooldown = e.phase === 2 ? 3.2 : 4.6;
        }
      } else if (e.cfg.id === 'grenadier' && dist < e.cfg.attackRange && e.specialCooldown <= 0) {
        this.spawnTelegraph(this.playerSprite.x, this.playerSprite.y, 64, 1.05, e.cfg.damage);
        e.attackAnimTimer = 0.25;
        e.specialCooldown = 3.4;
      }

      const stopDist = e.cfg.attackRange > 80 ? e.cfg.attackRange * 0.72 : e.cfg.radius + 16;
      let isMoving = false;
      if (dist > stopDist) {
        isMoving = true;
        const moveSpd = e.cfg.speed * (e.slowTimer > 0 ? 0.55 : 1.0);
        const steerAngle = this.computeSteeringAngle(e.sprite.x, e.sprite.y, angleToPlayer, e.cfg.radius, obstacles);
        const nx = e.sprite.x + Math.cos(steerAngle) * moveSpd * dt;
        const ny = e.sprite.y + Math.sin(steerAngle) * moveSpd * dt;
        const resolved = this.resolveObstacleSlide(nx, ny, e.cfg.radius, obstacles);
        e.sprite.setPosition(resolved.x, resolved.y);
      }
      e.sprite.setDepth(this.yDepth(e.sprite.y));
      e.shadow.setPosition(e.sprite.x, e.sprite.y + e.cfg.radius * 0.65);

      if (dist <= e.cfg.attackRange + 8 && e.attackCooldown <= 0) {
        if (e.cfg.attackRange <= 75) {
          this.damagePlayer(e.cfg.damage);
          e.attackCooldown = 1 / e.cfg.attackRate;
          e.attackAnimTimer = 0.24;
        } else if (this.hasLineOfSight(e.sprite.x, e.sprite.y, this.playerSprite.x, this.playerSprite.y, obstacles)) {
          const burst = e.cfg.category === 'elite' ? 2 : 1;
          for (let k = 0; k < burst; k++) {
            const ang = angleToPlayer + (k - (burst - 1) / 2) * 0.12;
            const b = this.add.image(e.sprite.x, e.sprite.y, 'tex_bullet_enemy').setDepth(13);
            b.rotation = ang;
            this.bullets.push({
              sprite: b,
              vx: Math.cos(ang) * 440,
              vy: Math.sin(ang) * 440,
              damage: e.cfg.damage,
              isCrit: false,
              fromPlayer: false,
              lifeMs: 1400,
              pierceLeft: 1,
              hitIds: new Set(),
              slowsTarget: false,
              ignoreArmorPct: 0,
              active: true,
            });
          }
          e.attackCooldown = 1 / e.cfg.attackRate;
          e.attackAnimTimer = 0.24;
        }
      }

      const targetAnim =
        e.attackAnimTimer > 0
          ? `enemy_attack_${e.cfg.id}`
          : isMoving
            ? `enemy_walk_${e.cfg.id}`
            : `enemy_idle_${e.cfg.id}`;
      if (this.anims.exists(targetAnim) && e.sprite.anims.currentAnim?.key !== targetAnim) {
        e.sprite.play(targetAnim, true);
      }

      const barW = e.cfg.isBoss ? 68 : 34;
      e.hpBg.setPosition(e.sprite.x, e.sprite.y - e.cfg.radius - 14);
      e.hpFill.setPosition(e.sprite.x, e.sprite.y - e.cfg.radius - 14);
      e.hpFill.width = Math.max(1, (barW - 2) * Math.max(0, e.health / e.maxHealth));
    }
  }

  private computeSteeringAngle(x: number, y: number, desired: number, radius: number, obstacles: ObstacleRect[]): number {
    const probeDist = radius + 28;
    const offsets = [0, 0.55, -0.55, 1.15, -1.15];
    for (const off of offsets) {
      const ang = desired + off;
      const px = x + Math.cos(ang) * probeDist;
      const py = y + Math.sin(ang) * probeDist;
      let blocked = false;
      for (const obs of obstacles) {
        if (
          px >= obs.x - obs.w * 0.5 - radius * 0.5 &&
          px <= obs.x + obs.w * 0.5 + radius * 0.5 &&
          py >= obs.y - obs.h * 0.5 - radius * 0.5 &&
          py <= obs.y + obs.h * 0.5 + radius * 0.5
        ) {
          blocked = true;
          break;
        }
      }
      if (!blocked) return ang;
    }
    return desired + Math.PI * 0.5;
  }

  private executeBossSpecial(boss: ActiveEnemy) {
    boss.attackAnimTimer = 0.35;
    const arch = boss.cfg.bossArchetype ?? 'juggernaut';
    if (arch === 'juggernaut') {
      const count = boss.phase === 2 ? 12 : 8;
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count;
        const b = this.add.image(boss.sprite.x, boss.sprite.y, 'tex_bullet_enemy').setDepth(13);
        b.rotation = ang;
        this.bullets.push({
          sprite: b,
          vx: Math.cos(ang) * 380,
          vy: Math.sin(ang) * 380,
          damage: Math.round(boss.cfg.damage * 0.8),
          isCrit: false,
          fromPlayer: false,
          lifeMs: 1500,
          pierceLeft: 1,
          hitIds: new Set(),
          slowsTarget: false,
          ignoreArmorPct: 0,
          active: true,
        });
      }
      this.spawnTelegraph(this.playerSprite.x, this.playerSprite.y, 78, 1.0, boss.cfg.damage);
    } else if (arch === 'phantom') {
      const flankAng = Math.random() * Math.PI * 2;
      boss.sprite.setPosition(
        this.playerSprite.x + Math.cos(flankAng) * 260,
        this.playerSprite.y + Math.sin(flankAng) * 260
      );
      if (boss.phase === 2 && this.enemies.length < 18) {
        this.spawnEnemy(ENEMIES_CATALOG.scout, boss.sprite.x + 30, boss.sprite.y, false);
      }
      this.spawnTelegraph(this.playerSprite.x, this.playerSprite.y, 70, 0.9, boss.cfg.damage);
    } else {
      for (let k = 0; k < 3; k++) {
        const ox = (Math.random() - 0.5) * 140;
        const oy = (Math.random() - 0.5) * 140;
        this.spawnTelegraph(this.playerSprite.x + ox, this.playerSprite.y + oy, 76, 1.1 + k * 0.2, boss.cfg.damage);
      }
    }
  }

  private spawnTelegraph(x: number, y: number, radius: number, duration: number, damage: number) {
    const graphics = this.add.graphics().setDepth(8);
    this.activeTelegraphs.push({ x, y, radius, timer: 0, duration, damage, graphics });
  }

  private updateTelegraphs(dt: number) {
    for (let i = this.activeTelegraphs.length - 1; i >= 0; i--) {
      const t = this.activeTelegraphs[i];
      t.timer += dt;
      const pct = Math.min(1, t.timer / t.duration);

      t.graphics.clear();
      t.graphics.lineStyle(2, 0xef4444, 0.9);
      t.graphics.strokeCircle(t.x, t.y, t.radius);
      t.graphics.fillStyle(0xef4444, 0.16 + pct * 0.25);
      t.graphics.fillCircle(t.x, t.y, t.radius * pct);

      if (t.timer >= t.duration) {
        audioSystem.playExplosion();
        this.spawnExplosionVfx(t.x, t.y, 1.05, 0xf97316);
        if (Phaser.Math.Distance.Between(t.x, t.y, this.playerSprite.x, this.playerSprite.y) <= t.radius) {
          this.damagePlayer(t.damage);
        }
        t.graphics.destroy();
        this.activeTelegraphs.splice(i, 1);
      }
    }
  }

  private activateAbility(id: AbilityId) {
    const save = this.bridge.getSaveData();
    const owned = save.abilities[id];
    if (!owned || !owned.unlocked || this.abilityCooldowns[id] > 0) return;

    const t = getTranslations(save.settings.language);
    const cfg = ABILITIES_CATALOG[id];
    this.abilityCooldowns[id] = cfg.cooldown;
    const lvl = owned.level;

    if (id === 'grenade') {
      const tx = this.lockedEnemy ? this.lockedEnemy.sprite.x : this.playerSprite.x + Math.cos(this.playerAimAngle) * 180;
      const ty = this.lockedEnemy ? this.lockedEnemy.sprite.y : this.playerSprite.y + Math.sin(this.playerAimAngle) * 180;
      const blastR = 125 + lvl * 12;
      const dmg = 115 + lvl * 35;
      audioSystem.playExplosion();
      this.shakeIntensity = Math.max(this.shakeIntensity, 8);
      this.spawnExplosionVfx(tx, ty, 1.35, 0xf59e0b);
      for (const e of [...this.enemies]) {
        if (e.alive && Phaser.Math.Distance.Between(tx, ty, e.sprite.x, e.sprite.y) <= blastR) {
          this.damageEnemy(e, dmg, true, 0.3, false);
        }
      }
    } else if (id === 'medkit') {
      const heal = Math.round(this.stats.maxHealth * (0.38 + lvl * 0.06));
      this.playerHealth = Math.min(this.stats.maxHealth, this.playerHealth + heal);
      audioSystem.playLootChime();
      this.spawnImpactSpark(this.playerSprite.x, this.playerSprite.y, 0x10b981, 14);
      this.bridge.onToast(formatTemplate(t.notifications.medkitApplied, { heal }), 'info');
    } else if (id === 'drone') {
      this.droneTimer = 11 + lvl * 2;
      audioSystem.playUiClick(780);
      this.bridge.onToast(t.notifications.droneDeployed, 'info');
    } else if (id === 'airstrike') {
      const cx = this.lockedEnemy ? this.lockedEnemy.sprite.x : this.playerSprite.x + Math.cos(this.playerAimAngle) * 200;
      const cy = this.lockedEnemy ? this.lockedEnemy.sprite.y : this.playerSprite.y + Math.sin(this.playerAimAngle) * 200;
      this.bridge.onToast(t.notifications.airstrikeInbound, 'warning');
      for (let s = 0; s < 3; s++) {
        const sx = cx + (Math.random() - 0.5) * 120;
        const sy = cy + (Math.random() - 0.5) * 120;
        this.time.delayedCall(s * 240, () => {
          if (this.stageEnded) return;
          audioSystem.playExplosion();
          this.shakeIntensity = Math.max(this.shakeIntensity, 10);
          this.spawnExplosionVfx(sx, sy, 1.45, 0xef4444);
          for (const e of [...this.enemies]) {
            if (e.alive && Phaser.Math.Distance.Between(sx, sy, e.sprite.x, e.sprite.y) <= 145) {
              this.damageEnemy(e, 165 + lvl * 45, true, 0.4, false);
            }
          }
        });
      }
    } else if (id === 'adrenaline') {
      this.adrenalineTimer = 7 + lvl;
      this.recomputeStats();
      audioSystem.playLootChime();
      this.bridge.onToast(t.notifications.adrenalineActive, 'info');
    }
  }

  private spawnImpactSpark(x: number, y: number, color: number, count = 6) {
    const save = this.bridge.getSaveData();
    const mult = save.settings.graphicsQuality === 'low' ? 0.4 : save.settings.graphicsQuality === 'medium' ? 0.7 : 1;
    const total = Math.max(2, Math.round(count * mult));
    for (let i = 0; i < total; i++) {
      const sp = this.add.image(x, y, 'tex_spark').setDepth(19).setTint(color);
      const ang = Math.random() * Math.PI * 2;
      sp.rotation = ang;
      sp.setScale(0.55 + Math.random() * 0.6);
      const dist = 16 + Math.random() * 34;
      this.tweens.add({
        targets: sp,
        x: x + Math.cos(ang) * dist,
        y: y + Math.sin(ang) * dist,
        alpha: 0,
        scaleX: 0.2,
        duration: 180 + Math.random() * 140,
        onComplete: () => sp.destroy(),
      });
    }
  }

  private spawnExplosionVfx(x: number, y: number, scale = 1, tint = 0xf97316) {
    const save = this.bridge.getSaveData();
    const ring = this.add.image(x, y, 'tex_shockwave_ring').setDepth(18).setTint(tint).setScale(0.25 * scale);
    this.tweens.add({
      targets: ring,
      scale: 1.45 * scale,
      alpha: 0,
      duration: 280,
      onComplete: () => ring.destroy(),
    });

    if (save.settings.graphicsQuality !== 'low') {
      const smokeCount = save.settings.graphicsQuality === 'high' ? 4 : 2;
      for (let i = 0; i < smokeCount; i++) {
        const sm = this.add
          .image(x + (Math.random() - 0.5) * 16, y + (Math.random() - 0.5) * 16, 'tex_smoke_puff')
          .setDepth(17)
          .setScale(0.5 * scale)
          .setAlpha(0.75);
        this.tweens.add({
          targets: sm,
          y: sm.y - 22 * scale,
          scale: 1.55 * scale,
          alpha: 0,
          duration: 420 + i * 70,
          onComplete: () => sm.destroy(),
        });
      }
    }

    this.spawnImpactSpark(x, y, tint, Math.round(12 * scale));
  }

  private getNearbyInteractable():
    | { type: 'ruin'; ruin: RuinData }
    | { type: 'event'; event: WorldEventData; cacheIndex?: number }
    | null {
    for (const chunk of this.loadedChunks.values()) {
      if (chunk.data.ruin) {
        const r = this.persistentRuins.get(chunk.data.ruin.id) ?? chunk.data.ruin;
        const d = Phaser.Math.Distance.Between(this.playerSprite.x, this.playerSprite.y, r.x, r.y);
        if (d < 85 && !r.opened) return { type: 'ruin', ruin: r };
      }
      if (chunk.data.event && !this.completedEvents.has(chunk.data.event.id)) {
        const ev = chunk.data.event;
        if (ev.type === 'equipment_warehouse') {
          const whState = this.warehouseStates.get(ev.id) ?? createActiveEventState(ev);
          this.warehouseStates.set(ev.id, whState);
          let bestIdx: number | undefined;
          let bestDist = 92;
          for (const node of whState.caches) {
            if (node.opened) continue;
            const d = Phaser.Math.Distance.Between(this.playerSprite.x, this.playerSprite.y, node.x, node.y);
            if (d < bestDist) {
              bestDist = d;
              bestIdx = node.index;
            }
          }
          if (bestIdx !== undefined) {
            return { type: 'event', event: ev, cacheIndex: bestIdx };
          }
        } else {
          // Don't prompt to re-trigger an already-active timed/ambush event
          if (this.activeWorldEvent?.event.id === ev.id) continue;
          const d = Phaser.Math.Distance.Between(this.playerSprite.x, this.playerSprite.y, ev.x, ev.y);
          if (d < 88) return { type: 'event', event: ev };
        }
      }
    }
    return null;
  }

  private spawnEventEnemyIds(ids: string[], cx: number, cy: number, radiusMin: number, radiusMax: number, eventId: string) {
    for (const id of ids) {
      const cfg = ENEMIES_CATALOG[id] ?? ENEMIES_CATALOG.grunt;
      const ang = Math.random() * Math.PI * 2;
      const rad = radiusMin + Math.random() * (radiusMax - radiusMin);
      this.spawnEnemy(cfg, cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad, false, eventId);
    }
  }

  private startWorldEvent(ev: WorldEventData) {
    if (this.completedEvents.has(ev.id) || this.activeWorldEvent?.event.id === ev.id) return;
    const save = this.bridge.getSaveData();
    const t = getTranslations(save.settings.language);
    const state = createActiveEventState(ev);
    this.activeWorldEvent = state;

    if (ev.type === 'supply_drop') {
      audioSystem.playUiClick(740);
      this.bridge.onToast(t.notifications.supplySecuring, 'info');
    } else if (ev.type === 'ambush') {
      const ids = getAmbushSpawnIds(this.stageConfig.stageNumber);
      state.ambushSpawnedCount = ids.length;
      this.spawnEventEnemyIds(ids, ev.x, ev.y, 175, 255, ev.id);
      audioSystem.playExplosion();
      this.shakeIntensity = Math.max(this.shakeIntensity, 5.5);
      this.bridge.onToast(t.notifications.ambushTriggered, 'warning');
    } else if (ev.type === 'survivor_rescue') {
      audioSystem.playUiClick(820);
      this.bridge.onToast(
        formatTemplate(t.notifications.rescueStarted, { sec: Math.round(RESCUE_HOLD_DURATION_SEC) }),
        'warning'
      );
    }
  }

  private completeWorldEvent(state: ActiveWorldEventState) {
    const ev = state.event;
    if (this.completedEvents.has(ev.id)) return;

    this.completedEvents.add(ev.id);
    ev.completed = true;
    this.persistentEvents.delete(ev.id);
    this.warehouseStates.delete(ev.id);
    if (this.activeWorldEvent?.event.id === ev.id) {
      this.activeWorldEvent = null;
    }
    this.eventZoneGraphics.clear();

    for (const vis of this.loadedChunks.values()) {
      if (vis.data.event?.id === ev.id) {
        vis.eventSprite?.destroy();
        vis.eventSprite = undefined;
        vis.eventLabel?.destroy();
        vis.eventLabel = undefined;
        vis.warehouseCrateSprites?.forEach((c) => c.destroy());
        vis.warehouseCrateSprites = undefined;
      }
    }

    const save = this.bridge.getSaveData();
    const t = getTranslations(save.settings.language);
    const reward = buildEventCompletionReward(ev, this.stageConfig.stageNumber);

    this.sessionCoins += reward.coins;
    this.sessionGems += reward.gems;
    this.sessionScore += reward.score;
    this.sessionMaterials += reward.materials;
    if (reward.healAmount > 0) {
      this.playerHealth = Math.min(this.stats.maxHealth, this.playerHealth + reward.healAmount);
    }
    if (reward.refillAmmo) {
      this.isReloading = false;
      this.ammo = this.stats.magazineCapacity;
      this.reloadBg.setVisible(false);
      this.reloadFill.setVisible(false);
    }
    if (reward.guaranteedItem) {
      this.sessionLoot.push(reward.guaranteedItem);
    }

    let droppedKey: KeyType | undefined;
    if (reward.keyDropChance > 0 && Math.random() < reward.keyDropChance) {
      const keys: KeyType[] = ['shelter', 'weapon_storage', 'vault', 'classified'];
      droppedKey = keys[Math.min(3, Math.floor(Math.random() * (1 + Math.ceil(this.stageConfig.stageNumber / 2))))];
      this.bridge.onToast(
        formatTemplate(t.notifications.keyRecovered, { key: t.enums.keys[droppedKey] ?? droppedKey }),
        'loot'
      );
    }

    this.spawnImpactSpark(ev.x, ev.y, 0x38bdf8, 16);
    audioSystem.playLootChime();

    this.bridge.onCollectLoot({
      coins: reward.coins,
      gems: reward.gems || undefined,
      score: reward.score,
      materials: reward.materials || undefined,
      key: droppedKey,
      item: reward.guaranteedItem,
      eventCompletedId: ev.id,
    });

    const title = t.catalog.eventTitles[ev.type] ?? ev.title;
    this.bridge.onToast(formatTemplate(t.notifications.eventSecured, { title, coins: reward.coins }), 'loot');
  }

  private updateWorldInteractions(dt: number) {
    const save = this.bridge.getSaveData();
    const t = getTranslations(save.settings.language);

    for (const chunk of this.loadedChunks.values()) {
      if (chunk.data.ruin) {
        const r = this.persistentRuins.get(chunk.data.ruin.id) ?? chunk.data.ruin;
        if (!r.discovered) {
          const d = Phaser.Math.Distance.Between(this.playerSprite.x, this.playerSprite.y, r.x, r.y);
          if (d < this.stats.detectionRange * 0.72) {
            r.discovered = true;
            this.persistentRuins.set(r.id, r);
            chunk.ruinLabel?.setVisible(true);
            this.bridge.onCollectLoot({ ruinDiscoveredId: r.id });
            const localizedName = getLocalizedRuinName(save.settings.language, r.ruinType, getRuinNameIndex(r));
            this.bridge.onToast(formatTemplate(t.notifications.discovered, { name: localizedName }), 'info');
          }
        }
      }

      // Auto-trigger ambush when player walks inside trigger perimeter
      if (chunk.data.event && !this.completedEvents.has(chunk.data.event.id)) {
        const ev = chunk.data.event;
        if (ev.type === 'ambush' && !this.activeWorldEvent) {
          const d = Phaser.Math.Distance.Between(this.playerSprite.x, this.playerSprite.y, ev.x, ev.y);
          if (d <= AMBUSH_TRIGGER_RADIUS) {
            this.startWorldEvent(ev);
          }
        }
      }
    }

    // Advance & render active world event perimeter
    this.eventZoneGraphics.clear();
    if (!this.activeWorldEvent) return;

    const active = this.activeWorldEvent;
    const ev = active.event;
    const distToEv = Phaser.Math.Distance.Between(this.playerSprite.x, this.playerSprite.y, ev.x, ev.y);

    if (ev.type === 'supply_drop' || ev.type === 'survivor_rescue') {
      const prevInZone = active.inZone;
      const step = advanceTimedEventState(active, dt, distToEv);
      const radius = ev.type === 'supply_drop' ? SUPPLY_ZONE_RADIUS : RESCUE_ZONE_RADIUS;
      const pct = Math.min(1, active.elapsed / Math.max(0.1, active.duration));
      const color = ev.type === 'supply_drop' ? 0x38bdf8 : 0x10b981;

      this.eventZoneGraphics.lineStyle(2.5, step.inZone ? color : 0xf59e0b, 0.8);
      this.eventZoneGraphics.strokeCircle(ev.x, ev.y, radius);
      this.eventZoneGraphics.fillStyle(color, step.inZone ? 0.12 : 0.05);
      this.eventZoneGraphics.fillCircle(ev.x, ev.y, radius);

      // Progress arc around objective
      this.eventZoneGraphics.lineStyle(4, 0xfbbf24, 0.95);
      this.eventZoneGraphics.beginPath();
      this.eventZoneGraphics.arc(ev.x, ev.y, 44, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * pct, false);
      this.eventZoneGraphics.strokePath();

      if (prevInZone && !step.inZone) {
        this.bridge.onToast(t.notifications.eventHoldZone, 'warning');
      }

      if (step.triggerRescueWave1) {
        this.spawnEventEnemyIds(getRescueWaveIds(1, this.stageConfig.stageNumber), ev.x, ev.y, 240, 320, ev.id);
      }
      if (step.triggerRescueWave2) {
        this.spawnEventEnemyIds(getRescueWaveIds(2, this.stageConfig.stageNumber), ev.x, ev.y, 240, 330, ev.id);
      }

      if (step.completed) {
        this.completeWorldEvent(active);
      }
    } else if (ev.type === 'ambush') {
      const livingAmbushers = this.enemies.filter((e) => e.alive && e.ambushEventId === ev.id).length;
      this.eventZoneGraphics.lineStyle(2, 0xef4444, 0.7);
      this.eventZoneGraphics.strokeCircle(ev.x, ev.y, AMBUSH_TRIGGER_RADIUS);
      if (livingAmbushers === 0) {
        this.completeWorldEvent(active);
      }
    }
  }

  private tryInteractNearby() {
    const target = this.getNearbyInteractable();
    if (!target) return;
    const save = this.bridge.getSaveData();
    const t = getTranslations(save.settings.language);

    if (target.type === 'ruin') {
      const r = target.ruin;
      const keyCount = save.keys[r.ruinType] ?? 0;
      const keyLabel = t.enums.keys[r.ruinType] ?? r.ruinType;
      if (keyCount <= 0) {
        this.bridge.onToast(formatTemplate(t.notifications.requiresKey, { key: keyLabel }), 'warning');
        audioSystem.playUiClick(240);
        return;
      }

      r.opened = true;
      r.discovered = true;
      this.persistentRuins.set(r.id, r);
      const vis = this.loadedChunks.get(r.chunkKey);
      vis?.ruinSprite?.setTexture('tex_ruin_opened').setDepth(3);
      vis?.ruinLabel?.setText(t.hud.openedRuinLabel).setColor('#10b981');

      const exclusiveIds = ['classified_helmet', 'classified_vest', 'assault_vest', 'recon_helmet', 'heavy_vest'];
      const rarities: Rarity[] = r.ruinType === 'classified' || r.ruinType === 'vault' ? ['Epic', 'Legendary'] : ['Rare', 'Epic'];
      const rarity = rarities[Math.floor(Math.random() * rarities.length)];
      const item = instantiateEquipment(exclusiveIds[Math.floor(Math.random() * exclusiveIds.length)], rarity, Math.max(1, this.stageConfig.stageNumber));

      const bonusCoins = 120 + this.stageConfig.stageNumber * 40;
      const bonusGems = r.ruinType === 'classified' ? 12 : 6;
      const bonusMaterials = 8;

      this.sessionCoins += bonusCoins;
      this.sessionGems += bonusGems;
      this.sessionMaterials += bonusMaterials;
      this.sessionLoot.push(item);

      audioSystem.playLootChime();
      this.spawnImpactSpark(r.x, r.y, 0xfbbf24, 16);
      this.bridge.onCollectLoot({
        coins: bonusCoins,
        gems: bonusGems,
        materials: bonusMaterials,
        item,
        ruinOpenedId: r.id,
        ruinKeyUsed: r.ruinType,
      });
      const rarityLabel = t.enums.rarities[item.rarity] ?? item.rarity;
      const itemName = t.catalog.equipment[item.templateId]?.name ?? item.name;
      this.bridge.onToast(
        formatTemplate(t.notifications.vaultOpened, { rarity: rarityLabel, name: itemName, gems: bonusGems }),
        'loot'
      );
    } else if (target.type === 'event') {
      const ev = target.event;
      if (ev.type === 'equipment_warehouse') {
        const whState = this.warehouseStates.get(ev.id) ?? createActiveEventState(ev);
        this.warehouseStates.set(ev.id, whState);
        const idx = target.cacheIndex ?? 0;
        const res = openWarehouseCache(whState, idx);
        if (!res.newlyOpened) return;

        // Destroy the specific crate/locker visual for this node
        const node = whState.caches[idx];
        this.spawnImpactSpark(node.x, node.y, 0x38bdf8, 10);
        for (const vis of this.loadedChunks.values()) {
          if (vis.data.event?.id !== ev.id) continue;
          if (idx === 0) {
            vis.eventSprite?.destroy();
            vis.eventSprite = undefined;
          } else if (vis.warehouseCrateSprites) {
            const matchIdx = vis.warehouseCrateSprites.findIndex(
              (sp) => Math.abs(sp.x - node.x) < 6 && Math.abs(sp.y - node.y) < 6
            );
            if (matchIdx >= 0) {
              vis.warehouseCrateSprites[matchIdx].destroy();
              vis.warehouseCrateSprites.splice(matchIdx, 1);
            }
          }
        }

        if (res.allOpened) {
          this.completeWorldEvent(whState);
        } else {
          this.sessionCoins += 20;
          this.sessionMaterials += 3;
          audioSystem.playLootChime();
          this.bridge.onCollectLoot({ coins: 20, materials: 3 });
          this.bridge.onToast(
            formatTemplate(t.notifications.warehouseCacheOpened, {
              opened: res.openedCount,
              total: res.totalCount,
              materials: 3,
            }),
            'loot'
          );
        }
      } else {
        this.startWorldEvent(ev);
      }
    }
  }

  private updateCameraAndWeather(dt: number) {
    if (this.shakeIntensity > 0.05) {
      const ox = (Math.random() - 0.5) * this.shakeIntensity * 2;
      const oy = (Math.random() - 0.5) * this.shakeIntensity * 2;
      this.cameras.main.setFollowOffset(ox, oy);
      this.shakeIntensity *= Math.pow(0.05, dt);
    } else {
      this.cameras.main.setFollowOffset(0, 0);
      this.shakeIntensity = 0;
    }

    const save = this.bridge.getSaveData();
    this.weatherGraphics.clear();
    this.nightOverlay.clear();
    if (!save.settings.weatherEffectsEnabled) return;

    const w = this.scale.width;
    const h = this.scale.height;
    const zoom = Math.max(0.25, this.cameras.main.zoom || 1);
    const spanW = w / zoom;
    const spanH = h / zoom;
    const left = -(spanW - w) * 0.5;
    const top = -(spanH - h) * 0.5;
    const weather: WeatherType = this.stageConfig.weather;

    if (weather === 'rain' || weather === 'storm') {
      this.weatherGraphics.lineStyle(1.3 / zoom, 0x94a3b8, weather === 'storm' ? 0.34 : 0.22);
      const count = save.settings.graphicsQuality === 'low' ? 35 : 80;
      for (let i = 0; i < count; i++) {
        const p = this.weatherParticles[i];
        p.x -= p.speed * 0.24 * dt;
        p.y += p.speed * dt;
        if (p.y > top + spanH + 20) {
          p.y = top - 20;
          p.x = left + Math.random() * (spanW + 160);
        }
        if (p.x < left - 40) p.x += spanW + 120;
        if (p.x > left + spanW + 160) p.x = left + Math.random() * spanW;
        this.weatherGraphics.lineBetween(p.x, p.y, p.x - 4, p.y + p.len);
      }
    } else if (weather === 'snow') {
      this.weatherGraphics.fillStyle(0xe2e8f0, 0.45);
      for (let i = 0; i < 65; i++) {
        const p = this.weatherParticles[i];
        p.x += Math.sin(this.stageElapsedSec + i) * 18 * dt;
        p.y += 75 * dt;
        if (p.y > top + spanH + 15) {
          p.y = top - 10;
          p.x = left + Math.random() * spanW;
        }
        if (p.x < left - 15 || p.x > left + spanW + 15) {
          p.x = left + Math.random() * spanW;
        }
        this.weatherGraphics.fillCircle(p.x, p.y, 2 / zoom);
      }
    } else if (weather === 'fog' || weather === 'sandstorm') {
      const col = weather === 'sandstorm' ? 0xd97706 : 0x94a3b8;
      this.weatherGraphics.fillStyle(col, weather === 'sandstorm' ? 0.14 : 0.12);
      this.weatherGraphics.fillRect(left - 4, top - 4, spanW + 8, spanH + 8);
    } else if (weather === 'night') {
      this.nightOverlay.fillStyle(0x020617, 0.34);
      this.nightOverlay.fillRect(left - 4, top - 4, spanW + 8, spanH + 8);
    }
  }

  private finishStage(victory: boolean, failureReason?: StageResult['failureReason']) {
    if (this.stageEnded) return;
    this.stageEnded = true;
    this.mouseFireHeld = false;
    this.touchFireHeld = false;

    const save = this.bridge.getSaveData();
    const result = buildStageResult({
      stageConfig: this.stageConfig,
      save,
      victory,
      failureReason,
      completionTimeSec: Math.round(this.stageElapsedSec),
      remainingTimeSec: Math.round(this.timeRemainingSec),
      session: {
        coins: this.sessionCoins,
        gems: this.sessionGems,
        score: this.sessionScore,
        materials: this.sessionMaterials,
        kills: this.sessionKills,
        elites: this.sessionElites,
        bossDefeated: this.bossDefeated,
        damageDealt: this.sessionDamageDealt,
        damageReceived: this.sessionDamageReceived,
        lootFound: this.sessionLoot,
      },
    });

    this.bridge.onStageFinished(result);
  }

  private formatActiveEventHudText(lang: SaveData['settings']['language']): string | null {
    const t = getTranslations(lang);
    if (this.activeWorldEvent) {
      const ev = this.activeWorldEvent.event;
      if (ev.type === 'supply_drop') {
        const pct = Math.min(100, Math.round((this.activeWorldEvent.elapsed / Math.max(0.1, this.activeWorldEvent.duration)) * 100));
        return formatTemplate(t.hud.activeEventSupply, { pct });
      }
      if (ev.type === 'ambush') {
        const remaining = this.enemies.filter((e) => e.alive && e.ambushEventId === ev.id).length;
        return formatTemplate(t.hud.activeEventAmbush, { n: remaining });
      }
      if (ev.type === 'survivor_rescue') {
        const sec = Math.max(0, Math.ceil(this.activeWorldEvent.duration - this.activeWorldEvent.elapsed));
        return formatTemplate(t.hud.activeEventRescue, { sec });
      }
    }
    // Check if player has partially looted an equipment warehouse nearby
    for (const [evId, wh] of this.warehouseStates.entries()) {
      if (this.completedEvents.has(evId)) continue;
      const opened = wh.caches.filter((c) => c.opened).length;
      if (opened > 0 && opened < wh.caches.length) {
        const d = Phaser.Math.Distance.Between(this.playerSprite.x, this.playerSprite.y, wh.event.x, wh.event.y);
        if (d < 420) {
          return formatTemplate(t.hud.activeEventWarehouse, { opened, total: wh.caches.length });
        }
      }
    }
    return null;
  }

  private pushHudSnapshot() {
    const save = this.bridge.getSaveData();
    const lang = save.settings.language;
    const t = getTranslations(lang);
    const boss = this.enemies.find((e) => e.alive && e.cfg.isBoss);
    const missionLiving = this.enemies.filter((e) => e.alive && e.isMissionEnemy);
    const nearestObjective = missionLiving[0];
    const objX = boss ? boss.sprite.x : nearestObjective ? nearestObjective.sprite.x : null;
    const objY = boss ? boss.sprite.y : nearestObjective ? nearestObjective.sprite.y : null;

    const compassAngleRad =
      objX !== null && objY !== null ? Phaser.Math.Angle.Between(this.playerSprite.x, this.playerSprite.y, objX, objY) : 0;
    const compassDistancePx =
      objX !== null && objY !== null ? Math.round(Phaser.Math.Distance.Between(this.playerSprite.x, this.playerSprite.y, objX, objY)) : 0;

    const nearby = this.getNearbyInteractable();
    let nearbyInteractPrompt: string | null = null;
    if (nearby?.type === 'ruin') {
      const kCount = save.keys[nearby.ruin.ruinType] ?? 0;
      const ruinName = getLocalizedRuinName(lang, nearby.ruin.ruinType, getRuinNameIndex(nearby.ruin));
      const keyName = t.enums.keys[nearby.ruin.ruinType] ?? nearby.ruin.ruinType;
      nearbyInteractPrompt =
        kCount > 0
          ? formatTemplate(t.hud.unlockPrompt, { name: ruinName, key: keyName })
          : formatTemplate(t.hud.lockedPrompt, { key: keyName });
    } else if (nearby?.type === 'event') {
      const ev = nearby.event;
      if (ev.type === 'supply_drop') {
        nearbyInteractPrompt = formatTemplate(t.hud.interactSupplyDrop, { sec: Math.round(SUPPLY_HOLD_DURATION_SEC) });
      } else if (ev.type === 'ambush') {
        nearbyInteractPrompt = t.hud.interactAmbush;
      } else if (ev.type === 'survivor_rescue') {
        nearbyInteractPrompt = t.hud.interactRescue;
      } else if (ev.type === 'equipment_warehouse') {
        const wh = this.warehouseStates.get(ev.id);
        const opened = wh ? wh.caches.filter((c) => c.opened).length : 0;
        const total = wh ? wh.caches.length : 3;
        nearbyInteractPrompt = formatTemplate(t.hud.interactWarehouse, { opened, total });
      } else {
        const evTitle = t.catalog.eventTitles[ev.type] ?? ev.title;
        nearbyInteractPrompt = formatTemplate(t.hud.securePrompt, { title: evTitle });
      }
    }

    const hud: HudSnapshot = {
      health: Math.max(0, Math.round(this.playerHealth)),
      maxHealth: this.stats.maxHealth,
      armor: this.stats.armor,
      ammo: this.ammo,
      magazineCapacity: this.stats.magazineCapacity,
      isReloading: this.isReloading,
      reloadProgress: this.isReloading ? Math.min(1, this.reloadElapsed / this.stats.reloadTime) : 0,
      stageNumber: this.stageConfig.stageNumber,
      stageName: getLocalizedStageTitle(lang, this.stageConfig.stageNumber),
      waveIndex: Math.min(this.stageConfig.waves.length, this.currentWaveIdx + 1),
      totalWaves: this.stageConfig.waves.length,
      remainingMissionEnemies: missionLiving.length,
      timeRemainingSec: Math.ceil(this.timeRemainingSec),
      biome: this.stageConfig.biome,
      weather: this.stageConfig.weather,
      bossActive: Boolean(boss),
      bossName: boss ? (t.catalog.enemies[boss.cfg.id] ?? boss.cfg.name) : '',
      bossHealth: boss ? Math.max(0, Math.round(boss.health)) : 0,
      bossMaxHealth: boss?.maxHealth ?? 1,
      coinsSession: this.sessionCoins,
      gemsSession: this.sessionGems,
      scoreSession: this.sessionScore,
      killsSession: this.sessionKills,
      keys: save.keys,
      abilityStates: save.equippedAbilities.map((id) => ({
        id,
        name: t.catalog.abilities[id]?.name ?? ABILITIES_CATALOG[id].name,
        cooldownRemaining: Number(this.abilityCooldowns[id].toFixed(1)),
        cooldownTotal: ABILITIES_CATALOG[id].cooldown,
      })),
      compassAngleRad,
      compassLabel: boss ? t.hud.boss : t.hud.objective,
      compassDistancePx,
      nearbyInteractPrompt,
      activeEventText: this.formatActiveEventHudText(lang),
      minimap: {
        playerX: this.playerSprite.x,
        playerY: this.playerSprite.y,
        playerRotation: this.playerAimAngle,
        objectiveX: objX,
        objectiveY: objY,
        enemies: this.enemies
          .filter((e) => e.alive && Phaser.Math.Distance.Between(this.playerSprite.x, this.playerSprite.y, e.sprite.x, e.sprite.y) < this.stats.detectionRange * 1.4)
          .map((e) => ({
            x: e.sprite.x,
            y: e.sprite.y,
            isElite: e.cfg.category === 'elite',
            isBoss: Boolean(e.cfg.isBoss),
            isKeyCarrier: e.cfg.category === 'key_carrier',
          })),
        ruins: [...this.persistentRuins.values()].map((r) => ({
          x: r.x,
          y: r.y,
          opened: r.opened,
          discovered: r.discovered,
          type: r.ruinType,
        })),
        events: [...this.persistentEvents.values()]
          .filter((ev) => !this.completedEvents.has(ev.id))
          .map((ev) => ({ x: ev.x, y: ev.y, type: ev.type })),
      },
    };

    this.bridge.onHudUpdate(hud);
  }
}
