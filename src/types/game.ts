export type GameScreen = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'STAGE_RESULTS';

export type Rarity = 'Common' | 'Uncommon' | 'Rare' | 'Epic' | 'Legendary' | 'Mythic';

export type WeaponCategory =
  | 'Pistol'
  | 'Assault Rifle'
  | 'Submachine Gun'
  | 'Shotgun'
  | 'Sniper Rifle'
  | 'Light Machine Gun';

export type WeaponUpgradeKey =
  | 'damage'
  | 'fireRate'
  | 'magazine'
  | 'reloadSpeed'
  | 'accuracy'
  | 'special';

export type ObstacleKind =
  | 'tree'
  | 'ruin_wall'
  | 'barrier'
  | 'warehouse'
  | 'tank'
  | 'rock'
  | 'crate'
  | 'building_solid';

export interface WeaponConfig {
  id: string;
  name: string;
  description: string;
  category: WeaponCategory;
  rarity: Rarity;
  damage: number;
  fireRate: number; // shots per second
  magazineCapacity: number;
  reloadTime: number; // seconds
  accuracy: number; // 0.50 - 0.99
  effectiveRange: number; // px
  critChance: number; // 0 - 1
  projectileSpeed: number; // px/s
  pellets?: number; // for shotguns
  piercing?: number; // for snipers/railguns
  specialAbility: string;
  purchaseCostCoins: number;
  purchaseCostGems?: number;
  ruinExclusive?: boolean;
  colorHex: number;
  barrelLength: number;
}

export interface OwnedWeapon {
  weaponId: string;
  level: number;
  upgrades: Record<WeaponUpgradeKey, number>;
}

export type EquipmentSlot = 'helmet' | 'vest' | 'pants' | 'gloves' | 'boots';
export type EquipmentSetId = 'assault' | 'recon' | 'heavy' | 'freelance';

export interface StatModifiers {
  maxHealth?: number;
  armor?: number;
  damageReduction?: number; // 0..0.65
  attackDamagePct?: number; // +0.15 = +15%
  attackDamageFlat?: number;
  movementSpeedPct?: number;
  fireRatePct?: number;
  reloadSpeedPct?: number;
  magazineBonus?: number;
  accuracyBonus?: number;
  critChanceBonus?: number;
  detectionRangeBonus?: number;
}

export interface EquipmentTemplate {
  templateId: string;
  name: string;
  slot: EquipmentSlot;
  setId: EquipmentSetId;
  description: string;
  baseStats: StatModifiers;
  purchaseCostCoins: number;
  ruinExclusive?: boolean;
  visualTint: number;
}

export interface EquipmentItem {
  instanceId: string;
  templateId: string;
  name: string;
  slot: EquipmentSlot;
  setId: EquipmentSetId;
  rarity: Rarity;
  level: number;
  primaryStat: StatModifiers;
  secondaryStat: StatModifiers;
  powerRating: number;
  locked: boolean;
  visualTint: number;
  acquiredAt: number;
}

export type CharacterUpgradeKey =
  | 'maxHealth'
  | 'attackDamage'
  | 'movementSpeed'
  | 'fireRate'
  | 'reloadSpeed'
  | 'magazineCapacity'
  | 'armor'
  | 'critChance';

export type CharacterUpgrades = Record<CharacterUpgradeKey, number>;

export type AbilityId = 'grenade' | 'drone' | 'medkit' | 'airstrike' | 'adrenaline';

export interface AbilityConfig {
  id: AbilityId;
  name: string;
  description: string;
  cooldown: number; // seconds
  unlockCostCoins: number;
  maxLevel: number;
}

export interface OwnedAbility {
  id: AbilityId;
  unlocked: boolean;
  level: number;
}

export interface TempUpgradeOption {
  id: string;
  title: string;
  description: string;
  modifiers: StatModifiers;
  healPct?: number;
}

export type EnemyCategory =
  | 'normal'
  | 'fast'
  | 'heavy'
  | 'ranged'
  | 'special'
  | 'elite'
  | 'key_carrier'
  | 'boss';

export interface EnemyConfig {
  id: string;
  name: string;
  category: EnemyCategory;
  health: number;
  damage: number;
  speed: number;
  attackRate: number; // attacks per second
  attackRange: number;
  armor: number;
  detectionRange: number;
  radius: number;
  rewardCoins: number;
  rewardScore: number;
  keyDropChance: number;
  colorHex: number;
  accentHex: number;
  isBoss?: boolean;
  bossArchetype?: 'juggernaut' | 'phantom' | 'dreadnought';
}

export type BiomeType = 'forest' | 'city' | 'base' | 'industrial' | 'desert' | 'restricted';

export type SeasonEnvironmentType =
  | 'spring'
  | 'summer'
  | 'autumn'
  | 'winter_snow'
  | 'heavy_rain'
  | 'dense_fog';

export type WeatherType =
  | SeasonEnvironmentType
  | 'clear'
  | 'rain'
  | 'snow'
  | 'fog'
  | 'storm'
  | 'night'
  | 'sandstorm';

export type KeyType = 'shelter' | 'weapon_storage' | 'vault' | 'classified';

