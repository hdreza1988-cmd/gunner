import Phaser from 'phaser';
import { ABILITIES_CATALOG } from '../data/abilities';
import { getRegionForStage } from '../data/campaign';
import { ENEMIES_CATALOG } from '../data/enemies';
import { instantiateEquipment } from '../data/equipment';
import { getStageConfig } from '../data/stages';
import { WEAPONS_CATALOG } from '../data/weapons';
import {
  getLocalizedBuildingName,
  getLocalizedStageTitle,
  getTranslations,
} from '../i18n';
import { audioSystem } from '../systems/audioSystem';
import { computeAdaptiveZoom } from '../systems/cameraMath';
import {
  computeObstacleAvoidanceAngle,
  computePursuitSpeedMultiplier,
  findRelocationNearPlayer,
  shouldEnemyPursuePlayer,
} from '../systems/enemyAI';
import {
  DEFAULT_WEATHER_TRANSITION_DURATION_SEC,
  EnvironmentProfile,
  WeatherTransitionState,
  createWeatherTransition,
  getEnvironmentProfile,
  interpolateEnvironmentProfile,
  lerpColorHex,
  normalizeSeasonEnvironment,
  selectNextWaveEnvironment,
  stepWeatherTransition,
} from '../systems/environmentSystem';
import { buildStageResult, hasInventoryCapacity } from '../systems/rewardSettlement';
import { computePlayerStats } from '../systems/statCalculator';
import { hasCompletedTutorial, isTutorialEligibleForStage } from '../systems/tutorialSystem';
import { CHUNK_SIZE, GeneratedChunk, ObstacleRect, generateChunk } from '../systems/worldGenerator';
import {
  AbilityId,
  BuildingData,
  ComputedPlayerStats,
  EnemyConfig,
  EquipmentItem,
  HudSnapshot,
  KeyType,
  NotificationIconKind,
  Rarity,
  RuinData,
  SaveData,
  SeasonEnvironmentType,
  StageConfig,
  StageResult,
  TempUpgradeOption,
  TutorialStepId,
  WorldEventData,
} from '../types/game';
import {
  ENEMY_ANIM_SPECS,
  PLAYER_ANIM_DEFS,
  resolveEnemyAnimState,
  resolvePlayerAnimState,
} from './animationStates';
import {
  BuildingInteriorLayout,
  InteriorLootNode,
  createBuildingInteriorLayout,
} from './buildingInteriors';
import {
  ensureSeasonEnvironmentTextures,
  getSeasonalBuildingKey,
  getSeasonalGroundKey,
  getSeasonalObstacleKey,
} from './textures/SeasonalEnvironmentTextures';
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
    buildingContainerId?: string;
    buildingClearedId?: string;
    kills?: number;
    elites?: number;
    bosses?: number;
    damageDealt?: number;
  }) => void;
  onToast: (
    message: string,
    tone?: 'info' | 'loot' | 'warning',
    icon?: NotificationIconKind,
    dedupeKey?: string
  ) => void;
  onTutorialHint?: (stepId: TutorialStepId | null) => void;
  onCompleteTutorial?: (stepId: TutorialStepId) => void;
}

interface ActiveEnemy {
  uid: number;
  cfg: EnemyConfig;
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Image;
  roleRing?: Phaser.GameObjects.Arc;
  hpBg: Phaser.GameObjects.Rectangle;
  hpFill: Phaser.GameObjects.Rectangle;
  health: number;
  maxHealth: number;
  isMissionEnemy: boolean;
  ambushEventId?: string;
  attackCooldown: number;
  specialCooldown: number;
  prepareAnimTimer: number;
  attackAnimTimer: number;
  rangedAnimTimer: number;
  hurtAnimTimer: number;
  prevRotRad: number;
  phase: number;
  hitFlashTimer: number;
  slowTimer: number;
  alerted: boolean;
  steerSide: 1 | -1;
  stuckTimer: number;
  lastTrackX: number;
  lastTrackY: number;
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
  groundBlendTile: Phaser.GameObjects.TileSprite;
  ambientGraphics: Phaser.GameObjects.Graphics;
  envOverlayGraphics: Phaser.GameObjects.Graphics;
  dirtPathSprites: Phaser.GameObjects.Image[];
  forestDetailSprites: Phaser.GameObjects.Image[];
  obstacleSprites: Array<{ sprite: Phaser.GameObjects.Image; obs: ObstacleRect }>;
  ruinVariant: number;
  ruinSprite?: Phaser.GameObjects.Image;
  ruinLockSprite?: Phaser.GameObjects.Image;
  ruinGlow?: Phaser.GameObjects.Arc;
  eventSprite?: Phaser.GameObjects.Image;
  eventRing?: Phaser.GameObjects.Arc;
  warehouseCrateSprites?: Phaser.GameObjects.Image[];
  buildingSprite?: Phaser.GameObjects.Image;
  buildingBadge?: Phaser.GameObjects.Image;
  buildingDoorGlow?: Phaser.GameObjects.Arc;
}

interface ActiveInteriorSession {
  layout: BuildingInteriorLayout;
  exteriorReturnX: number;
  exteriorReturnY: number;
  visualObjects: Phaser.GameObjects.GameObject[];
  nodeSprites: Map<string, Phaser.GameObjects.Image>;
  nodeRings: Map<string, Phaser.GameObjects.Arc>;
  exitBadge: Phaser.GameObjects.Image;
}

export class PhaserGameScene extends Phaser.Scene {
  private bridge!: GameBridge;
  private stageConfig!: StageConfig;
  private stats!: ComputedPlayerStats;

  private playerShadow!: Phaser.GameObjects.Image;
  private playerSprite!: Phaser.GameObjects.Sprite;
  private playerWeaponSprite!: Phaser.GameObjects.Image;
  private playerAimAngle = 0;
  private playerPrevAimAngle = 0;
  private playerSpeedRatio = 0;
  private playerTurnDelta = 0;
  private playerShootAnimTimer = 0;
  private playerContinuousFireSec = 0;
  private playerIdleTimeSec = 0;
  private playerIdleVarTimer = 0;
  private playerInteractTimer = 0;
  private playerCollectLootTimer = 0;
  private playerDead = false;
  private aimLaser!: Phaser.GameObjects.Graphics;
  private muzzleSprite!: Phaser.GameObjects.Image;
  private targetReticle!: Phaser.GameObjects.Graphics;
  private reloadBg!: Phaser.GameObjects.Rectangle;
  private reloadFill!: Phaser.GameObjects.Rectangle;
  private reloadMagSprite!: Phaser.GameObjects.Image;
  private droneSprite: Phaser.GameObjects.Image | null = null;

  private worldLayer!: Phaser.GameObjects.Container;
  private eventZoneGraphics!: Phaser.GameObjects.Graphics;
  private weatherGraphics!: Phaser.GameObjects.Graphics;
  private nightOverlay!: Phaser.GameObjects.Graphics;
  private fogVignetteSprite!: Phaser.GameObjects.Image;
  private fogPuffSprites: Phaser.GameObjects.Image[] = [];

  private loadedChunks = new Map<string, LoadedChunkVisuals>();
  private persistentRuins = new Map<string, RuinData>();
  private persistentEvents = new Map<string, WorldEventData>();
  private persistentBuildings = new Map<string, BuildingData>();
  private completedEvents = new Set<string>();
  private activeWorldEvent: ActiveWorldEventState | null = null;
  private warehouseStates = new Map<string, ActiveWorldEventState>();
  private activeInterior: ActiveInteriorSession | null = null;
  private buildingTransitioning = false;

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
  private ammo = 15;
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
  private weatherOverlayAccumMs = 0;
  private weatherParticles: Array<{ x: number; y: number; len: number; speed: number; size: number; drift: number }> = [];
  private currentEnvironment: SeasonEnvironmentType = 'spring';
  private weatherTransition: WeatherTransitionState = createWeatherTransition('spring', 'spring');
  private environmentHistory: SeasonEnvironmentType[] = [];
  private startOriginX = 0;
  private startOriginY = 0;
  private autoInteractCooldown = 0;
  private needKeyToastCooldown = 0;
  private fullInvToastCooldown = 0;
  private activeTutorialHint: TutorialStepId | null = null;
  private lockedRuinHintTimer = 0;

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

    (['forest', 'city', 'base', 'industrial', 'desert', 'restricted'] as const).forEach((biome) => {
      this.load.image(`tex_ground_${biome}`, `/assets/scifi/environment/tile_${biome}.png`);
    });

    (['tree', 'ruin_wall', 'barrier', 'warehouse', 'tank', 'rock', 'crate'] as const).forEach((kind) => {
      this.load.image(`tex_obs_${kind}`, `/assets/scifi/environment/prop_${kind}.png`);
    });

    this.load.image('tex_ruin_locked', '/assets/scifi/environment/ruin_vault_locked.png');
    this.load.image('tex_ruin_opened', '/assets/scifi/environment/ruin_vault_opened.png');

    (['supply_drop', 'ambush', 'survivor_rescue', 'equipment_warehouse'] as const).forEach((evType) => {
      this.load.image(`tex_evt_${evType}`, `/assets/scifi/environment/evt_${evType}.png`);
    });

    // Enterable Sci-Fi Buildings & Interior Facility Assets
    this.load.image('tex_building_closed', '/assets/scifi/buildings/building_outpost_closed.png');
    this.load.image('tex_building_half', '/assets/scifi/buildings/building_outpost_door_half.png');
    this.load.image('tex_building_open', '/assets/scifi/buildings/building_outpost_open.png');
    this.load.image('tex_interior_floor', '/assets/scifi/buildings/interior_floor.png');
    this.load.image('tex_interior_wall', '/assets/scifi/buildings/interior_wall.png');
    this.load.image('tex_interior_console', '/assets/scifi/buildings/interior_console.png');
    this.load.image('tex_interior_chest', '/assets/scifi/buildings/interior_chest.png');
    this.load.image('tex_interior_chest_opened', '/assets/scifi/buildings/interior_chest_opened.png');
    this.load.image('tex_interior_cryopod', '/assets/scifi/buildings/interior_cryopod.png');
    this.load.image('tex_interior_exit_pad', '/assets/scifi/buildings/interior_exit_pad.png');

    // Dark Semi-Realistic VFX
    this.load.image('tex_contact_shadow', '/assets/scifi/vfx/contact_shadow.png');
    this.load.image('tex_muzzle', '/assets/scifi/vfx/muzzle_plasma.png');
    this.load.image('tex_bullet_player', '/assets/scifi/vfx/bullet_plasma.png');
    this.load.image('tex_bullet_enemy', '/assets/scifi/vfx/bullet_enemy_bio.png');

