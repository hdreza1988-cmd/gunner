import {
  AbilityId,
  BiomeType,
  BuildingType,
  CharacterUpgradeKey,
  EquipmentSetId,
  EquipmentSlot,
  KeyType,
  LanguageCode,
  MissionPeriod,
  Rarity,
  TargetPriority,
  WeaponCategory,
  WeaponUpgradeKey,
  WeatherType,
} from '../types/game';

export interface TranslationBundle {
  meta: {
    code: LanguageCode;
    nativeName: string;
    dir: 'ltr' | 'rtl';
  };
  common: {
    appTitle: string;
    coins: string;
    gems: string;
    score: string;
    materials: string;
    power: string;
    level: string;
    close: string;
    cancel: string;
    confirm: string;
    save: string;
    ready: string;
    max: string;
    owned: string;
    equipped: string;
    locked: string;
    initializing: string;
    meterUnit: string;
    secUnit: string;
  };
  orientation: {
    title: string;
    subtitle: string;
    browserNote: string;
    lockLandscapeBtn: string;
    continueAnywayBtn: string;
  };
  title: {
    tagline: string;
    stageLabel: string;
    limitLabel: string;
    bossLabel: string;
    weaponLabel: string;
    recPowerLabel: string;
    bestStageLabel: string;
    deployBtn: string;
    navArmory: string;
    navStore: string;
    navMissions: string;
    navRecords: string;
    navSettings: string;
    controlsHint: string;
  };
  hud: {
    hp: string;
    armor: string;
    keys: string;
    reloading: string;
    stage: string;
    wave: string;
    hostiles: string;
    objective: string;
    boss: string;
    targetPrefix: string;
    fireLabel: string;
    unlockPrompt: string;
    lockedPrompt: string;
    securePrompt: string;
    openedRuinLabel: string;
    interactSupplyDrop: string;
    interactAmbush: string;
    interactRescue: string;
    interactWarehouse: string;
    activeEventSupply: string;
    activeEventAmbush: string;
    activeEventRescue: string;
    activeEventWarehouse: string;
    enterBuildingPrompt: string;
    exitBuildingPrompt: string;
    collectContainerPrompt: string;
    exitBuildingLabel: string;
    buildingClearedLabel: string;
    insideBuildingTag: string;
  };
  pause: {
    title: string;
    resume: string;
    armory: string;
    settings: string;
    abort: string;
  };
  checkpoint: {
    title: string;
    subtitle: string;
    selectBtn: string;
  };
  results: {
    accomplished: string;
    failed: string;
    newRecord: string;
    completionTime: string;
    timeRemaining: string;
    hostilesKilled: string;
    eliteUnit: string;
    bossStatus: string;
    defeated: string;
    active: string;
    damageDealt: string;
    damageTaken: string;
    speedBonus: string;
    coinsEarned: string;
    gemsEarned: string;
    scoreEarned: string;
    recoveredLoot: string;
    baseBtn: string;
    replayBtn: string;
    nextStageBtn: string;
  };
  armory: {
    title: string;
    tabGear: string;
    tabFusion: string;
    tabWeapons: string;
    tabSoldier: string;
    totalPower: string;
    equipPower: string;
    emptySlot: string;
    activeSets: string;
    noActiveSets: string;
    allSlots: string;
    allRarities: string;
    sortPower: string;
    sortName: string;
    replacePreview: string;
    keepCurrent: string;
    confirmEquip: string;
    compareEquip: string;
    salvageLabel: string;
    warningDisables: string;
    activates: string;
    fusionTitle: string;
    fusionDesc: string;
    confirmFusion: string;
    fusionPreview: string;
    selectedFusion: string;
    clickToSelect: string;
    weaponPower: string;
    equipWeapon: string;
    conditioningTitle: string;
    abilitiesTitle: string;
    unlockBtn: string;
    upgradeBtn: string;
    slotQ: string;
    slotE: string;
    cooldown: string;
    statHp: string;
    statArmor: string;
    statDamage: string;
    statSpeed: string;
    statFireRate: string;
    statReload: string;
    statAccuracy: string;
    statCrit: string;
    autoMergeBtn: string;
    autoMergeNoMatch: string;
    autoMergePreviewTitle: string;
    autoMergeConfirm: string;
    autoMergeWarning: string;
    autoMergeCost: string;
    autoMergeInputs: string;
    autoMergeOutputs: string;
    autoMergeZeroCost: string;
  };
  store: {
    title: string;
    tabPackages: string;
    tabWeapons: string;
    tabEquipment: string;
    tabSpecial: string;
    delivered: string;
    dismiss: string;
    oddsTitle: string;
    packagesHeading: string;
    packagesSub: string;
    disclosedOdds: string;
    purchaseGems: string;
    ownedArmory: string;
    buyBtn: string;
    keysHeading: string;
    keysSub: string;
    acquireGems: string;
  };
  missions: {
    title: string;
    resetsIn: string;
    daily: string;
    weekly: string;
    monthly: string;
    claimed: string;
    claimBtn: string;
    periods: Record<MissionPeriod, string>;
  };
  profile: {
    title: string;
    avatarTitle: string;
    identityTitle: string;
    callsignLabel: string;
    saveCallsign: string;
    accountTitle: string;
    signedInAs: string;
    guestMode: string;
    signInGoogle: string;
    signOutBtn: string;
    syncNowBtn: string;
    syncing: string;
    cloudSynced: string;
    cloudPrompt: string;
    powerMetricsTitle: string;
    overallPower: string;
    attackPower: string;
    defensePower: string;
    strikePower: string;
    detailedStatsTitle: string;
    careerTitle: string;
    playerIdLabel: string;
    authSignInTab: string;
    authSignUpTab: string;
    authResetTab: string;
    authEmailLabel: string;
    authPasswordLabel: string;
    authSignInBtn: string;
    authCreateAccountBtn: string;
    authSendResetBtn: string;
    authForgotPassword: string;
    authOrDivider: string;
    authGoogleBtn: string;
    authResetSent: string;
    authVerifyPrompt: string;
    authResendVerifyBtn: string;
    authRefreshVerifyBtn: string;
    authVerifiedBadge: string;
    authUnverifiedBadge: string;
    authStatusSignedIn: string;
    authStatusGuest: string;
  };
  records: {
    title: string;
    highestStage: string;
    compScore: string;
    equipPower: string;
    totalKills: string;
    bossesDefeated: string;
    ruinsOpened: string;
    stageRecordsTitle: string;
    noRecordsYet: string;
    cloudTitle: string;
    cloudDesc: string;
    setsSupported: string;
    leaderboardTitle: string;
    leaderboardSub: string;
    refreshBtn: string;
    loading: string;
    empty: string;
    error: string;
    rankCol: string;
    playerCol: string;
    sectorCol: string;
    powerCol: string;
    scoreCol: string;
    sortByScore: string;
    sortBySector: string;
    sortByPower: string;
    tabTotalPower: string;
    tabStageProgress: string;
    tabAttackPower: string;
    yourRankLabel: string;
    unrankedLabel: string;
    attackCol: string;
    playerDetailsTitle: string;
    combatPowerOverview: string;
    stageProgressLabel: string;
    stageUnitLabel: string;
    clickRowHint: string;
    youBadge: string;
    guestBanner: string;
  };
  settings: {
    title: string;
    tabLanguage: string;
    tabControls: string;
    tabGraphics: string;
    tabAudioData: string;
    searchLanguagePlaceholder: string;
    selectLanguageLabel: string;
    languageTitle: string;
    languageDesc: string;
    autoDetected: string;
    targetingTitle: string;
    aimExplanation: string;
    mobileTitle: string;
    restoreLayout: string;
    dragPadHint: string;
    modeA: string;
    modeADesc: string;
    modeB: string;
    modeBDesc: string;
    modeC: string;
    modeCDesc: string;
    scale: string;
    opacity: string;
    sensitivity: string;
    joyX: string;
    joyY: string;
    fireX: string;
    fireY: string;
    swapBtn: string;
    swappedBtn: string;
    graphicsTitle: string;
    qualityLow: string;
    qualityMedium: string;
    qualityHigh: string;
    weatherToggle: string;
    cameraZoom: string;
    audioTitle: string;
    muted: string;
    soundActive: string;
    volWeapons: string;
    volEnv: string;
    volUi: string;
    volMusic: string;
    dataTitle: string;
    saveCallsign: string;
    exportJson: string;
    resetSave: string;
    confirmReset: string;
  };
  notifications: {
    waveIncoming: string; // "Wave {n}/{total} Incoming"
    bossDeployed: string; // "WARNING: {name} Deployed!"
    bossPhase2: string; // "{name} enters Phase 2!"
    keyRecovered: string; // "Key Recovered: {key}"
    lootDrop: string; // "Loot Drop: [{rarity}] {name}"
    requiresKey: string; // "Requires {key}"
    vaultOpened: string; // "Vault Opened! [{rarity}] {name} + {gems} Gems"
    eventSecured: string; // "{title} Secured! +{coins} Coins"
    discovered: string; // "Discovered: {name}"
    tempUpgrade: string; // "Tactical Upgrade: {title}"
    medkitApplied: string; // "Medkit Applied (+{heal} HP)"
    droneDeployed: string; // "MQ-4 Combat Drone Deployed"
    airstrikeInbound: string; // "Precision Air Strike Inbound"
    adrenalineActive: string; // "Combat Adrenaline Active"
    supplySecuring: string;
    ambushTriggered: string;
    rescueStarted: string;
    warehouseCacheOpened: string;
    eventHoldZone: string;
    enteredBuilding: string;
    buildingLootCollected: string;
    needKeyShort: string;
    inventoryFull: string;
    weatherShift: string;
  };
  campaign: {
    worldMapBtn: string;
    worldMapTitle: string;
    regionsTitle: string;
    regionLabel: string;
    lockedLabel: string;
    unlockedLabel: string;
    unlockAtStage: string;
    unlockAtPrevStage: string;
    selectSector: string;
    launchSector: string;
    objectiveLabel: string;
    objectives: {
      elimination: string;
      speed_assault: string;
      elite_hunt: string;
      siege_defense: string;
    };
    regionNames: [string, string, string, string, string, string];
  };
  tutorials: {
    move: string;
    shoot: string;
    reload: string;
    auto_loot: string;
    auto_door: string;
    locked_ruin: string;
    ability: string;
  };
  enums: {
    rarities: Record<Rarity, string>;
    slots: Record<EquipmentSlot, string>;
    biomes: Record<BiomeType, string>;
    weather: Record<WeatherType, string>;
    priorities: Record<TargetPriority, { label: string; desc: string }>;
    keys: Record<KeyType, string>;
    weaponCategories: Record<WeaponCategory, string>;
    weaponUpgrades: Record<WeaponUpgradeKey, string>;
    charUpgrades: Record<CharacterUpgradeKey, string>;
  };
  catalog: {
    weapons: Record<string, { name: string; desc: string; special: string }>;
    sets: Record<EquipmentSetId, { name: string; tagline: string; tiers: [string, string, string, string] }>;
    equipment: Record<string, { name: string; desc: string }>;
    abilities: Record<AbilityId, { name: string; desc: string }>;
    enemies: Record<string, string>;
    stages: string[];
    tempUpgrades: Record<string, { title: string; desc: string }>;
    missions: Record<string, { title: string; desc: string }>;
    packages: Record<string, { name: string; category: string; desc: string; guaranteed: string }>;
    packageOdds: Record<string, string>;
    ruinNames: Record<KeyType, string[]>;
    buildingNames: Record<BuildingType, string[]>;
    eventTitles: Record<'supply_drop' | 'ambush' | 'survivor_rescue' | 'equipment_warehouse', string>;
  };
}