export type TutorialStepId =
  | 'move'
  | 'shoot'
  | 'reload'
  | 'auto_loot'
  | 'auto_door'
  | 'locked_ruin'
  | 'ability';

export type NotificationIconKind = 'info' | 'loot' | 'warning' | 'lock' | 'inventory' | 'weather' | 'boss';

export interface GameNotification {
  id: string;
  dedupeKey: string;
  message: string;
  tone: 'info' | 'loot' | 'warning';
  icon: NotificationIconKind;
  createdAt: number;
}

export type LevelLayoutVariant = 'open_frontier' | 'corridor_gauntlet' | 'outpost_cluster' | 'ruin_sector';

export interface CampaignRegionConfig {
  id: string;
  index: number; // 0..5
  biome: BiomeType;
  accentColor: string;
  startStage: number;
  endStage: number;
  unlockRequirementStage: number; // highestCompletedStage needed to unlock this region
  bossId: string;
  preferredEnvironments: SeasonEnvironmentType[];
}

export interface RuinData {
  id: string;
  chunkKey: string;
  x: number;
  y: number;
  ruinType: KeyType;
  name: string;
  nameIndex?: number;
  opened: boolean;
  discovered: boolean;
}

export type BuildingType = 'research_pod' | 'colony_lab' | 'cryo_bunker';

export interface BuildingData {
  id: string;
  chunkKey: string;
  x: number;
  y: number;
  doorX: number;
  doorY: number;
  buildingType: BuildingType;
  nameIndex: number;
  cleared: boolean;
}

export interface WorldEventData {
  id: string;
  type: 'supply_drop' | 'ambush' | 'survivor_rescue' | 'equipment_warehouse';
  title: string;
  x: number;
  y: number;
  expiresAt: number;
  completed: boolean;
  rewardCoins: number;
  rewardScore: number;
}

export type TargetPriority = 'nearest' | 'strongest' | 'highest_threat';
export type MobileControlMode = 'joystick' | 'custom' | 'touch_to_move';

export interface MobileLayoutConfig {
  joystickX: number; // percentage 0..100
  joystickY: number;
  fireX: number;
  fireY: number;
  scale: number; // 0.7..1.4
  opacity: number; // 0.35..1.0
  sensitivity: number; // 0.6..1.8
  swapped: boolean;
}

export type LanguageCode =
  | 'en'
  | 'fa'
  | 'ar'
  | 'tr'
  | 'es'
  | 'ru'
  | 'fr'
  | 'de'
  | 'pt'
  | 'it'
  | 'zh'
  | 'ja'
  | 'ko'
  | 'hi'
  | 'ur'
  | 'id'
  | 'vi'
  | 'th'
  | 'pl'
  | 'nl'
  | 'uk'
  | 'he'
  | 'sv'
  | 'bn';

export interface GameSettings {
  language: LanguageCode;
  targetPriority: TargetPriority;
  mobileMode: MobileControlMode;
  mobileLayout: MobileLayoutConfig;
  graphicsQuality: 'low' | 'medium' | 'high';
  shadowsEnabled: boolean;
  weatherEffectsEnabled: boolean;
  musicVolume: number;
  weaponVolume: number;
  environmentVolume: number;
  uiVolume: number;
  muted: boolean;
  cameraZoom: number;
}

export type MissionPeriod = 'daily' | 'weekly' | 'monthly';

export type MissionMetric =
  | 'kills'
  | 'stages_completed'
  | 'elites_killed'
  | 'bosses_killed'
  | 'damage_dealt'
  | 'coins_earned'
  | 'ruins_opened'
  | 'weapons_upgraded'
  | 'equipment_collected';

export interface MissionProgressItem {
  id: string;
  period: MissionPeriod;
  title: string;
  description: string;
  metric: MissionMetric;
  target: number;
  progress: number;
  claimed: boolean;
  rewardCoins: number;
  rewardGems: number;
  rewardScore: number;
  rewardMaterials: number;
}

export interface StageWaveConfig {
  waveNumber: number;
  enemies: Array<{ enemyId: string; count: number }>;
  spawnRadiusMin: number;
  spawnRadiusMax: number;
}

export interface StageConfig {
  stageNumber: number;
  regionId: string;
  regionIndex: number;
  levelInRegion: number;
  name: string;
  biome: BiomeType;
  weather: SeasonEnvironmentType;
  layoutVariant: LevelLayoutVariant;
  spawnOffset: { x: number; y: number };
  objectiveType: 'elimination' | 'speed_assault' | 'elite_hunt' | 'siege_defense';
  timeLimitSeconds: number;
  waves: StageWaveConfig[];
  bossId: string;
  bossName: string;
  rewardCoins: number;
  rewardGems: number;
  rewardScore: number;
  recommendedPower: number;
}

