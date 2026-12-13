import { SaveData, TutorialStepId } from '../types/game';

export const TUTORIAL_SEQUENCE: readonly TutorialStepId[] = [
  'move',
  'shoot',
  'reload',
  'auto_loot',
  'auto_door',
  'locked_ruin',
  'ability',
] as const;

export function hasCompletedTutorial(save: SaveData, stepId: TutorialStepId): boolean {
  return Boolean(save.completedTutorials?.includes(stepId));
}

export function markTutorialCompleted(save: SaveData, stepId: TutorialStepId): SaveData {
  const existing = save.completedTutorials ?? [];
  if (existing.includes(stepId)) return save;
  return {
    ...save,
    completedTutorials: [...existing, stepId],
  };
}

/**
 * Determines which contextual micro-tutorial is eligible for a given stage & situation.
 * Early levels introduce one clear mechanic at a time without blocking combat.
 */
export function isTutorialEligibleForStage(stepId: TutorialStepId, stageNumber: number): boolean {
  if (stepId === 'move' || stepId === 'shoot') return stageNumber === 1;
  if (stepId === 'reload') return stageNumber <= 2;
  if (stepId === 'auto_door' || stepId === 'auto_loot') return stageNumber <= 3;
  if (stepId === 'locked_ruin' || stepId === 'ability') return stageNumber <= 4;
  return false;
}
