import { buildCampaignStageConfig } from './campaign';
import { StageConfig } from '../types/game';

export function getStageConfig(stageNumber: number): StageConfig {
  return buildCampaignStageConfig(stageNumber);
}
