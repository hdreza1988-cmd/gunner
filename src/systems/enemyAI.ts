import { ObstacleRect } from './worldGenerator';

export interface EnemyPursuitInput {
  isMissionEnemy: boolean;
  isBoss: boolean;
  hasAmbushEvent: boolean;
  alreadyAlerted: boolean;
  distanceToPlayer: number;
  effectiveDetectRange: number;
}

/**
 * Determines whether an enemy should actively detect and pursue the player.
 * Mission enemies, bosses, ambush squads, and alerted enemies maintain pursuit
 * across the entire playable map regardless of distance from map center or fog.
 */
export function shouldEnemyPursuePlayer(input: EnemyPursuitInput): boolean {
  if (input.isMissionEnemy || input.isBoss || input.hasAmbushEvent || input.alreadyAlerted) {
    return true;
  }
  return input.distanceToPlayer <= input.effectiveDetectRange * 1.35;
}

/**
 * Speed multiplier helping distant enemies catch up smoothly when the player sprints across sectors.
 */
export function computePursuitSpeedMultiplier(distanceToPlayer: number, isBoss: boolean): number {
  if (distanceToPlayer > 1250) return isBoss ? 1.32 : 1.48;
  if (distanceToPlayer > 780) return isBoss ? 1.15 : 1.24;
  return 1.0;
}

export function isPointBlockedByObstacles(
  px: number,
  py: number,
  radius: number,
  obstacles: ObstacleRect[]
): boolean {
  for (const obs of obstacles) {
    if (
      px >= obs.x - obs.w * 0.5 - radius * 0.6 &&
      px <= obs.x + obs.w * 0.5 + radius * 0.6 &&
      py >= obs.y - obs.h * 0.5 - radius * 0.6 &&
      py <= obs.y + obs.h * 0.5 + radius * 0.6
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Multi-step arc steering with preferred side memory so enemies smoothly navigate around
 * large buildings, tanks, and rock clusters without stalling against walls.
 */
export function computeObstacleAvoidanceAngle(
  x: number,
  y: number,
  desiredAngle: number,
  radius: number,
  obstacles: ObstacleRect[],
  preferredSide: 1 | -1 = 1
): number {
  const probeNear = radius + 24;
  const probeFar = radius + 54;
  const s = preferredSide;
  const candidateOffsets = [
    0,
    0.38 * s,
    -0.38 * s,
    0.78 * s,
    -0.78 * s,
    1.22 * s,
    -1.22 * s,
    1.62 * s,
    -1.62 * s,
    2.12 * s,
    -2.12 * s,
  ];

  // Prefer paths clear at both near and far lookahead
  for (const off of candidateOffsets) {
    const ang = desiredAngle + off;
    const nx = x + Math.cos(ang) * probeNear;
    const ny = y + Math.sin(ang) * probeNear;
    const fx = x + Math.cos(ang) * probeFar;
    const fy = y + Math.sin(ang) * probeFar;
    if (
      !isPointBlockedByObstacles(nx, ny, radius, obstacles) &&
      !isPointBlockedByObstacles(fx, fy, radius, obstacles)
    ) {
      return ang;
    }
  }

  // Fallback to near clearance if far probe touches another distant obstacle
  for (const off of candidateOffsets) {
    const ang = desiredAngle + off;
    const nx = x + Math.cos(ang) * probeNear;
    const ny = y + Math.sin(ang) * probeNear;
    if (!isPointBlockedByObstacles(nx, ny, radius, obstacles)) {
      return ang;
    }
  }

  return desiredAngle + (Math.PI * 0.55) * s;
}

/**
 * Finds an unobstructed tactical flank coordinate around the player if an off-screen
 * regular mission enemy gets stranded beyond loaded map chunks.
 */
export function findRelocationNearPlayer(
  playerX: number,
  playerY: number,
  baseAngle: number,
  radius: number,
  obstacles: ObstacleRect[],
  ringDistance = 680
): { x: number; y: number } {
  for (let i = 0; i < 12; i++) {
    const ang = baseAngle + (i * Math.PI * 2) / 12;
    const cx = playerX + Math.cos(ang) * ringDistance;
    const cy = playerY + Math.sin(ang) * ringDistance;
    if (!isPointBlockedByObstacles(cx, cy, radius + 12, obstacles)) {
      return { x: Math.round(cx), y: Math.round(cy) };
    }
  }
  return {
    x: Math.round(playerX + Math.cos(baseAngle) * ringDistance),
    y: Math.round(playerY + Math.sin(baseAngle) * ringDistance),
  };
}