export interface StageResult {
  stageNumber: number;
  stageName: string;
  victory: boolean;
  failureReason?: 'timeout' | 'killed' | 'aborted';
  completionTimeSec: number;
  remainingTimeSec: number;
  enemiesKilled: number;
  elitesKilled: number;
  bossDefeated: boolean;
  damageDealt: number;
  damageReceived: number;
  coinsEarned: number;
  gemsEarned: number;
  scoreEarned: number;
  speedBonusScore: number;
  speedBonusCoins: number;
  materialsEarned: number;
  /** Completion-only rewards NOT yet credited via onCollectLoot during active gameplay. */
  stageBonusCoins: number;
  stageBonusGems: number;
  stageBonusScore: number;
  stageBonusMaterials: number;
  lootFound: EquipmentItem[];
  newBestStage: boolean;
  newBestScore: boolean;
}

export interface ComputedPlayerStats {
  maxHealth: number;
  armor: number;
  damageReduction: number;
  attackDamage: number;
  movementSpeed: number;
  fireRate: number;
  reloadTime: number;
  magazineCapacity: number;
  accuracy: number;
  critChance: number;
  effectiveRange: number;
  detectionRange: number;
  weaponPower: number;
  equipmentPower: number;
  attackPower: number;
  defensePower: number;
  strikePower: number;
  totalPower: number;
  activeSets: Array<{
    setId: EquipmentSetId;
    name: string;
    count: number;
    unlockedTiers: number[];
    activeEffects: string[];
  }>;
}

export interface SaveData {
  playerId: string;
  callsign: string;
  avatarId: string;
  worldSeed: number;
  currentStage: number;
  highestCompletedStage: number;
  coins: number;
  gems: number;
  competitiveScore: number;
  craftingMaterials: number;
  keys: Record<KeyType, number>;
  keyPityCounter: number;
  equippedWeaponId: string;
  ownedWeapons: Record<string, OwnedWeapon>;
  equippedSlots: Record<EquipmentSlot, string | null>;
  inventory: EquipmentItem[];
  characterUpgrades: CharacterUpgrades;
  abilities: Record<AbilityId, OwnedAbility>;
  equippedAbilities: [AbilityId, AbilityId];
  openedRuins: string[];
  discoveredRuins: string[];
  completedWorldEvents: string[];
  lootedBuildingContainers: string[];
  clearedBuildings: string[];
  completedTutorials?: TutorialStepId[];
  missionsCycleKeys: Record<MissionPeriod, string>;
  missions: MissionProgressItem[];
  records: {
    totalKills: number;
    totalElitesKilled: number;
    totalBossesDefeated: number;
    totalDamageDealt: number;
    totalStagesCompleted: number;
    fastestStageClearSec: Record<number, number>;
    bestStageScore: Record<number, number>;
  };
  settings: GameSettings;
  updatedAt: number;
}

export interface HudSnapshot {
  health: number;
  maxHealth: number;
  armor: number;
  ammo: number;
  magazineCapacity: number;
  isReloading: boolean;
  reloadProgress: number; // 0..1
  stageNumber: number;
  stageName: string;
  waveIndex: number;
  totalWaves: number;
  remainingMissionEnemies: number;
  timeRemainingSec: number;
  biome: BiomeType;
  weather: SeasonEnvironmentType;
  visibilityPct: number; // 100 clear, lower in dense fog / blizzard
  bossActive: boolean;
  bossName: string;
  bossHealth: number;
  bossMaxHealth: number;
  coinsSession: number;
  gemsSession: number;
  scoreSession: number;
  killsSession: number;
  keys: Record<KeyType, number>;
  abilityStates: Array<{
    id: AbilityId;
    name: string;
    cooldownRemaining: number;
    cooldownTotal: number;
  }>;
  compassAngleRad: number;
  compassLabel: string;
  compassDistancePx: number;
  nearbyInteractPrompt: string | null;
  nearbyInteractKind?:
    | 'interior_exit'
    | 'interior_node'
    | 'building_door'
    | 'ruin_unlock'
    | 'ruin_locked'
    | 'supply_drop'
    | 'ambush'
    | 'survivor_rescue'
    | 'equipment_warehouse'
    | null;
  nearbyInteractMeta?: { keyType?: KeyType; opened?: number; total?: number; sec?: number } | null;
  activeEventText: string | null;
  activeEventInfo?: {
    type: WorldEventData['type'];
    pct?: number;
    remaining?: number;
    sec?: number;
    opened?: number;
    total?: number;
  } | null;
  insideBuilding: {
    name: string;
    chestsRemaining: number;
    totalChests: number;
  } | null;
  minimap: {
    playerX: number;
    playerY: number;
    playerRotation: number;
    objectiveX: number | null;
    objectiveY: number | null;
    enemies: Array<{ x: number; y: number; isElite: boolean; isBoss: boolean; isKeyCarrier: boolean }>;
    ruins: Array<{ x: number; y: number; opened: boolean; discovered: boolean; type: KeyType }>;
    events: Array<{ x: number; y: number; type: string }>;
    buildings: Array<{ x: number; y: number; cleared: boolean }>;
  };
}

export interface LeaderboardEntry {
  uid: string;
  callsign: string;
  avatarId: string;
  isPublic: boolean;
  competitiveScore: number;
  highestCompletedStage: number;
  overallPower: number;
  attackPower: number;
  defensePower: number;
  strikePower: number;
  totalKills: number;
  totalBossesDefeated: number;
  updatedAtMs: number;
}
