export type PlayerAnimState =
  | 'idle'
  | 'idle_var'
  | 'walk'
  | 'run'
  | 'turn'
  | 'aim'
  | 'shoot'
  | 'continuous_fire'
  | 'reload'
  | 'hurt'
  | 'death'
  | 'interact'
  | 'collect_loot';

export type EnemyAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'turn'
  | 'prepare_attack'
  | 'attack'
  | 'ranged_attack'
  | 'hurt'
  | 'death';

export const PLAYER_ANIM_DEFS: Array<{
  state: PlayerAnimState;
  key: string;
  frames: number[];
  frameRate: number;
  repeat: number;
}> = [
  { state: 'idle', key: 'alien_idle', frames: [0, 1], frameRate: 3, repeat: -1 },
  { state: 'idle_var', key: 'alien_idle_var', frames: [2, 3, 4, 5, 0], frameRate: 4, repeat: 0 },
  { state: 'walk', key: 'alien_walk', frames: [6, 7, 8, 9], frameRate: 9, repeat: -1 },
  { state: 'run', key: 'alien_run', frames: [10, 11, 12, 13], frameRate: 13, repeat: -1 },
  { state: 'turn', key: 'alien_turn', frames: [14, 15], frameRate: 12, repeat: 0 },
  { state: 'aim', key: 'alien_aim', frames: [16, 17], frameRate: 5, repeat: -1 },
  { state: 'shoot', key: 'alien_shoot', frames: [18, 19], frameRate: 16, repeat: 0 },
  { state: 'continuous_fire', key: 'alien_continuous_fire', frames: [20, 21, 22], frameRate: 18, repeat: -1 },
  { state: 'reload', key: 'alien_reload', frames: [23, 24, 25, 26], frameRate: 5, repeat: -1 },
  { state: 'hurt', key: 'alien_hurt', frames: [27, 28], frameRate: 14, repeat: 0 },
  { state: 'death', key: 'alien_death', frames: [29, 30, 31, 32], frameRate: 8, repeat: 0 },
  { state: 'interact', key: 'alien_interact', frames: [33, 34, 35], frameRate: 10, repeat: 0 },
  { state: 'collect_loot', key: 'alien_collect_loot', frames: [36, 37, 38], frameRate: 8, repeat: 0 },
];

export const ENEMY_ANIM_SPECS: Array<{
  state: EnemyAnimState;
  frames: number[];
  frameRate: number;
  repeat: number;
}> = [
  { state: 'idle', frames: [0, 1], frameRate: 3, repeat: -1 },
  { state: 'walk', frames: [2, 3, 4, 5], frameRate: 8, repeat: -1 },
  { state: 'run', frames: [6, 7, 8, 9], frameRate: 12, repeat: -1 },
  { state: 'turn', frames: [10, 11], frameRate: 11, repeat: 0 },
  { state: 'prepare_attack', frames: [12, 13], frameRate: 8, repeat: 0 },
  { state: 'attack', frames: [14, 15, 16], frameRate: 13, repeat: 0 },
  { state: 'ranged_attack', frames: [17, 18], frameRate: 11, repeat: 0 },
  { state: 'hurt', frames: [19, 20], frameRate: 14, repeat: 0 },
  { state: 'death', frames: [21, 22, 23], frameRate: 8, repeat: 0 },
];

export interface PlayerAnimInput {
  dead: boolean;
  hurtTimer: number;
  collectLootTimer: number;
  interactTimer: number;
  isReloading: boolean;
  continuousFire: boolean;
  shootAnimTimer: number;
  hasAimTarget: boolean;
  isMoving: boolean;
  speedRatio: number;
  turnDeltaRad: number;
  idleVarActive: boolean;
}

/**
 * Pure priority-based resolver ensuring smooth, readable transitions across all 13 alien hero states.
 */
export function resolvePlayerAnimState(input: PlayerAnimInput): PlayerAnimState {
  if (input.dead) return 'death';
  if (input.hurtTimer > 0.03) return 'hurt';
  if (input.collectLootTimer > 0) return 'collect_loot';
  if (input.interactTimer > 0) return 'interact';
  if (input.isReloading) return 'reload';
  if (input.continuousFire && input.shootAnimTimer > 0) return 'continuous_fire';
  if (input.shootAnimTimer > 0) return 'shoot';
  if (Math.abs(input.turnDeltaRad) > 0.14 && !input.isMoving) return 'turn';
  if (input.isMoving) {
    return input.speedRatio >= 0.72 ? 'run' : 'walk';
  }
  if (input.hasAimTarget) return 'aim';
  if (input.idleVarActive) return 'idle_var';
  return 'idle';
}

export interface EnemyAnimInput {
  alive: boolean;
  hurtTimer: number;
  rangedAnimTimer: number;
  attackAnimTimer: number;
  prepareAnimTimer: number;
  turnDeltaRad: number;
  isMoving: boolean;
  isRunning: boolean;
}

export function resolveEnemyAnimState(input: EnemyAnimInput): EnemyAnimState {
  if (!input.alive) return 'death';
  if (input.hurtTimer > 0.02) return 'hurt';
  if (input.rangedAnimTimer > 0) return 'ranged_attack';
  if (input.attackAnimTimer > 0) return 'attack';
  if (input.prepareAnimTimer > 0) return 'prepare_attack';
  if (Math.abs(input.turnDeltaRad) > 0.16 && !input.isMoving) return 'turn';
  if (input.isMoving) {
    return input.isRunning ? 'run' : 'walk';
  }
  return 'idle';
}
