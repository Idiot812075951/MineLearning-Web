import { GAME_CONFIG } from '../config/gameConfig';
import { getOreConfig, ORE_TYPE_IDS } from './ResourceUtils';
import { getTechEffectMultiplier } from './TechTreeSystem';
import type { OreTypeId, SimulationState } from './types';

export const getEngineerProcessorBonus = (state: SimulationState): number => {
  const engineerCount = state.robots.filter((robot) => robot.type === 'engineer' && !robot.paused).length;
  return Math.min(
    GAME_CONFIG.engineer.maxProcessorSpeedBonus,
    engineerCount * GAME_CONFIG.robots.engineer.processorSpeedBonus,
  );
};

const chooseInput = (state: SimulationState): OreTypeId | null =>
  ORE_TYPE_IDS.find((oreType) => state.warehouse.inventory[oreType] > 0) ?? null;

export const updateProcessor = (state: SimulationState, seconds: number): void => {
  const processor = state.processor;
  if (processor.manuallyStopped) {
    processor.status = 'stopped';
    return;
  }
  if (processor.activeOreType === null) {
    const nextType = chooseInput(state);
    if (nextType === null) {
      processor.status = 'waiting-input';
      return;
    }
    state.warehouse.inventory[nextType] -= 1;
    processor.activeOreType = nextType;
    processor.progressSeconds = 0;
  }

  processor.status = 'processing';
  processor.progressSeconds += seconds
    * getTechEffectMultiplier(state, 'processing-speed')
    * (1 + getEngineerProcessorBonus(state));
  const config = getOreConfig(processor.activeOreType);
  if (processor.progressSeconds + Number.EPSILON < config.processingSeconds) return;

  processor.progressSeconds = 0;
  const earned = Math.ceil(config.currencyValue * getTechEffectMultiplier(state, 'processing-value'));
  state.currency += earned;
  processor.lastEarnedCurrency = earned;
  processor.completedCount += 1;
  state.statistics.totalResourcesProcessed += 1;
  state.statistics.totalCurrencyEarned += earned;
  processor.activeOreType = null;
};

export const getProcessorProgress = (state: SimulationState): number => {
  if (state.processor.activeOreType === null) return 0;
  const duration = getOreConfig(state.processor.activeOreType).processingSeconds;
  return Math.min(1, state.processor.progressSeconds / duration);
};