    // Dark Semi-Realistic Top-Down Hero & Enemy Cutouts
    this.load.image('tex_master_player', '/assets/scifi/units/player_base.png');
    this.load.image('tex_master_player_preview', '/assets/scifi/units/player_preview.png');
    Object.keys(ENEMIES_CATALOG).forEach((enemyId) => {
      this.load.image(`tex_master_enemy_${enemyId}`, `/assets/scifi/units/${enemyId}.png`);
    });
  }

  private registerPlayerAnimationsForSheet(playerSheetKey: string) {
    if (!this.textures.exists(playerSheetKey)) return;
    for (const def of PLAYER_ANIM_DEFS) {
      const animKey = `${playerSheetKey}_${def.state}`;
      if (!this.anims.exists(animKey)) {
        this.anims.create({
          key: animKey,
          frames: this.anims.generateFrameNumbers(playerSheetKey, { frames: def.frames }),
          frameRate: def.frameRate,
          repeat: def.repeat,
        });
      }
      if (!this.anims.exists(def.key)) {
        this.anims.create({
          key: def.key,
          frames: this.anims.generateFrameNumbers(playerSheetKey, { frames: def.frames }),
          frameRate: def.frameRate,
          repeat: def.repeat,
        });
      }
    }
  }

  private registerSpriteAnimations(playerSheetKey = 'sheet_player') {
    this.registerPlayerAnimationsForSheet(playerSheetKey);

    Object.values(ENEMIES_CATALOG).forEach((cfg) => {
      const sheetKey = `sheet_enemy_${cfg.id}`;
      if (!this.textures.exists(sheetKey)) return;
      for (const spec of ENEMY_ANIM_SPECS) {
        const animKey = `enemy_${spec.state}_${cfg.id}`;
        if (!this.anims.exists(animKey)) {
          this.anims.create({
            key: animKey,
            frames: this.anims.generateFrameNumbers(sheetKey, { frames: spec.frames }),
            frameRate: spec.frameRate,
            repeat: spec.repeat,
          });
        }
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
    this.bridge.onToast('', 'loot', 'loot');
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
    const playerKey = bakePlayerTexture(this, save);
    this.registerPlayerAnimationsForSheet(playerKey);
    if (this.playerSprite.texture.key !== playerKey) {
      this.playerSprite.setTexture(playerKey, 0);
    }
    const weaponTexKey = `tex_held_weapon_${save.equippedWeaponId}`;
    if (this.playerWeaponSprite && this.textures.exists(weaponTexKey)) {
      this.playerWeaponSprite.setTexture(weaponTexKey);
    }
    this.applyCameraZoom(save);
    this.recomputeStats();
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
    this.registerPlayerAnimationsForSheet(playerKey);
    this.startOriginX = this.stageConfig.spawnOffset.x;
    this.startOriginY = this.stageConfig.spawnOffset.y;
    this.currentEnvironment = normalizeSeasonEnvironment(this.stageConfig.weather);
    this.weatherTransition = createWeatherTransition(this.currentEnvironment, this.currentEnvironment);
    this.weatherOverlayAccumMs = 0;
    this.environmentHistory = [this.currentEnvironment];
    this.autoInteractCooldown = 0;
    this.needKeyToastCooldown = 0;
    this.fullInvToastCooldown = 0;
    this.activeTutorialHint = null;
    this.lockedRuinHintTimer = 0;

    this.playerSprite.setTexture(playerKey, 0);
    this.playerSprite.setOrigin(0.5, 0.5);
    this.playerSprite.setDisplaySize(90, 90);
    this.playerSprite.setRotation(0);
    this.playerSprite.setFlipX(false);
    this.playerSprite.clearTint();
    this.playerSprite.setPosition(this.startOriginX, this.startOriginY);
    const weaponTexKey = `tex_held_weapon_${save.equippedWeaponId}`;
    const [wSx, wSy] = this.getHeldWeaponScale(save.equippedWeaponId);
    if (this.playerWeaponSprite) {
      if (this.textures.exists(weaponTexKey)) this.playerWeaponSprite.setTexture(weaponTexKey);
      this.playerWeaponSprite
        .setPosition(this.startOriginX + 12, this.startOriginY + 4)
        .setOrigin(0.28, 0.5)
        .setRotation(0)
        .setScale(wSx, wSy)
        .setAlpha(1)
        .setVisible(true);
    }
    this.reloadMagSprite?.setVisible(false);
    this.recoilKick = 0;
    this.playerShadow.setPosition(this.startOriginX, this.startOriginY + 6).setVisible(save.settings.shadowsEnabled);
    this.playerAimAngle = 0;
    this.playerPrevAimAngle = 0;
    this.playerSpeedRatio = 0;
    this.playerTurnDelta = 0;
    this.playerShootAnimTimer = 0;
    this.playerContinuousFireSec = 0;
    this.playerIdleTimeSec = 0;
    this.playerIdleVarTimer = 0;
    this.playerInteractTimer = 0;
    this.playerCollectLootTimer = 0;
    this.playerDead = false;
    this.buildingTransitioning = false;

    this.cameras.main.centerOn(this.startOriginX, this.startOriginY);
    this.applyCameraZoom(save);

    this.updateChunksAroundPlayer();
    this.applyWaveEnvironment(this.currentEnvironment, false, true);
    audioSystem.setMusicMode('combat');
    audioSystem.setEnvironmentAudio(this.currentEnvironment, true);
    this.spawnCurrentWave();
    this.evaluateInitialTutorialHint();
    this.pushHudSnapshot();
  }

  public create() {
    const save = this.bridge.getSaveData();
    ensureBaseTextures(this);
    const playerKey = bakePlayerTexture(this, save);
    this.registerSpriteAnimations(playerKey);

    this.worldLayer = this.add.container(0, 0).setDepth(1);
    this.eventZoneGraphics = this.add.graphics().setDepth(4);
    this.aimLaser = this.add.graphics().setDepth(9.5);

    this.playerShadow = this.add.image(0, 6, 'tex_contact_shadow').setDisplaySize(54, 54).setDepth(9);
    this.playerSprite = this.add.sprite(0, 0, playerKey, 0).setDisplaySize(90, 90).setDepth(this.yDepth(0));
    const initWeaponKey = this.textures.exists(`tex_held_weapon_${save.equippedWeaponId}`)
      ? `tex_held_weapon_${save.equippedWeaponId}`
      : 'tex_held_weapon_m9_service';
    const [initWSx, initWSy] = this.getHeldWeaponScale(save.equippedWeaponId);
    this.playerWeaponSprite = this.add
      .image(12, 0, initWeaponKey)
      .setOrigin(0.28, 0.5)
      .setScale(initWSx, initWSy)
      .setDepth(this.yDepth(0) + 0.05);
    this.reloadMagSprite = this.add.image(0, 0, 'tex_mag_cell').setDisplaySize(14, 9).setDepth(14).setVisible(false);
    this.targetReticle = this.add.graphics().setDepth(15);
    this.muzzleSprite = this.add.image(0, 0, 'tex_muzzle').setDepth(14).setVisible(false);
    this.reloadBg = this.add.rectangle(0, 34, 42, 6, 0x09090b, 0.85).setDepth(16).setVisible(false);
    this.reloadFill = this.add.rectangle(0, 34, 40, 4, 0x22d3ee, 1).setDepth(17).setVisible(false);

    this.weatherGraphics = this.add.graphics().setScrollFactor(0).setDepth(30);
    this.nightOverlay = this.add.graphics().setScrollFactor(0).setDepth(28);
    this.fogVignetteSprite = this.add
      .image(this.scale.width * 0.5, this.scale.height * 0.5, 'tex_fog_vignette')
      .setScrollFactor(0)
      .setDepth(28.5)
      .setVisible(false);
    this.fogPuffSprites = [];
    for (let i = 0; i < 12; i++) {
      const puff = this.add
        .image(Math.random() * this.scale.width, Math.random() * this.scale.height, 'tex_smoke_puff')
        .setScrollFactor(0)
        .setDepth(28.8)
        .setTint(0x94a3b8)
        .setAlpha(0.16)
        .setDisplaySize(280 + (i % 3) * 90, 140 + (i % 4) * 40)
        .setVisible(false);
      this.fogPuffSprites.push(puff);
    }

    for (let i = 0; i < 95; i++) {
      this.weatherParticles.push({
        x: Math.random() * 1600,
        y: Math.random() * 1000,
        len: 10 + Math.random() * 14,
        speed: 360 + Math.random() * 240,
        size: 1.5 + Math.random() * 2.4,
        drift: Math.random() * Math.PI * 2,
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
      audioSystem.setEnvironmentAudio(null, false);
    });
    this.events.once(Phaser.Scenes.Events.DESTROY, () => {
      window.removeEventListener('blur', this.handleWindowBlur);
      audioSystem.setEnvironmentAudio(null, false);
    });

    this.startNewStage(save.currentStage);
  }

  private getHeldWeaponScale(weaponId: string): [number, number] {
    if (weaponId === 'm9_service') return [32 / 96, 12 / 32];
    if (weaponId === 'sr25_marksman' || weaponId === 'm249_saw' || weaponId === 'arc7_railcarbine') {
      return [48 / 96, 15 / 32];
    }
    return [42 / 96, 14 / 32];
  }

  private handleWindowBlur = () => {
    this.mouseFireHeld = false;
    this.touchFireHeld = false;
    this.mobileMoveVec.x = 0;
    this.mobileMoveVec.y = 0;
  };

  public shutdown() {
    window.removeEventListener('blur', this.handleWindowBlur);
    audioSystem.setEnvironmentAudio(null, false);
  }

  private recomputeStats() {
    const save = this.bridge.getSaveData();
    this.stats = computePlayerStats(save, this.tempUpgrades, this.adrenalineTimer > 0);
  }

  private clearStageEntities() {
    for (const e of this.enemies) {
      e.sprite.destroy();
      e.shadow.destroy();
      e.roleRing?.destroy();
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
    this.persistentBuildings.clear();
    this.warehouseStates.clear();
    this.activeWorldEvent = null;
    this.destroyActiveInterior();
    this.buildingTransitioning = false;
    this.eventZoneGraphics?.clear();
    this.aimLaser?.clear();
    this.lockedEnemy = null;
  }

  private destroyActiveInterior() {
    if (!this.activeInterior) return;
    for (const obj of this.activeInterior.visualObjects) {
      obj.destroy();
    }
    this.activeInterior.nodeSprites.clear();
    this.activeInterior.nodeRings.clear();
    this.activeInterior = null;
  }

  private destroyChunkVisuals(vis: LoadedChunkVisuals) {
    vis.groundTile.destroy();
    vis.groundBlendTile.destroy();
    vis.ambientGraphics.destroy();
    vis.envOverlayGraphics.destroy();
    vis.dirtPathSprites.forEach((s) => s.destroy());
    vis.forestDetailSprites.forEach((s) => s.destroy());
    vis.obstacleSprites.forEach((s) => s.sprite.destroy());
    vis.ruinSprite?.destroy();
    vis.ruinLockSprite?.destroy();
    vis.ruinGlow?.destroy();
    vis.eventSprite?.destroy();
    vis.eventRing?.destroy();
    vis.warehouseCrateSprites?.forEach((c) => c.destroy());
    vis.buildingSprite?.destroy();
    vis.buildingBadge?.destroy();
    vis.buildingDoorGlow?.destroy();
  }

  private getEffectiveEnvProfile(): EnvironmentProfile {
    if (this.weatherTransition.active) {
      return interpolateEnvironmentProfile(
        this.weatherTransition.fromEnv,
        this.weatherTransition.toEnv,
        this.weatherTransition.easedProgress
      );
    }
    return getEnvironmentProfile(this.currentEnvironment);
  }

  private updateChunksAroundPlayer() {
    if (this.activeInterior) return;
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

  private renderChunkEnvironmentOverlay(vis: LoadedChunkVisuals, env: SeasonEnvironmentType, redrawOverlays = true) {
    const trans = this.weatherTransition;
    const isBlending = trans.active;
    const activeEnv = isBlending ? (trans.easedProgress >= 0.5 ? trans.toEnv : trans.fromEnv) : env;

    ensureSeasonEnvironmentTextures(this, vis.data.biome, isBlending ? trans.fromEnv : env);
    if (isBlending) {
      ensureSeasonEnvironmentTextures(this, vis.data.biome, trans.toEnv);
    }

    const profile = isBlending
      ? interpolateEnvironmentProfile(trans.fromEnv, trans.toEnv, trans.easedProgress)
      : getEnvironmentProfile(env);

    // Smooth ground tile crossfade
    const baseGroundEnv = isBlending ? trans.fromEnv : env;
    const baseGroundKey = getSeasonalGroundKey(vis.data.biome, baseGroundEnv);
    if (this.textures.exists(baseGroundKey)) {
      if (vis.groundTile.texture.key !== baseGroundKey) {
        vis.groundTile.setTexture(baseGroundKey);
      }
      vis.groundTile.clearTint();
    } else {
      vis.groundTile.setTint(profile.groundTint);
    }

    if (isBlending) {
      const targetGroundKey = getSeasonalGroundKey(vis.data.biome, trans.toEnv);
      if (this.textures.exists(targetGroundKey) && vis.groundBlendTile.texture.key !== targetGroundKey) {
        vis.groundBlendTile.setTexture(targetGroundKey);
      }
      vis.groundBlendTile.setVisible(trans.easedProgress > 0.004).setAlpha(trans.easedProgress);
    } else {
      vis.groundBlendTile.setVisible(false).setAlpha(0);
    }

    // Harmonize forest ground props smoothly with active season tint
    for (const detailSp of vis.forestDetailSprites) {
      if (isBlending || env !== 'spring') {
        detailSp.setTint(profile.foliageTint);
      } else {
        detailSp.clearTint();
      }
    }

    // Update obstacle textures (preserving individual procedural variants)
    for (const item of vis.obstacleSprites) {
      if (item.obs.kind === 'building_solid') continue;
      const obsKey = getSeasonalObstacleKey(item.obs.kind, activeEnv, item.obs.variant ?? 0);
      if (this.textures.exists(obsKey)) {
        if (item.sprite.texture.key !== obsKey) {
          item.sprite.setTexture(obsKey);
        }
        if (isBlending) {
          item.sprite.setTint(item.obs.kind === 'tree' ? profile.foliageTint : profile.structureTint);
        } else {
          item.sprite.clearTint();
        }
      } else {
        item.sprite.setTint(item.obs.kind === 'tree' ? profile.foliageTint : profile.structureTint);
      }
    }

    if (vis.buildingSprite) {
      const bKey = getSeasonalBuildingKey('closed', activeEnv);
      if (this.textures.exists(bKey) && vis.buildingSprite.texture.key !== bKey) {
        vis.buildingSprite.setTexture(bKey);
      }
    }

    if (!redrawOverlays) return;

    const g = vis.envOverlayGraphics;
    g.clear();
    const wx = vis.data.cx * CHUNK_SIZE;
    const wy = vis.data.cy * CHUNK_SIZE;

    // Smoothly scaled snowdrifts / frost banks
    if (profile.snowAccumulation > 0.04) {
      const sAmt = profile.snowAccumulation;
      for (let i = 0; i < 8; i++) {
        const px = wx + ((Math.abs(vis.data.cx * 73 + i * 197) % (CHUNK_SIZE - 140)) + 70);
        const py = wy + ((Math.abs(vis.data.cy * 91 + i * 251) % (CHUNK_SIZE - 140)) + 70);
        g.fillStyle(0xcbd5e1, 0.19 * sAmt);
        g.fillEllipse(px, py, 78, 44);
        g.fillStyle(0xf1f5f9, 0.26 * sAmt);
        g.fillEllipse(px - 6, py - 3, 36, 18);
      }
    }

    // Smoothly scaled rainwater pools
    if (profile.wetnessSheen > 0.25) {
      const wetAmt = Math.min(1, (profile.wetnessSheen - 0.25) / 0.7);
      for (let i = 0; i < 6; i++) {
        const px = wx + ((Math.abs(vis.data.cx * 113 + i * 179) % (CHUNK_SIZE - 160)) + 80);
        const py = wy + ((Math.abs(vis.data.cy * 137 + i * 223) % (CHUNK_SIZE - 160)) + 80);
        g.fillStyle(0x09111c, 0.42 * wetAmt);
        g.fillEllipse(px, py, 82, 46);
        g.lineStyle(1, 0x38bdf8, 0.18 * wetAmt);
        g.strokeEllipse(px, py, 64, 34);
      }
    }

    // Low-lying ground mist banks scaled by fog density
    if (profile.fogDensity > 0.12) {
      const mistAmt = Math.min(1, profile.fogDensity);
      for (let i = 0; i < 6; i++) {
        const px = wx + ((Math.abs(vis.data.cx * 89 + i * 173) % (CHUNK_SIZE - 150)) + 75);
        const py = wy + ((Math.abs(vis.data.cy * 107 + i * 239) % (CHUNK_SIZE - 150)) + 75);
        g.fillStyle(0x94a3b8, 0.13 * mistAmt);
        g.fillEllipse(px, py, 118, 52);
      }
    }

    // Autumn leaf litter / summer dry dust subtle weights
    const autumnWeight =
      activeEnv === 'autumn'
        ? 1 - (isBlending ? Math.abs(trans.easedProgress - (trans.toEnv === 'autumn' ? 1 : 0)) : 0)
        : 0;
    if (autumnWeight > 0.05) {
      for (let i = 0; i < 8; i++) {
        const px = wx + ((Math.abs(vis.data.cx * 61 + i * 149) % (CHUNK_SIZE - 120)) + 60);
        const py = wy + ((Math.abs(vis.data.cy * 83 + i * 211) % (CHUNK_SIZE - 120)) + 60);
        g.fillStyle(0x9a3412, 0.22 * autumnWeight);
        g.fillEllipse(px, py, 10, 5);
      }
    }
  }

  private applyWaveEnvironment(env: SeasonEnvironmentType, notify: boolean, instant = false) {
    if (instant || env === this.currentEnvironment) {
      this.currentEnvironment = env;
      this.weatherTransition = createWeatherTransition(env, env);
      audioSystem.setEnvironmentAudio(env, !this.activeInterior);
      for (const vis of this.loadedChunks.values()) {
        this.renderChunkEnvironmentOverlay(vis, env, true);
      }
    } else {
      const fromEnv = this.weatherTransition.active
        ? this.weatherTransition.easedProgress >= 0.5
          ? this.weatherTransition.toEnv
          : this.weatherTransition.fromEnv
        : this.currentEnvironment;
      this.weatherTransition = createWeatherTransition(
        fromEnv,
        env,
        DEFAULT_WEATHER_TRANSITION_DURATION_SEC
      );
      this.weatherOverlayAccumMs = 0;
      audioSystem.setEnvironmentTransition(fromEnv, env, 0, !this.activeInterior);
      for (const vis of this.loadedChunks.values()) {
        this.renderChunkEnvironmentOverlay(vis, env, true);
      }
    }
    if (notify) {
      this.bridge.onToast('', 'info', 'weather', `env_${env}`);
    }
  }

  private loadChunkVisuals(cx: number, cy: number, save: SaveData) {
    const openedSet = new Set(save.openedRuins);
    const discoveredSet = new Set(save.discoveredRuins);
    const clearedBldgsSet = new Set(save.clearedBuildings ?? []);
    const spawnChunk = {
      cx: Math.floor(this.startOriginX / CHUNK_SIZE),
      cy: Math.floor(this.startOriginY / CHUNK_SIZE),
    };
    const data = generateChunk(
      save.worldSeed,
      cx,
      cy,
      this.stageConfig.biome,
      openedSet,
      discoveredSet,
      this.completedEvents,
      clearedBldgsSet,
      this.stageConfig.layoutVariant,
      spawnChunk
    );

    const activeEnv = this.weatherTransition.active
      ? this.weatherTransition.easedProgress >= 0.5
        ? this.weatherTransition.toEnv
        : this.weatherTransition.fromEnv
      : this.currentEnvironment;
    ensureSeasonEnvironmentTextures(this, data.biome, activeEnv);

    const wx = cx * CHUNK_SIZE;
    const wy = cy * CHUNK_SIZE;

    const groundTile = this.add
      .tileSprite(wx + CHUNK_SIZE / 2, wy + CHUNK_SIZE / 2, CHUNK_SIZE, CHUNK_SIZE, `tex_ground_${data.biome}`)
      .setDepth(0);
    const groundBlendTile = this.add
      .tileSprite(wx + CHUNK_SIZE / 2, wy + CHUNK_SIZE / 2, CHUNK_SIZE, CHUNK_SIZE, `tex_ground_${data.biome}`)
      .setDepth(0.2)
      .setVisible(false)
      .setAlpha(0);
    this.worldLayer.add(groundTile);
    this.worldLayer.add(groundBlendTile);

    // Subtle sci-fi battlefield wear details + stage layout architectural ground landmarks
    const ambientGraphics = this.add.graphics().setDepth(1);
    const envOverlayGraphics = this.add.graphics().setDepth(3.2);
    const midX = wx + CHUNK_SIZE * 0.5;
    const midY = wy + CHUNK_SIZE * 0.5;
    const layoutVariant = this.stageConfig.layoutVariant;
    const biomeAccentMap: Record<StageConfig['biome'], number> = {
      forest: 0x2dd4bf,
      city: 0x38bdf8,
      base: 0x22d3ee,
      industrial: 0xf59e0b,
      desert: 0xfb923c,
      restricted: 0xc084fc,
    };
    const biomeAccent = biomeAccentMap[data.biome] ?? 0x22d3ee;

    if (layoutVariant === 'corridor_gauntlet') {
      ambientGraphics.fillStyle(0x091326, 0.28);
      ambientGraphics.fillRect(wx, midY - 68, CHUNK_SIZE, 136);
      ambientGraphics.lineStyle(2, biomeAccent, 0.22);
      ambientGraphics.lineBetween(wx, midY - 68, wx + CHUNK_SIZE, midY - 68);
      ambientGraphics.lineBetween(wx, midY + 68, wx + CHUNK_SIZE, midY + 68);
      for (let sx = wx + 70; sx < wx + CHUNK_SIZE - 40; sx += 150) {
        ambientGraphics.lineStyle(2, biomeAccent, 0.26);
        ambientGraphics.lineBetween(sx - 18, midY - 22, sx + 18, midY);
        ambientGraphics.lineBetween(sx - 18, midY + 22, sx + 18, midY);
      }
    } else if (layoutVariant === 'outpost_cluster') {
      ambientGraphics.lineStyle(1.8, biomeAccent, 0.16);
      ambientGraphics.strokeRect(wx + 24, wy + 24, CHUNK_SIZE - 48, CHUNK_SIZE - 48);
      ambientGraphics.strokeCircle(midX, midY, 84);
    } else if (layoutVariant === 'ruin_sector') {
      ambientGraphics.lineStyle(2, biomeAccent, 0.18);
      ambientGraphics.strokeCircle(midX, midY, 130);
      ambientGraphics.strokeCircle(midX, midY, 88);
      ambientGraphics.lineBetween(wx, midY, wx + CHUNK_SIZE, midY);
      ambientGraphics.lineBetween(midX, wy, midX, wy + CHUNK_SIZE);
    } else {
      if (cx === spawnChunk.cx && cy === spawnChunk.cy) {
        ambientGraphics.lineStyle(1.4, biomeAccent, 0.08);
        ambientGraphics.strokeCircle(this.startOriginX, this.startOriginY, 62);
      }
    }

    for (const prop of data.ambientProps) {
      if (prop.kind === 'crater') {
        ambientGraphics.fillStyle(0x06090e, 0.24);
        ambientGraphics.fillEllipse(prop.x, prop.y, 30 * prop.scale, 24 * prop.scale);
        ambientGraphics.fillStyle(0x020408, 0.28);
        ambientGraphics.fillEllipse(prop.x + 2, prop.y + 2, 16 * prop.scale, 12 * prop.scale);
      } else if (prop.kind === 'track') {
        ambientGraphics.lineStyle(2, 0x0b0f17, 0.22);
        const dx = Math.cos(prop.angle) * 28 * prop.scale;
        const dy = Math.sin(prop.angle) * 28 * prop.scale;
        ambientGraphics.lineBetween(prop.x - dx, prop.y - dy, prop.x + dx, prop.y + dy);
        ambientGraphics.lineBetween(prop.x - dx + 7, prop.y - dy + 5, prop.x + dx + 7, prop.y + dy + 5);
      } else {
        ambientGraphics.fillStyle(0x090d14, 0.1);
        ambientGraphics.fillEllipse(prop.x, prop.y, 38 * prop.scale, 28 * prop.scale);
      }
    }

    // Natural worn forest dirt trails
    const dirtPathSprites: Phaser.GameObjects.Image[] = [];
    if (this.textures.exists('tex_forest_dirt_node')) {
      for (const dp of data.dirtPaths ?? []) {
        const sp = this.add
          .image(dp.x, dp.y, 'tex_forest_dirt_node')
          .setDepth(0.8)
          .setRotation(dp.angle)
          .setScale(dp.scaleX, dp.scaleY)
          .setAlpha(0.65);
        this.worldLayer.add(sp);
        dirtPathSprites.push(sp);
      }
    }

    // Rich non-blocking forest floor details (ferns, bushes, muted wildflowers, fallen logs, leaf litter, military debris)
    const forestDetailSprites: Phaser.GameObjects.Image[] = [];
    for (const fd of data.forestDetails ?? []) {
      if (!this.textures.exists(fd.textureKey)) continue;
      const sp = this.add
        .image(fd.x, fd.y, fd.textureKey)
        .setDepth(fd.depthOffset)
        .setRotation(fd.angle)
        .setScale(fd.scale);
      forestDetailSprites.push(sp);
    }

    const obstacleSprites: Array<{ sprite: Phaser.GameObjects.Image; obs: ObstacleRect }> = [];
    for (const obs of data.obstacles) {
      if (obs.kind === 'building_solid') continue;
      const obsKey = getSeasonalObstacleKey(obs.kind, activeEnv, obs.variant ?? 0);
      const texKey = this.textures.exists(obsKey) ? obsKey : `tex_obs_${obs.kind}`;
      const sp = this.add
        .image(obs.x, obs.y, texKey)
        .setDepth(this.yDepth(obs.y))
        .setRotation(obs.rotationRad ?? 0);
      const scaleMult = obs.scale ?? 1;
      const drawW = Math.round(obs.w * 1.38 * scaleMult);
      const drawH = Math.round(obs.h * 1.38 * scaleMult);
      sp.setDisplaySize(Math.max(drawW, 78), Math.max(drawH, 78));
      obstacleSprites.push({ sprite: sp, obs });
    }

    const ruinVariant = Math.abs(cx * 3 + cy * 5) % 3;
    let ruinSprite: Phaser.GameObjects.Image | undefined;
    let ruinLockSprite: Phaser.GameObjects.Image | undefined;
    let ruinGlow: Phaser.GameObjects.Arc | undefined;
    if (data.ruin) {
      const savedRuin = this.persistentRuins.get(data.ruin.id) ?? data.ruin;
      this.persistentRuins.set(savedRuin.id, savedRuin);
      ruinGlow = this.add
        .circle(savedRuin.x, savedRuin.y, 64, savedRuin.opened ? 0x10b981 : 0xf59e0b, 0.1)
        .setStrokeStyle(2, savedRuin.opened ? 0x34d399 : 0xfbbf24, 0.45)
        .setDepth(2.5);
      const vKey = `tex_ruin_${savedRuin.opened ? 'opened' : 'locked'}_v${ruinVariant}`;
      const rKey = this.textures.exists(vKey)
        ? vKey
        : savedRuin.opened
          ? 'tex_ruin_opened'
          : 'tex_ruin_locked';
      ruinSprite = this.add
        .image(savedRuin.x, savedRuin.y, rKey)
        .setDisplaySize(128, 128)
        .setDepth(savedRuin.opened ? 3 : this.yDepth(savedRuin.y));
      ruinLockSprite = this.add
        .image(savedRuin.x, savedRuin.y - 28, 'tex_lock_icon')
        .setDisplaySize(30, 30)
        .setDepth(17.5)
        .setVisible(!savedRuin.opened);
    }

    let eventSprite: Phaser.GameObjects.Image | undefined;
    let eventRing: Phaser.GameObjects.Arc | undefined;
    let warehouseCrateSprites: Phaser.GameObjects.Image[] | undefined;

    if (data.event && !this.completedEvents.has(data.event.id)) {
      this.persistentEvents.set(data.event.id, data.event);

      const whState =
        data.event.type === 'equipment_warehouse'
          ? this.warehouseStates.get(data.event.id) ?? createActiveEventState(data.event)
          : null;
      if (whState) {
        this.warehouseStates.set(data.event.id, whState);
      }

      const evtColor =
        data.event.type === 'ambush'
          ? 0xf43f5e
          : data.event.type === 'survivor_rescue'
            ? 0x10b981
            : data.event.type === 'equipment_warehouse'
              ? 0xa78bfa
              : 0x38bdf8;
      eventRing = this.add
        .circle(data.event.x, data.event.y, 50, evtColor, 0.1)
        .setStrokeStyle(2, evtColor, 0.65)
        .setDepth(2.8);

      const mainStillVisible = !whState || !whState.caches[0].opened;
      if (mainStillVisible) {
        eventSprite = this.add
          .image(data.event.x, data.event.y, `tex_evt_${data.event.type}`)
          .setDisplaySize(88, 88)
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
    }

    let buildingSprite: Phaser.GameObjects.Image | undefined;
    let buildingBadge: Phaser.GameObjects.Image | undefined;
    let buildingDoorGlow: Phaser.GameObjects.Arc | undefined;
    if (data.building) {
      const savedBldg = this.persistentBuildings.get(data.building.id) ?? data.building;
      this.persistentBuildings.set(savedBldg.id, savedBldg);
      buildingSprite = this.add
        .image(savedBldg.x, savedBldg.y, 'tex_building_closed')
        .setDisplaySize(184, 176)
        .setDepth(this.yDepth(savedBldg.y));
      buildingDoorGlow = this.add
        .circle(savedBldg.doorX, savedBldg.doorY + 12, 24, savedBldg.cleared ? 0x10b981 : 0x22d3ee, 0.26)
        .setStrokeStyle(2, savedBldg.cleared ? 0x34d399 : 0x22d3ee, 0.78)
        .setDepth(3);
      buildingBadge = this.add
        .image(
          savedBldg.x,
          savedBldg.y - 92,
          savedBldg.cleared ? 'tex_badge_building_cleared' : 'tex_badge_building'
        )
        .setDisplaySize(32, 32)
        .setDepth(18);
    }

    const vis: LoadedChunkVisuals = {
      data,
      groundTile,
      groundBlendTile,
      ambientGraphics,
      envOverlayGraphics,
      dirtPathSprites,
      forestDetailSprites,
      obstacleSprites,
      ruinVariant,
      ruinSprite,
      ruinLockSprite,
      ruinGlow,
      eventSprite,
      eventRing,
      warehouseCrateSprites,
      buildingSprite,
      buildingBadge,
      buildingDoorGlow,
    };
    this.loadedChunks.set(data.key, vis);
    this.renderChunkEnvironmentOverlay(vis, this.currentEnvironment, true);
  }

  private getActiveObstacles(): ObstacleRect[] {
    if (this.activeInterior) {
      return this.activeInterior.layout.walls;
    }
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

    // Rotate season / weather dynamically on each new wave without repeating consecutive states
    if (this.currentWaveIdx > 0) {
      const region = getRegionForStage(this.stageConfig.stageNumber);
      const nextEnv = selectNextWaveEnvironment(this.environmentHistory, region.preferredEnvironments);
      this.environmentHistory.push(nextEnv);
      this.applyWaveEnvironment(nextEnv, true);
    }

    const wave = this.stageConfig.waves[this.currentWaveIdx];
    this.bridge.onToast(
      `${wave.waveNumber}/${this.stageConfig.waves.length}`,
      'info',
      'info',
      `wave_${wave.waveNumber}`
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
    const region = getRegionForStage(this.stageConfig.stageNumber);
    const nextEnv = selectNextWaveEnvironment(this.environmentHistory, region.preferredEnvironments);
    this.environmentHistory.push(nextEnv);
    this.applyWaveEnvironment(nextEnv, false);

    const cfg = ENEMIES_CATALOG[this.stageConfig.bossId] ?? ENEMIES_CATALOG.boss_juggernaut;
    const angle = Math.random() * Math.PI * 2;
    const sx = this.playerSprite.x + Math.cos(angle) * 440;
    const sy = this.playerSprite.y + Math.sin(angle) * 440;
    this.spawnEnemy(cfg, sx, sy, true);
    this.shakeIntensity = Math.max(this.shakeIntensity, 9);
    audioSystem.playExplosion();
    this.bridge.onToast('', 'warning', 'boss', 'boss_deployed');
  }

  private spawnEnemy(cfg: EnemyConfig, x: number, y: number, isMissionEnemy: boolean, ambushEventId?: string) {
    const stageMult = 1 + (this.stageConfig.stageNumber - 1) * 0.22;
    const maxHealth = Math.round(cfg.health * stageMult);
    const shadow = this.add
      .image(x, y + 6, 'tex_contact_shadow')
      .setDisplaySize(cfg.radius * 2.1, cfg.radius * 2.1)
      .setDepth(9);

    const displayPx = cfg.isBoss ? Math.round(cfg.radius * 3.65) : Math.round(cfg.radius * 3.65);
    const sprite = this.add
      .sprite(x, y, `sheet_enemy_${cfg.id}`, 0)
      .setDisplaySize(displayPx, displayPx)
      .setDepth(this.yDepth(y));

    let roleRing: Phaser.GameObjects.Arc | undefined;
    if (cfg.isBoss || cfg.category === 'key_carrier' || cfg.category === 'elite') {
      const ringCol = cfg.isBoss ? 0xef4444 : cfg.category === 'key_carrier' ? 0xfacc15 : 0x38bdf8;
      roleRing = this.add
        .circle(x, y + 4, cfg.radius * 1.18, ringCol, 0.14)
        .setStrokeStyle(cfg.isBoss ? 2.6 : 2, ringCol, 0.72)
        .setDepth(8.8);
    }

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
      roleRing,
      hpBg,
      hpFill,
      health: maxHealth,
      maxHealth,
      isMissionEnemy,
      ambushEventId,
      attackCooldown: 0.4 + Math.random() * 0.5,
      specialCooldown: 3.5,
      prepareAnimTimer: 0,
      attackAnimTimer: 0,
      rangedAnimTimer: 0,
      hurtAnimTimer: 0,
      prevRotRad: 0,
      phase: 1,
      hitFlashTimer: 0,
      slowTimer: 0,
      alerted: isMissionEnemy || Boolean(cfg.isBoss) || Boolean(ambushEventId),
      steerSide: Math.random() < 0.5 ? 1 : -1,
      stuckTimer: 0,
      lastTrackX: x,
      lastTrackY: y,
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
    if (this.playerInteractTimer > 0) this.playerInteractTimer = Math.max(0, this.playerInteractTimer - dt);
    if (this.playerCollectLootTimer > 0) this.playerCollectLootTimer = Math.max(0, this.playerCollectLootTimer - dt);
    if (this.playerIdleVarTimer > 0) this.playerIdleVarTimer = Math.max(0, this.playerIdleVarTimer - dt);

    if (this.playerDead) {
      this.updatePlayerAnimation(false);
      return;
    }

    if (!this.activeInterior) {
      this.stageElapsedSec += dt;
      this.timeRemainingSec = Math.max(0, this.timeRemainingSec - dt);

      if (this.timeRemainingSec <= 0) {
        this.finishStage(false, 'timeout');
        return;
      }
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
    if (isMoving || this.playerShootAnimTimer > 0 || this.isReloading) {
      this.playerIdleTimeSec = 0;
      this.playerIdleVarTimer = 0;
    } else {
      this.playerIdleTimeSec += dt;
      if (this.playerIdleTimeSec >= 2.8) {
        this.playerIdleTimeSec = 0;
        this.playerIdleVarTimer = 1.25;
      }
    }

    if (this.autoInteractCooldown > 0) this.autoInteractCooldown = Math.max(0, this.autoInteractCooldown - dt);
    if (this.needKeyToastCooldown > 0) this.needKeyToastCooldown = Math.max(0, this.needKeyToastCooldown - dt);
    if (this.fullInvToastCooldown > 0) this.fullInvToastCooldown = Math.max(0, this.fullInvToastCooldown - dt);
    if (this.lockedRuinHintTimer > 0) {
      this.lockedRuinHintTimer = Math.max(0, this.lockedRuinHintTimer - dt);
      if (this.lockedRuinHintTimer === 0 && this.activeTutorialHint === 'locked_ruin') {
        this.completeTutorialStep('locked_ruin');
      }
    }

    if (this.activeTutorialHint === 'move') {
      const moved = Phaser.Math.Distance.Between(this.startOriginX, this.startOriginY, this.playerSprite.x, this.playerSprite.y);
      if (moved > 32) {
        this.completeTutorialStep('move');
      }
    }

    if (this.weatherTransition.active) {
      this.weatherTransition = stepWeatherTransition(this.weatherTransition, dt);
      const t = this.weatherTransition.easedProgress;
      this.weatherOverlayAccumMs += dtMs;
      const shouldRedrawOverlay = this.weatherOverlayAccumMs >= 70 || !this.weatherTransition.active;
      if (shouldRedrawOverlay) {
        this.weatherOverlayAccumMs = 0;
      }

      audioSystem.setEnvironmentTransition(
        this.weatherTransition.fromEnv,
        this.weatherTransition.toEnv,
        t,
        !this.activeInterior
      );

      for (const vis of this.loadedChunks.values()) {
        this.renderChunkEnvironmentOverlay(vis, this.weatherTransition.toEnv, shouldRedrawOverlay);
      }

      if (!this.weatherTransition.active) {
        this.currentEnvironment = this.weatherTransition.toEnv;
        audioSystem.setEnvironmentAudio(this.currentEnvironment, !this.activeInterior);
      }
    }

    if (this.activeInterior) {
      this.lockedEnemy = null;
      this.targetReticle.clear();
      this.aimLaser.clear();
      this.updatePlayerAnimation(isMoving);
      this.updateWorldInteractions(dt);
      this.updateCameraAndWeather(dt);
    } else {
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
    }

    this.hudAccumMs += dtMs;
    if (this.hudAccumMs >= 90) {
      this.hudAccumMs = 0;
      this.pushHudSnapshot();
    }
  }

  private updatePlayerMovement(dt: number, obstacles: ObstacleRect[]): boolean {
    if (this.buildingTransitioning) {
      this.playerSpeedRatio = 0;
      return false;
    }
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
    this.playerPrevAimAngle = this.playerAimAngle;
    if (mag > 0.01) {
      moving = true;
      const nx = mx / Math.max(1, mag);
      const ny = my / Math.max(1, mag);
      this.playerSpeedRatio = Math.min(1, mag);
      const step = this.stats.movementSpeed * this.playerSpeedRatio * dt;

      const nextPos = this.resolveObstacleSlide(this.playerSprite.x + nx * step, this.playerSprite.y + ny * step, 17, obstacles);
      this.playerSprite.setPosition(nextPos.x, nextPos.y);
      this.playerSprite.setDepth(this.yDepth(nextPos.y));
      this.playerShadow.setPosition(nextPos.x, nextPos.y + 6);

      if (!this.lockedEnemy) {
        const targetAng = Math.atan2(ny, nx);
        this.playerAimAngle = Phaser.Math.Angle.RotateTo(this.playerAimAngle, targetAng, dt * 16);
      }
    } else {
      this.playerSpeedRatio = 0;
      this.playerSprite.setDepth(this.yDepth(this.playerSprite.y));
      this.playerShadow.setPosition(this.playerSprite.x, this.playerSprite.y + 6);
    }

    this.playerTurnDelta = Phaser.Math.Angle.Wrap(this.playerAimAngle - this.playerPrevAimAngle);

    if (this.hurtFlashTimer > 0) {
      this.hurtFlashTimer -= dt;
      if (this.hurtFlashTimer <= 0) {
        this.playerSprite.clearTint();
      }
    }

    this.reloadBg.setPosition(this.playerSprite.x, this.playerSprite.y + 36);
    this.reloadFill.setPosition(this.playerSprite.x, this.playerSprite.y + 36);
    return moving;
  }

  private evaluateInitialTutorialHint() {
    const save = this.bridge.getSaveData();
    const st = this.stageConfig.stageNumber;
    if (!hasCompletedTutorial(save, 'move') && isTutorialEligibleForStage('move', st)) {
      this.showTutorialHint('move');
    } else if (!hasCompletedTutorial(save, 'shoot') && isTutorialEligibleForStage('shoot', st)) {
      this.showTutorialHint('shoot');
    } else if (!hasCompletedTutorial(save, 'ability') && st >= 2 && isTutorialEligibleForStage('ability', st)) {
      const anyUnlocked = Object.values(save.abilities).some((a) => a.unlocked);
      if (anyUnlocked) this.showTutorialHint('ability');
    }
  }

  private showTutorialHint(stepId: TutorialStepId) {
    const save = this.bridge.getSaveData();
    if (hasCompletedTutorial(save, stepId) || !isTutorialEligibleForStage(stepId, this.stageConfig.stageNumber)) return;
    if (this.activeTutorialHint === stepId) return;
    this.activeTutorialHint = stepId;
    this.bridge.onTutorialHint?.(stepId);
  }

  private completeTutorialStep(stepId: TutorialStepId) {
    const save = this.bridge.getSaveData();
    if (!hasCompletedTutorial(save, stepId)) {
      this.bridge.onCompleteTutorial?.(stepId);
    }
    if (this.activeTutorialHint === stepId) {
      this.activeTutorialHint = null;
      if (stepId === 'move' && isTutorialEligibleForStage('shoot', this.stageConfig.stageNumber)) {
        this.activeTutorialHint = 'shoot';
        this.bridge.onTutorialHint?.('shoot');
      } else {
        this.bridge.onTutorialHint?.(null);
      }
    }
  }

  private updatePlayerAnimation(isMoving: boolean) {
    // Strict 90° Top-Down rotation facing East (+X) smoothly 360°
    this.playerSprite.setFlipX(false);
    this.playerSprite.setRotation(this.playerAimAngle);

    // Recoil kickback applied strictly to visuals (sprite origin & held weapon), keeping collision/aim locked
    const kickRatio = Math.min(1, this.recoilKick / 16);
    this.playerSprite.setOrigin(0.5 + kickRatio * 0.11, 0.5);

    if (this.playerWeaponSprite) {
      if (this.playerDead) {
        this.playerWeaponSprite.setVisible(false);
        this.reloadMagSprite?.setVisible(false);
      } else {
        const save = this.bridge.getSaveData();
        const wKey = `tex_held_weapon_${save.equippedWeaponId}`;
        if (this.textures.exists(wKey) && this.playerWeaponSprite.texture.key !== wKey) {
          this.playerWeaponSprite.setTexture(wKey);
        }

        const [wSx, wSy] = this.getHeldWeaponScale(save.equippedWeaponId);
        const perpX = Math.cos(this.playerAimAngle + Math.PI * 0.5) * 4;
        const perpY = Math.sin(this.playerAimAngle + Math.PI * 0.5) * 4;

        if (this.isReloading && !this.activeInterior) {
          // Real reload animation synchronized strictly to reloadElapsed / reloadTime (0..1)
          const ratio = Math.min(1, this.reloadElapsed / Math.max(0.15, this.stats.reloadTime));
          const reloadArc = Math.sin(ratio * Math.PI);
          const forwardReach = 12 - reloadArc * 4;
          this.playerWeaponSprite.setVisible(true);
          this.playerWeaponSprite.setPosition(
            this.playerSprite.x + Math.cos(this.playerAimAngle) * forwardReach + perpX,
            this.playerSprite.y + Math.sin(this.playerAimAngle) * forwardReach + perpY
          );
          this.playerWeaponSprite.setRotation(this.playerAimAngle - reloadArc * 0.54);
          this.playerWeaponSprite.setScale(wSx * (1 - reloadArc * 0.08), wSy);
          this.playerWeaponSprite.setAlpha(0.78 + 0.22 * Math.cos(ratio * Math.PI * 2));
          this.playerWeaponSprite.setDepth(this.playerSprite.depth + 0.05);

          if (this.reloadMagSprite) {
            const perpAngle = this.playerAimAngle + Math.PI * 0.5;
            const slideDist = ratio < 0.5 ? (ratio / 0.5) * 14 : ((1 - ratio) / 0.5) * 14;
            this.reloadMagSprite
              .setVisible(true)
              .setPosition(
                this.playerWeaponSprite.x + Math.cos(perpAngle) * (4 + slideDist),
                this.playerWeaponSprite.y + Math.sin(perpAngle) * (4 + slideDist)
              )
              .setRotation(this.playerAimAngle)
              .setAlpha(ratio < 0.48 ? 1 - ratio * 0.5 : 0.7 + ratio * 0.3);
          }
        } else {
          this.reloadMagSprite?.setVisible(false);
          const forwardReach = Math.max(4, 12 - this.recoilKick * 0.85);
          this.playerWeaponSprite.setVisible(!this.activeInterior);
          this.playerWeaponSprite.setPosition(
            this.playerSprite.x + Math.cos(this.playerAimAngle) * forwardReach + perpX,
            this.playerSprite.y + Math.sin(this.playerAimAngle) * forwardReach + perpY
          );
          this.playerWeaponSprite.setRotation(this.playerAimAngle - kickRatio * 0.14);
          this.playerWeaponSprite.setDepth(this.playerSprite.depth + 0.05);
          this.playerWeaponSprite.setScale(wSx * (1 - kickRatio * 0.14), wSy * (1 + kickRatio * 0.08));
          this.playerWeaponSprite.setAlpha(1);
        }
      }
    }

    const state = resolvePlayerAnimState({
      dead: this.playerDead,
      hurtTimer: this.hurtFlashTimer,
      collectLootTimer: this.playerCollectLootTimer,
      interactTimer: this.playerInteractTimer,
      isReloading: this.isReloading,
      continuousFire: this.playerContinuousFireSec >= 0.25,
      shootAnimTimer: this.playerShootAnimTimer,
      hasAimTarget: Boolean(this.lockedEnemy),
      isMoving,
      speedRatio: this.playerSpeedRatio,
      turnDeltaRad: this.playerTurnDelta,
      idleVarActive: this.playerIdleVarTimer > 0,
    });

    const sheetKey = this.playerSprite.texture.key;
    const perSheetAnim = `${sheetKey}_${state}`;
    const animKey = this.anims.exists(perSheetAnim) ? perSheetAnim : `alien_${state}`;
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
    const envProfile = this.getEffectiveEnvProfile();
    const maxRange = this.stats.effectiveRange * envProfile.playerSightScale;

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
    if (this.recoilKick > 0) {
      const recoveryRate = Math.max(46, this.stats.fireRate * 28);
      this.recoilKick = Math.max(0, this.recoilKick - dt * recoveryRate);
    }

    if (this.isReloading) {
      this.reloadElapsed += dt;
      const ratio = Math.min(1, this.reloadElapsed / Math.max(0.15, this.stats.reloadTime));
      this.reloadBg.setVisible(true);
      this.reloadFill.setVisible(true);
      this.reloadFill.width = Math.max(2, 40 * ratio);
      if (this.reloadElapsed >= this.stats.reloadTime) {
        this.isReloading = false;
        this.ammo = this.stats.magazineCapacity;
        this.reloadBg.setVisible(false);
        this.reloadFill.setVisible(false);
        audioSystem.playReload('finish');
        this.completeTutorialStep('reload');
      }
      return;
    }

    const fireHeld = this.mouseFireHeld || this.touchFireHeld;
    if (fireHeld) {
      this.playerContinuousFireSec += dt;
    } else {
      this.playerContinuousFireSec = 0;
    }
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

    const recoilImpulse =
      wep.category === 'Sniper Rifle'
        ? 14.5
        : wep.category === 'Shotgun'
          ? 13.5
          : wep.category === 'Assault Rifle'
            ? 8.0
            : wep.category === 'Pistol'
              ? 7.2
              : wep.category === 'Light Machine Gun'
                ? 6.6
                : 5.5;
    this.recoilKick = Math.min(16, recoilImpulse);

    const perpX = Math.cos(angle + Math.PI * 0.5) * 4;
    const perpY = Math.sin(angle + Math.PI * 0.5) * 4;
    const barrelReach = Math.min(44, Math.max(24, wep.barrelLength * 0.65 + 14));
    const muzzleX = this.playerSprite.x + Math.cos(angle) * (barrelReach - this.recoilKick * 0.35) + perpX;
    const muzzleY = this.playerSprite.y + Math.sin(angle) * (barrelReach - this.recoilKick * 0.35) + perpY;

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
    this.completeTutorialStep('shoot');

    if (this.ammo <= 0) {
      this.startReload();
    }
  }

  private startReload() {
    if (this.isReloading) return;
    this.isReloading = true;
    this.reloadElapsed = 0;
    audioSystem.playReload('start');
    this.showTutorialHint('reload');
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
        audioSystem.playImpact(true);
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
    e.alerted = true;
    e.hitFlashTimer = 0.08;
    e.hurtAnimTimer = 0.16;
    e.sprite.setTint(0xfef08a);
    if (slowsTarget && Math.random() < 0.2) e.slowTimer = 1.6;

    this.sessionDamageDealt += finalDmg;
    audioSystem.playHit(isCrit);
    this.spawnImpactSpark(e.sprite.x, e.sprite.y, isCrit ? 0x22d3ee : 0xa3e635, isCrit ? 8 : 5);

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
    const rot = e.sprite.rotation;
    const dSize = e.cfg.isBoss ? Math.round(e.cfg.radius * 3.15) : Math.round(e.cfg.radius * 3.1);
    this.spawnExplosionVfx(ex, ey, e.cfg.isBoss ? 1.5 : 0.72, e.cfg.accentHex);

    // Play non-blocking enemy death animation sprite fading cleanly on floor
    if (this.anims.exists(`enemy_death_${e.cfg.id}`)) {
      const corpse = this.add
        .sprite(ex, ey, `sheet_enemy_${e.cfg.id}`, 21)
        .setDisplaySize(dSize, dSize)
        .setRotation(rot)
        .setDepth(4);
      corpse.play(`enemy_death_${e.cfg.id}`);
      this.tweens.add({
        targets: corpse,
        alpha: 0,
        duration: 520,
        delay: 140,
        onComplete: () => corpse.destroy(),
      });
    }

    e.sprite.destroy();
    e.shadow.destroy();
    e.roleRing?.destroy();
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

    let droppedKey: KeyType | undefined;
    if (e.cfg.keyDropChance > 0) {
      const pityTriggered = save.keyPityCounter >= 4;
      if (pityTriggered || Math.random() < e.cfg.keyDropChance) {
        const keyTypes: KeyType[] = ['shelter', 'weapon_storage', 'vault', 'classified'];
        const idx = e.cfg.isBoss
          ? Math.min(3, Math.floor(this.stageConfig.stageNumber / 2))
          : Math.floor(Math.random() * Math.min(4, 1 + Math.ceil(this.stageConfig.stageNumber / 2)));
        droppedKey = keyTypes[idx];
        this.bridge.onToast('+1', 'loot', 'lock', `key_${droppedKey}`);
        audioSystem.playLootChime();
      }
    }

    let droppedItem: EquipmentItem | undefined;
    if (e.cfg.isBoss || (e.cfg.category === 'elite' && Math.random() < 0.35)) {
      if (hasInventoryCapacity(save)) {
        const rarities: Rarity[] = e.cfg.isBoss ? ['Rare', 'Epic', 'Legendary'] : ['Uncommon', 'Rare', 'Epic'];
        const rarity = rarities[Math.floor(Math.random() * rarities.length)];
        const pool = ['assault_helmet', 'assault_vest', 'recon_gloves', 'recon_boots', 'heavy_vest', 'heavy_pants', 'std_gloves'];
        droppedItem = instantiateEquipment(pool[Math.floor(Math.random() * pool.length)], rarity, Math.max(1, this.stageConfig.stageNumber));
        this.sessionLoot.push(droppedItem);
        this.bridge.onToast('', 'loot', 'loot', `loot_${droppedItem.templateId}`);
      } else {
        this.notifyInventoryFull();
      }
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

  private notifyInventoryFull() {
    if (this.fullInvToastCooldown > 0) return;
    this.fullInvToastCooldown = 4.0;
    this.bridge.onToast('60/60', 'warning', 'inventory', 'inv_full');
  }

  private damagePlayer(rawDamage: number) {
    if (this.stageEnded || this.playerDead) return;
    const dmg = Math.max(1, Math.round(rawDamage * (1 - this.stats.damageReduction)));
    this.playerHealth -= dmg;
    this.sessionDamageReceived += dmg;
    this.hurtFlashTimer = 0.16;
    this.playerSprite.setTint(0xef4444);
    this.shakeIntensity = Math.max(this.shakeIntensity, 4.5);

    if (this.playerHealth <= 0) {
      this.playerHealth = 0;
      this.playerDead = true;
      this.mouseFireHeld = false;
      this.touchFireHeld = false;
      if (this.anims.exists('alien_death')) {
        this.playerSprite.play('alien_death', true);
      }
      this.time.delayedCall(620, () => {
        this.finishStage(false, 'killed');
      });
    }
  }

  private updateEnemies(dt: number, obstacles: ObstacleRect[]) {
    const envProfile = this.getEffectiveEnvProfile();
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
      if (e.prepareAnimTimer > 0) e.prepareAnimTimer = Math.max(0, e.prepareAnimTimer - dt);
      if (e.attackAnimTimer > 0) e.attackAnimTimer = Math.max(0, e.attackAnimTimer - dt);
      if (e.rangedAnimTimer > 0) e.rangedAnimTimer = Math.max(0, e.rangedAnimTimer - dt);
      if (e.hurtAnimTimer > 0) e.hurtAnimTimer = Math.max(0, e.hurtAnimTimer - dt);

      const dist = Phaser.Math.Distance.Between(e.sprite.x, e.sprite.y, this.playerSprite.x, this.playerSprite.y);
      const angleToPlayer = Phaser.Math.Angle.Between(e.sprite.x, e.sprite.y, this.playerSprite.x, this.playerSprite.y);
      const effectiveDetectRange = e.cfg.detectionRange * envProfile.enemyDetectionScale;
      const effectiveAttackRange =
        e.cfg.attackRange <= 75
          ? e.cfg.attackRange
          : Math.min(e.cfg.attackRange, Math.max(170, 440 * envProfile.enemyDetectionScale));

      const canSensePlayer = shouldEnemyPursuePlayer({
        isMissionEnemy: e.isMissionEnemy,
        isBoss: Boolean(e.cfg.isBoss),
        hasAmbushEvent: Boolean(e.ambushEventId),
        alreadyAlerted: e.alerted,
        distanceToPlayer: dist,
        effectiveDetectRange,
      });
      if (canSensePlayer) {
        e.alerted = true;
      }

      // Strict 90° top-down facing: rotate cleanly toward player 360° (no 2.5D flipX)
      e.prevRotRad = e.sprite.rotation;
      e.sprite.setFlipX(false);
      const desiredFacing = canSensePlayer ? angleToPlayer : e.sprite.rotation + Math.sin(this.stageElapsedSec * 1.2 + e.uid) * 0.45;
      e.sprite.setRotation(Phaser.Math.Angle.RotateTo(e.sprite.rotation, desiredFacing, dt * 8.5));
      const enemyTurnDelta = Phaser.Math.Angle.Wrap(e.sprite.rotation - e.prevRotRad);

      if (e.cfg.isBoss) {
        if (e.health < e.maxHealth * 0.5 && e.phase === 1) {
          e.phase = 2;
          this.bridge.onToast('2', 'warning', 'boss', 'boss_phase2');
          this.shakeIntensity = Math.max(this.shakeIntensity, 7);
        }
        if (e.specialCooldown <= 0) {
          this.executeBossSpecial(e);
          e.specialCooldown = e.phase === 2 ? 3.2 : 4.6;
        }
      } else if (e.cfg.id === 'grenadier' && canSensePlayer && dist < effectiveAttackRange && e.specialCooldown <= 0) {
        this.spawnTelegraph(this.playerSprite.x, this.playerSprite.y, 64, 1.05, e.cfg.damage);
        e.rangedAnimTimer = 0.28;
        e.specialCooldown = 3.4;
      }

      const stopDist = effectiveAttackRange > 80 ? effectiveAttackRange * 0.72 : e.cfg.radius + 16;
      let isMoving = false;
      if (dist > stopDist) {
        isMoving = true;
        const pursuitMult = canSensePlayer ? computePursuitSpeedMultiplier(dist, Boolean(e.cfg.isBoss)) : 0.52;
        const moveSpd = e.cfg.speed * pursuitMult * (e.slowTimer > 0 ? 0.55 : 1.0);
        const steerAngle = computeObstacleAvoidanceAngle(
          e.sprite.x,
          e.sprite.y,
          desiredFacing,
          e.cfg.radius,
          obstacles,
          e.steerSide
        );
        const nx = e.sprite.x + Math.cos(steerAngle) * moveSpd * dt;
        const ny = e.sprite.y + Math.sin(steerAngle) * moveSpd * dt;
        const resolved = this.resolveObstacleSlide(nx, ny, e.cfg.radius, obstacles);
        const actualMove = Math.hypot(resolved.x - e.sprite.x, resolved.y - e.sprite.y);

        if (actualMove < moveSpd * dt * 0.22) {
          e.stuckTimer += dt;
          if (e.stuckTimer > 0.45) {
            e.steerSide = e.steerSide === 1 ? -1 : 1;
            if (!e.cfg.isBoss && dist > 1050 && e.stuckTimer > 1.2) {
              const reloc = findRelocationNearPlayer(
                this.playerSprite.x,
                this.playerSprite.y,
                angleToPlayer + Math.PI,
                e.cfg.radius,
                obstacles,
                680
              );
              e.sprite.setPosition(reloc.x, reloc.y);
              e.stuckTimer = 0;
            } else if (e.stuckTimer > 0.9) {
              e.stuckTimer = 0;
            }
          }
        } else {
          e.stuckTimer = Math.max(0, e.stuckTimer - dt * 2);
          e.sprite.setPosition(resolved.x, resolved.y);
        }

        // Keep off-map stranded regular enemies closing smoothly into active tactical arena
        if (!e.cfg.isBoss && e.isMissionEnemy && dist > 1750) {
          const reloc = findRelocationNearPlayer(
            this.playerSprite.x,
            this.playerSprite.y,
            angleToPlayer + Math.PI,
            e.cfg.radius,
            obstacles,
            680
          );
          e.sprite.setPosition(reloc.x, reloc.y);
          e.stuckTimer = 0;
        }
        e.lastTrackX = e.sprite.x;
        e.lastTrackY = e.sprite.y;
      } else {
        e.stuckTimer = 0;
      }
      e.sprite.setDepth(this.yDepth(e.sprite.y));
      e.shadow.setPosition(e.sprite.x, e.sprite.y + 6);
      e.roleRing?.setPosition(e.sprite.x, e.sprite.y + 4);

      if (dist <= effectiveAttackRange + 32 && e.attackCooldown > 0 && e.attackCooldown < 0.22 && e.prepareAnimTimer <= 0) {
        e.prepareAnimTimer = 0.2;
      }

      if (canSensePlayer && dist <= effectiveAttackRange + 8 && e.attackCooldown <= 0) {
        if (effectiveAttackRange <= 75) {
          this.damagePlayer(e.cfg.damage);
          e.attackCooldown = 1 / e.cfg.attackRate;
          e.attackAnimTimer = 0.28;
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
          e.rangedAnimTimer = 0.26;
        }
      }

      const targetState = resolveEnemyAnimState({
        alive: e.alive,
        hurtTimer: e.hurtAnimTimer,
        rangedAnimTimer: e.rangedAnimTimer,
        attackAnimTimer: e.attackAnimTimer,
        prepareAnimTimer: e.prepareAnimTimer,
        turnDeltaRad: enemyTurnDelta,
        isMoving,
        isRunning: e.cfg.speed >= 120 || dist > 780 || (e.slowTimer <= 0 && e.phase === 2),
      });
      const targetAnim = `enemy_${targetState}_${e.cfg.id}`;
      if (this.anims.exists(targetAnim) && e.sprite.anims.currentAnim?.key !== targetAnim) {
        e.sprite.play(targetAnim, true);
      }

      const barW = e.cfg.isBoss ? 68 : 34;
      e.hpBg.setPosition(e.sprite.x, e.sprite.y - e.cfg.radius - 14);
      e.hpFill.setPosition(e.sprite.x, e.sprite.y - e.cfg.radius - 14);
      e.hpFill.width = Math.max(1, (barW - 2) * Math.max(0, e.health / e.maxHealth));
    }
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

    this.completeTutorialStep('ability');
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
      this.bridge.onToast(`+${heal}`, 'loot', 'loot', 'ab_medkit');
    } else if (id === 'drone') {
      this.droneTimer = 11 + lvl * 2;
      audioSystem.playUiClick(780);
      this.bridge.onToast('', 'info', 'info', 'ab_drone');
    } else if (id === 'airstrike') {
      const cx = this.lockedEnemy ? this.lockedEnemy.sprite.x : this.playerSprite.x + Math.cos(this.playerAimAngle) * 200;
      const cy = this.lockedEnemy ? this.lockedEnemy.sprite.y : this.playerSprite.y + Math.sin(this.playerAimAngle) * 200;
      this.bridge.onToast('', 'warning', 'warning', 'ab_airstrike');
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
      this.bridge.onToast('', 'info', 'info', 'ab_adrenaline');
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
    | { type: 'interior_exit' }
    | { type: 'interior_node'; node: InteriorLootNode }
    | { type: 'building_door'; building: BuildingData }
    | { type: 'ruin'; ruin: RuinData }
    | { type: 'event'; event: WorldEventData; cacheIndex?: number }
    | null {
    if (this.activeInterior) {
      for (const node of this.activeInterior.layout.lootNodes) {
        if (node.collected) continue;
        const d = Phaser.Math.Distance.Between(this.playerSprite.x, this.playerSprite.y, node.x, node.y);
        if (d < 78) return { type: 'interior_node', node };
      }
      const dExit = Phaser.Math.Distance.Between(
        this.playerSprite.x,
        this.playerSprite.y,
        this.activeInterior.layout.exitPadX,
        this.activeInterior.layout.exitPadY
      );
      if (dExit < 78) return { type: 'interior_exit' };
      return null;
    }

    for (const chunk of this.loadedChunks.values()) {
      if (chunk.data.building) {
        const b = this.persistentBuildings.get(chunk.data.building.id) ?? chunk.data.building;
        const dDoor = Phaser.Math.Distance.Between(this.playerSprite.x, this.playerSprite.y, b.doorX, b.doorY + 14);
        if (dDoor < 82) return { type: 'building_door', building: b };
      }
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
    const state = createActiveEventState(ev);
    this.activeWorldEvent = state;

    if (ev.type === 'supply_drop') {
      audioSystem.playUiClick(740);
      this.bridge.onToast('', 'info', 'info', `evt_start_${ev.id}`);
    } else if (ev.type === 'ambush') {
      const ids = getAmbushSpawnIds(this.stageConfig.stageNumber);
      state.ambushSpawnedCount = ids.length;
      this.spawnEventEnemyIds(ids, ev.x, ev.y, 175, 255, ev.id);
      audioSystem.playExplosion();
      this.shakeIntensity = Math.max(this.shakeIntensity, 5.5);
      this.bridge.onToast('', 'warning', 'warning', `evt_start_${ev.id}`);
    } else if (ev.type === 'survivor_rescue') {
      audioSystem.playUiClick(820);
      this.bridge.onToast(`${Math.round(RESCUE_HOLD_DURATION_SEC)}s`, 'warning', 'warning', `evt_start_${ev.id}`);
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
        vis.eventRing?.destroy();
        vis.eventRing = undefined;
        vis.warehouseCrateSprites?.forEach((c) => c.destroy());
        vis.warehouseCrateSprites = undefined;
      }
    }

    const save = this.bridge.getSaveData();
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
      this.reloadElapsed = 0;
      this.ammo = this.stats.magazineCapacity;
      this.reloadBg.setVisible(false);
      this.reloadFill.setVisible(false);
    }

    let awardedItem = reward.guaranteedItem;
    if (awardedItem) {
      if (hasInventoryCapacity(save)) {
        this.sessionLoot.push(awardedItem);
      } else {
        awardedItem = undefined;
        this.notifyInventoryFull();
      }
    }

    let droppedKey: KeyType | undefined;
    if (reward.keyDropChance > 0 && Math.random() < reward.keyDropChance) {
      const keys: KeyType[] = ['shelter', 'weapon_storage', 'vault', 'classified'];
      droppedKey = keys[Math.min(3, Math.floor(Math.random() * (1 + Math.ceil(this.stageConfig.stageNumber / 2))))];
      this.bridge.onToast('+1', 'loot', 'lock', `evt_key_${droppedKey}`);
    }

    this.spawnImpactSpark(ev.x, ev.y, 0x38bdf8, 16);
    audioSystem.playLootChime();

    this.bridge.onCollectLoot({
      coins: reward.coins,
      gems: reward.gems || undefined,
      score: reward.score,
      materials: reward.materials || undefined,
      key: droppedKey,
      item: awardedItem,
      eventCompletedId: ev.id,
    });

    this.bridge.onToast(`+${reward.coins}`, 'loot', 'loot', `evt_done_${ev.id}`);
  }

  private updateWorldInteractions(dt: number) {
    const save = this.bridge.getSaveData();

    if (!this.activeInterior) {
      for (const chunk of this.loadedChunks.values()) {
        if (chunk.data.ruin) {
          const r = this.persistentRuins.get(chunk.data.ruin.id) ?? chunk.data.ruin;
          if (!r.discovered) {
            const d = Phaser.Math.Distance.Between(this.playerSprite.x, this.playerSprite.y, r.x, r.y);
            if (d < this.stats.detectionRange * 0.72) {
              r.discovered = true;
              this.persistentRuins.set(r.id, r);
              chunk.ruinGlow?.setStrokeStyle(2.5, r.opened ? 0x34d399 : 0xfbbf24, 0.8);
              this.bridge.onCollectLoot({ ruinDiscoveredId: r.id });
              this.bridge.onToast('', 'info', 'info', `disc_${r.id}`);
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
    }

    // Automatic mobile-friendly interactions on walk-in proximity
    if (!this.buildingTransitioning && this.autoInteractCooldown <= 0) {
      const nearby = this.getNearbyInteractable();
      if (nearby) {
        this.tryInteractNearby(true);
      }
    }

    if (this.activeInterior) return;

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

      this.eventZoneGraphics.lineStyle(4, 0xfbbf24, 0.95);
      this.eventZoneGraphics.beginPath();
      this.eventZoneGraphics.arc(ev.x, ev.y, 44, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * pct, false);
      this.eventZoneGraphics.strokePath();

      if (prevInZone && !step.inZone) {
        this.bridge.onToast('', 'warning', 'warning', `evt_hold_${ev.id}`);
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

  private beginEnterBuildingSequence(b: BuildingData) {
    if (this.buildingTransitioning || this.activeInterior) return;
    this.buildingTransitioning = true;
    this.playerInteractTimer = 0.36;
    audioSystem.playDoorSlide();
    this.completeTutorialStep('auto_door');

    const vis = this.loadedChunks.get(b.chunkKey);
    const halfKey = getSeasonalBuildingKey('half', this.currentEnvironment);
    vis?.buildingSprite?.setTexture(this.textures.exists(halfKey) ? halfKey : 'tex_building_half');
    this.spawnImpactSpark(b.doorX, b.doorY, 0x22d3ee, 10);

    this.time.delayedCall(120, () => {
      const openKey = getSeasonalBuildingKey('open', this.currentEnvironment);
      vis?.buildingSprite?.setTexture(this.textures.exists(openKey) ? openKey : 'tex_building_open');
    });

    this.time.delayedCall(260, () => {
      if (this.stageEnded || !this.sys?.isActive()) return;
      this.enterBuildingInterior(b);
      this.buildingTransitioning = false;
    });
  }

  private enterBuildingInterior(b: BuildingData) {
    const save = this.bridge.getSaveData();
    const lootedSet = new Set(save.lootedBuildingContainers ?? []);
    const layout = createBuildingInteriorLayout(b, lootedSet, this.stageConfig.stageNumber);

    const visualObjects: Phaser.GameObjects.GameObject[] = [];
    const nodeSprites = new Map<string, Phaser.GameObjects.Image>();
    const nodeRings = new Map<string, Phaser.GameObjects.Arc>();

    // Dark void chamber backdrop around interior floor
    const backdrop = this.add
      .rectangle(layout.floorX, layout.floorY, layout.floorW + 1200, layout.floorH + 900, 0x050914, 1)
      .setDepth(0);
    visualObjects.push(backdrop);

    // Interior metallic deck tiled seamlessly
    const floorTile = this.add
      .tileSprite(layout.floorX, layout.floorY, layout.floorW, layout.floorH, 'tex_interior_floor')
      .setDepth(1);
    visualObjects.push(floorTile);

    // Subtle interior cyan perimeter lighting frame
    const glowFrame = this.add
      .rectangle(layout.floorX, layout.floorY, layout.floorW - 6, layout.floorH - 6)
      .setStrokeStyle(3, 0x22d3ee, 0.35)
      .setDepth(2);
    visualObjects.push(glowFrame);

    // Perimeter metallic bulkhead walls (N, S, E, W)
    const wallCountX = 5;
    for (let i = 0; i < wallCountX; i++) {
      const wx = layout.floorX - layout.floorW * 0.5 + 58 + i * 115;
      const wTop = this.add.image(wx, layout.floorY - layout.floorH * 0.5 - 12, 'tex_interior_wall').setDisplaySize(120, 44).setDepth(12);
      const wBot = this.add.image(wx, layout.floorY + layout.floorH * 0.5 + 12, 'tex_interior_wall').setDisplaySize(120, 44).setDepth(12);
      visualObjects.push(wTop, wBot);
    }
    const wallCountY = 4;
    for (let i = 0; i < wallCountY; i++) {
      const wy = layout.floorY - layout.floorH * 0.5 + 56 + i * 112;
      const wLeft = this.add.image(layout.floorX - layout.floorW * 0.5 - 12, wy, 'tex_interior_wall').setRotation(Math.PI / 2).setDisplaySize(116, 44).setDepth(12);
      const wRight = this.add.image(layout.floorX + layout.floorW * 0.5 + 12, wy, 'tex_interior_wall').setRotation(Math.PI / 2).setDisplaySize(116, 44).setDepth(12);
      visualObjects.push(wLeft, wRight);
    }

    // Decorative background consoles & cryo pods
    for (const d of layout.decor) {
      const key = d.kind === 'console' ? 'tex_interior_console' : 'tex_interior_cryopod';
      const dsp = this.add.image(d.x, d.y, key).setDisplaySize(d.w + 18, d.h + 18).setDepth(this.yDepth(d.y));
      visualObjects.push(dsp);
    }

    // South Exit Airlock Pad with pure icon badge
    const exitPad = this.add.image(layout.exitPadX, layout.exitPadY, 'tex_interior_exit_pad').setDisplaySize(104, 64).setDepth(3);
    const exitBadge = this.add
      .image(layout.exitPadX, layout.exitPadY - 38, 'tex_badge_exit')
      .setDisplaySize(32, 32)
      .setDepth(18);
    visualObjects.push(exitPad, exitBadge);

    // Interactive Loot Nodes (Chests, Holo Consoles, Cryo Caches)
    for (const node of layout.lootNodes) {
      const texKey =
        node.kind === 'chest'
          ? node.collected
            ? 'tex_interior_chest_opened'
            : 'tex_interior_chest'
          : node.kind === 'console'
            ? 'tex_interior_console'
            : 'tex_interior_cryopod';

      const ring = this.add
        .circle(node.x, node.y, 40, node.collected ? 0x334155 : 0xfbbf24, node.collected ? 0.08 : 0.16)
        .setStrokeStyle(2, node.collected ? 0x475569 : 0x22d3ee, node.collected ? 0.3 : 0.85)
        .setDepth(3);
      const sp = this.add.image(node.x, node.y, texKey).setDisplaySize(68, 68).setDepth(this.yDepth(node.y));
      if (node.collected) {
        sp.setAlpha(0.55);
      }
      visualObjects.push(ring, sp);
      nodeSprites.set(node.id, sp);
      nodeRings.set(node.id, ring);
    }

    this.activeInterior = {
      layout,
      exteriorReturnX: b.doorX,
      exteriorReturnY: b.doorY + 34,
      visualObjects,
      nodeSprites,
      nodeRings,
      exitBadge,
    };

    // Hide bullets & pause exterior clutter visually inside room
    this.playerSprite.setPosition(layout.spawnX, layout.spawnY);
    this.playerShadow.setPosition(layout.spawnX, layout.spawnY + 6);
    this.playerAimAngle = -Math.PI / 2;
    this.playerSprite.setRotation(this.playerAimAngle);
    this.cameras.main.centerOn(layout.spawnX, layout.spawnY);
    this.cameras.main.flash(180, 12, 32, 48, false);

    audioSystem.setEnvironmentAudio(this.currentEnvironment, false);
    this.bridge.onToast('', 'info', 'info', `enter_${b.id}`);
    this.pushHudSnapshot();
  }

  private exitBuildingInterior() {
    if (!this.activeInterior || this.buildingTransitioning) return;
    this.buildingTransitioning = true;
    const retX = this.activeInterior.exteriorReturnX;
    const retY = this.activeInterior.exteriorReturnY;
    const b = this.activeInterior.layout.building;
    const vis = this.loadedChunks.get(b.chunkKey);

    audioSystem.playDoorSlide();
    this.autoInteractCooldown = 0.75;
    this.playerInteractTimer = 0.25;
    this.destroyActiveInterior();

    this.playerSprite.setPosition(retX, retY);
    this.playerShadow.setPosition(retX, retY + 6);
    this.playerAimAngle = Math.PI / 2;
    this.playerSprite.setRotation(this.playerAimAngle);
    this.cameras.main.centerOn(retX, retY);
    this.cameras.main.flash(160, 8, 16, 28, false);
    audioSystem.setEnvironmentAudio(this.currentEnvironment, true);

    // Close exterior door cleanly behind player
    this.time.delayedCall(220, () => {
      const closedKey = getSeasonalBuildingKey('closed', this.currentEnvironment);
      vis?.buildingSprite?.setTexture(this.textures.exists(closedKey) ? closedKey : 'tex_building_closed');
      this.buildingTransitioning = false;
    });
    this.pushHudSnapshot();
  }

  private tryInteractNearby(fromAuto = false) {
    if (this.buildingTransitioning) return;
    const target = this.getNearbyInteractable();
    if (!target) return;
    const save = this.bridge.getSaveData();

    if (target.type === 'building_door') {
      this.autoInteractCooldown = 0.7;
      this.beginEnterBuildingSequence(target.building);
      return;
    }

    if (target.type === 'interior_exit') {
      this.autoInteractCooldown = 0.7;
      this.exitBuildingInterior();
      return;
    }

    if (target.type === 'interior_node' && this.activeInterior) {
      const node = target.node;
      if (node.collected) return;
      if (save.lootedBuildingContainers?.includes(node.id)) {
        node.collected = true;
        return;
      }

      this.autoInteractCooldown = 0.26;
      node.collected = true;
      this.playerCollectLootTimer = 0.44;
      this.completeTutorialStep('auto_loot');
      this.spawnImpactSpark(node.x, node.y, 0x22d3ee, 14);
      audioSystem.playLootChime();

      const sp = this.activeInterior.nodeSprites.get(node.id);
      if (sp) {
        if (node.kind === 'chest') sp.setTexture('tex_interior_chest_opened');
        sp.setAlpha(0.55);
      }
      const ring = this.activeInterior.nodeRings.get(node.id);
      if (ring) {
        ring.setFillStyle(0x334155, 0.08);
        ring.setStrokeStyle(2, 0x475569, 0.3);
      }

      const b = this.activeInterior.layout.building;
      const allCleared = this.activeInterior.layout.lootNodes.every((n) => n.collected);
      if (allCleared) {
        b.cleared = true;
        this.persistentBuildings.set(b.id, b);
        const vis = this.loadedChunks.get(b.chunkKey);
        vis?.buildingBadge?.setTexture('tex_badge_building_cleared');
        vis?.buildingDoorGlow?.setFillStyle(0x10b981, 0.24).setStrokeStyle(2, 0x34d399, 0.72);
      }

      this.sessionCoins += node.rewardCoins;
      this.sessionGems += node.rewardGems;
      this.sessionMaterials += node.rewardMaterials;
      this.sessionScore += node.rewardScore;

      let awardedItem = node.guaranteedItem;
      if (awardedItem) {
        if (hasInventoryCapacity(save)) {
          this.sessionLoot.push(awardedItem);
        } else {
          awardedItem = undefined;
          this.notifyInventoryFull();
        }
      }

      this.bridge.onCollectLoot({
        coins: node.rewardCoins,
        gems: node.rewardGems || undefined,
        materials: node.rewardMaterials || undefined,
        score: node.rewardScore,
        key: node.bonusKey,
        item: awardedItem,
        buildingContainerId: node.id,
        buildingClearedId: allCleared ? b.id : undefined,
      });

      this.bridge.onToast(`+${node.rewardCoins}`, 'loot', 'loot', 'bldg_loot');
      if (awardedItem) {
        this.bridge.onToast('', 'loot', 'loot', `loot_${awardedItem.templateId}`);
      }
      this.pushHudSnapshot();
      return;
    }

    if (target.type === 'ruin') {
      const r = target.ruin;
      const keyCount = save.keys[r.ruinType] ?? 0;
      if (keyCount <= 0) {
        if (!fromAuto || this.needKeyToastCooldown <= 0) {
          this.needKeyToastCooldown = 3.5;
          const vis = this.loadedChunks.get(r.chunkKey);
          if (vis?.ruinLockSprite) {
            this.tweens.add({
              targets: vis.ruinLockSprite,
              scale: 1.28,
              duration: 130,
              yoyo: true,
            });
          }
          this.bridge.onToast('', 'warning', 'lock', `need_key_${r.ruinType}`);
          audioSystem.playUiClick(240);
          if (!hasCompletedTutorial(save, 'locked_ruin') && isTutorialEligibleForStage('locked_ruin', this.stageConfig.stageNumber)) {
            this.lockedRuinHintTimer = 4.2;
            this.showTutorialHint('locked_ruin');
          }
        }
        return;
      }

      this.autoInteractCooldown = 0.55;
      this.playerCollectLootTimer = 0.45;
      this.completeTutorialStep('locked_ruin');
      r.opened = true;
      r.discovered = true;
      this.persistentRuins.set(r.id, r);
      const vis = this.loadedChunks.get(r.chunkKey);
      const openKey = `tex_ruin_opened_v${vis?.ruinVariant ?? 0}`;
      vis?.ruinSprite?.setTexture(this.textures.exists(openKey) ? openKey : 'tex_ruin_opened').setDepth(3);
      vis?.ruinLockSprite?.setVisible(false);
      vis?.ruinGlow?.setFillStyle(0x10b981, 0.1).setStrokeStyle(2, 0x34d399, 0.55);

      const exclusiveIds = ['classified_helmet', 'classified_vest', 'assault_vest', 'recon_helmet', 'heavy_vest'];
      const rarities: Rarity[] = r.ruinType === 'classified' || r.ruinType === 'vault' ? ['Epic', 'Legendary'] : ['Rare', 'Epic'];
      const rarity = rarities[Math.floor(Math.random() * rarities.length)];
      let item: EquipmentItem | undefined = instantiateEquipment(
        exclusiveIds[Math.floor(Math.random() * exclusiveIds.length)],
        rarity,
        Math.max(1, this.stageConfig.stageNumber)
      );

      const bonusCoins = 120 + this.stageConfig.stageNumber * 40;
      const bonusGems = r.ruinType === 'classified' ? 12 : 6;
      const bonusMaterials = 8;

      this.sessionCoins += bonusCoins;
      this.sessionGems += bonusGems;
      this.sessionMaterials += bonusMaterials;

      if (hasInventoryCapacity(save)) {
        this.sessionLoot.push(item);
      } else {
        item = undefined;
        this.notifyInventoryFull();
      }

      audioSystem.playLootChime();
      this.spawnImpactSpark(r.x, r.y, 0x22d3ee, 16);
      this.bridge.onCollectLoot({
        coins: bonusCoins,
        gems: bonusGems,
        materials: bonusMaterials,
        item,
        ruinOpenedId: r.id,
        ruinKeyUsed: r.ruinType,
      });
      this.bridge.onToast(`+${bonusGems}`, 'loot', 'loot', `vault_${r.id}`);
    } else if (target.type === 'event') {
      const ev = target.event;
      this.autoInteractCooldown = 0.32;
      this.playerInteractTimer = 0.34;
      if (ev.type === 'equipment_warehouse') {
        const whState = this.warehouseStates.get(ev.id) ?? createActiveEventState(ev);
        this.warehouseStates.set(ev.id, whState);
        const idx = target.cacheIndex ?? 0;
        const res = openWarehouseCache(whState, idx);
        if (!res.newlyOpened) return;

        this.completeTutorialStep('auto_loot');
        this.playerCollectLootTimer = 0.4;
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
          this.bridge.onToast(`${res.openedCount}/${res.totalCount}`, 'loot', 'loot', `wh_${ev.id}`);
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
    if (this.activeInterior) {
      this.fogVignetteSprite?.setVisible(false);
      return;
    }

    const w = this.scale.width;
    const h = this.scale.height;
    const zoom = Math.max(0.25, this.cameras.main.zoom || 1);
    const spanW = w / zoom;
    const spanH = h / zoom;
    const left = -(spanW - w) * 0.5;
    const top = -(spanH - h) * 0.5;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const trans = this.weatherTransition;
    const isBlending = trans.active;
    const profile = this.getEffectiveEnvProfile();

    // Subtle atmospheric screen tint (interpolated smoothly)
    if (profile.ambientOverlayAlpha > 0.004) {
      this.weatherGraphics.fillStyle(profile.ambientOverlayColor, profile.ambientOverlayAlpha);
      this.weatherGraphics.fillRect(left - 4, top - 4, spanW + 8, spanH + 8);
    }

    // Smooth radial visibility occlusion vignette during dense fog or blizzard snow
    if (profile.fogDensity > 0.04 && this.fogVignetteSprite && this.textures.exists('tex_fog_vignette')) {
      const fromVignetteCol = trans.fromEnv === 'winter_snow' ? 0xcbd5e1 : 0x475569;
      const toVignetteCol = trans.toEnv === 'winter_snow' ? 0xcbd5e1 : 0x475569;
      const maskColor = isBlending
        ? lerpColorHex(fromVignetteCol, toVignetteCol, trans.easedProgress)
        : this.currentEnvironment === 'winter_snow'
          ? 0xcbd5e1
          : 0x475569;
      this.fogVignetteSprite
        .setVisible(true)
        .setPosition(cx, cy)
        .setDisplaySize(spanW * 1.12, spanH * 1.12)
        .setTint(maskColor)
        .setAlpha(Math.min(0.56, profile.fogDensity * 0.48));
    } else {
      this.fogVignetteSprite?.setVisible(false);
    }

    if (!save.settings.weatherEffectsEnabled) {
      for (const puff of this.fogPuffSprites) puff.setVisible(false);
      return;
    }

    const qualityCount = save.settings.graphicsQuality === 'low' ? 32 : save.settings.graphicsQuality === 'medium' ? 56 : 86;

    const fromProfile = getEnvironmentProfile(trans.fromEnv);
    const toProfile = getEnvironmentProfile(trans.toEnv);
    const layers: Array<{ envProfile: EnvironmentProfile; weight: number }> = isBlending
      ? [
          { envProfile: fromProfile, weight: 1 - trans.easedProgress },
          { envProfile: toProfile, weight: trans.easedProgress },
        ]
      : [{ envProfile: profile, weight: 1 }];

    // Advance particle pool once per frame using blended wind speed
    const activeCount = qualityCount;
    for (let i = 0; i < activeCount; i++) {
      const p = this.weatherParticles[i];
      if (profile.particleKind === 'rain') {
        p.x -= p.speed * 0.28 * dt;
        p.y += p.speed * 1.1 * dt;
      } else if (profile.particleKind === 'snow') {
        p.x += (Math.sin(this.stageElapsedSec * 1.4 + p.drift) * 28 - 46 * profile.blizzardWindFactor) * dt;
        p.y += (82 + (p.speed % 55)) * dt;
      } else if (profile.particleKind === 'fog') {
        p.x += (18 + (i % 5) * 5) * dt;
        p.y += Math.sin(this.stageElapsedSec * 0.45 + p.drift) * 8 * dt;
      } else {
        p.x += Math.sin(this.stageElapsedSec + p.drift) * 26 * dt;
        p.y += (profile.particleKind === 'leaves' ? 58 : 34) * dt;
      }

      if (p.y > top + spanH + 24) {
        p.y = top - 16;
        p.x = left + Math.random() * (spanW + 120);
      }
      if (p.x < left - 180) p.x += spanW + 220;
      if (p.x > left + spanW + 180) p.x = left - 120;
    }

    // Fog puff sprites smoothed by total fog layer weight
    const fogLayerWeight = layers.reduce(
      (sum, l) => sum + (l.envProfile.particleKind === 'fog' ? l.weight : 0),
      0
    );
    if (fogLayerWeight > 0.02) {
      const fogPuffs = Math.min(this.fogPuffSprites.length, save.settings.graphicsQuality === 'low' ? 6 : 12);
      for (let i = 0; i < this.fogPuffSprites.length; i++) {
        const puff = this.fogPuffSprites[i];
        if (i >= fogPuffs) {
          puff.setVisible(false);
          continue;
        }
        const p = this.weatherParticles[i];
        puff
          .setVisible(true)
          .setPosition(p.x, p.y)
          .setDisplaySize((320 + (i % 3) * 90) / zoom, (170 + (i % 4) * 45) / zoom)
          .setAlpha(0.14 * fogLayerWeight);
      }
    } else {
      for (const puff of this.fogPuffSprites) puff.setVisible(false);
    }

    // Draw fading-out and fading-in weather particles cleanly
    for (const layer of layers) {
      if (layer.weight <= 0.02) continue;
      const kind = layer.envProfile.particleKind;
      if (kind === 'fog') continue;

      if (kind === 'rain') {
        this.weatherGraphics.lineStyle(1.4 / zoom, 0x7dd3fc, 0.34 * layer.weight);
        for (let i = 0; i < qualityCount; i++) {
          const p = this.weatherParticles[i];
          this.weatherGraphics.lineBetween(p.x, p.y, p.x - 5, p.y + p.len);
        }
      } else if (kind === 'snow') {
        this.weatherGraphics.fillStyle(0xf1f5f9, 0.56 * layer.weight);
        for (let i = 0; i < qualityCount; i++) {
          const p = this.weatherParticles[i];
          this.weatherGraphics.fillCircle(p.x, p.y, p.size / zoom);
        }
      } else {
        const col = kind === 'petals' ? 0xf9a8d4 : kind === 'pollen' ? 0xfde047 : 0xfb923c;
        const alpha = (kind === 'pollen' ? 0.34 : 0.45) * layer.weight;
        const count = Math.round(qualityCount * 0.55);
        this.weatherGraphics.fillStyle(col, alpha);
        for (let i = 0; i < count; i++) {
          const p = this.weatherParticles[i];
          this.weatherGraphics.fillEllipse(p.x, p.y, (p.size * 1.4) / zoom, (p.size * 0.85) / zoom);
        }
      }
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

  private getActiveEventHudInfo(): HudSnapshot['activeEventInfo'] {
    if (this.activeWorldEvent) {
      const ev = this.activeWorldEvent.event;
      if (ev.type === 'supply_drop') {
        const pct = Math.min(100, Math.round((this.activeWorldEvent.elapsed / Math.max(0.1, this.activeWorldEvent.duration)) * 100));
        return { type: 'supply_drop', pct };
      }
      if (ev.type === 'ambush') {
        const remaining = this.enemies.filter((e) => e.alive && e.ambushEventId === ev.id).length;
        return { type: 'ambush', remaining };
      }
      if (ev.type === 'survivor_rescue') {
        const sec = Math.max(0, Math.ceil(this.activeWorldEvent.duration - this.activeWorldEvent.elapsed));
        return { type: 'survivor_rescue', sec };
      }
    }
    for (const [evId, wh] of this.warehouseStates.entries()) {
      if (this.completedEvents.has(evId)) continue;
      const opened = wh.caches.filter((c) => c.opened).length;
      if (opened > 0 && opened < wh.caches.length) {
        const d = Phaser.Math.Distance.Between(this.playerSprite.x, this.playerSprite.y, wh.event.x, wh.event.y);
        if (d < 420) {
          return { type: 'equipment_warehouse', opened, total: wh.caches.length };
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
    const missionLiving = this.enemies
      .filter((e) => e.alive && e.isMissionEnemy)
      .sort(
        (a, b) =>
          Phaser.Math.Distance.Between(this.playerSprite.x, this.playerSprite.y, a.sprite.x, a.sprite.y) -
          Phaser.Math.Distance.Between(this.playerSprite.x, this.playerSprite.y, b.sprite.x, b.sprite.y)
      );
    const nearestObjective = missionLiving[0];
    const objX = boss ? boss.sprite.x : nearestObjective ? nearestObjective.sprite.x : null;
    const objY = boss ? boss.sprite.y : nearestObjective ? nearestObjective.sprite.y : null;

    const compassAngleRad =
      objX !== null && objY !== null ? Phaser.Math.Angle.Between(this.playerSprite.x, this.playerSprite.y, objX, objY) : 0;
    const compassDistancePx =
      objX !== null && objY !== null ? Math.round(Phaser.Math.Distance.Between(this.playerSprite.x, this.playerSprite.y, objX, objY)) : 0;

    const nearby = this.getNearbyInteractable();
    let nearbyInteractKind: HudSnapshot['nearbyInteractKind'] = null;
    let nearbyInteractMeta: HudSnapshot['nearbyInteractMeta'] = null;

    if (nearby?.type === 'interior_exit') {
      nearbyInteractKind = 'interior_exit';
    } else if (nearby?.type === 'interior_node') {
      nearbyInteractKind = 'interior_node';
    } else if (nearby?.type === 'building_door') {
      nearbyInteractKind = 'building_door';
    } else if (nearby?.type === 'ruin') {
      const kCount = save.keys[nearby.ruin.ruinType] ?? 0;
      nearbyInteractKind = kCount > 0 ? 'ruin_unlock' : 'ruin_locked';
      nearbyInteractMeta = { keyType: nearby.ruin.ruinType };
    } else if (nearby?.type === 'event') {
      const ev = nearby.event;
      nearbyInteractKind = ev.type;
      if (ev.type === 'supply_drop') {
        nearbyInteractMeta = { sec: Math.round(SUPPLY_HOLD_DURATION_SEC) };
      } else if (ev.type === 'equipment_warehouse') {
        const wh = this.warehouseStates.get(ev.id);
        const opened = wh ? wh.caches.filter((c) => c.opened).length : 0;
        const total = wh ? wh.caches.length : 3;
        nearbyInteractMeta = { opened, total };
      }
    }

    const insideBuilding = this.activeInterior
      ? {
          name: getLocalizedBuildingName(
            lang,
            this.activeInterior.layout.building.buildingType,
            this.activeInterior.layout.building.nameIndex
          ),
          chestsRemaining: this.activeInterior.layout.lootNodes.filter((n) => !n.collected).length,
          totalChests: this.activeInterior.layout.lootNodes.length,
        }
      : null;

    const envProfile = this.getEffectiveEnvProfile();
    const activeEventInfo = this.getActiveEventHudInfo();
    const minimapRange = Math.max(this.stats.detectionRange * 1.5, 1150);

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
      weather: this.weatherTransition.active
        ? this.weatherTransition.easedProgress >= 0.5
          ? this.weatherTransition.toEnv
          : this.weatherTransition.fromEnv
        : this.currentEnvironment,
      visibilityPct: Math.round(envProfile.playerSightScale * 100),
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
      nearbyInteractPrompt: nearbyInteractKind,
      nearbyInteractKind,
      nearbyInteractMeta,
      activeEventText: null,
      activeEventInfo,
      insideBuilding,
      minimap: {
        playerX: this.activeInterior ? this.activeInterior.exteriorReturnX : this.playerSprite.x,
        playerY: this.activeInterior ? this.activeInterior.exteriorReturnY : this.playerSprite.y,
        playerRotation: this.playerAimAngle,
        objectiveX: objX,
        objectiveY: objY,
        enemies: this.enemies
          .filter((e) => e.alive && Phaser.Math.Distance.Between(this.playerSprite.x, this.playerSprite.y, e.sprite.x, e.sprite.y) < minimapRange)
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
        buildings: [...this.persistentBuildings.values()].map((b) => ({
          x: b.x,
          y: b.y,
          cleared: b.cleared,
        })),
      },
    };

    this.bridge.onHudUpdate(hud);
  }
}
