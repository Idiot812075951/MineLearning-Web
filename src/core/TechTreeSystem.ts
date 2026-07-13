import { GAME_CONFIG } from '../config/gameConfig';
import type { RobotState, SimulationState } from './types';

export type TransactionReason = 'ok' | 'insufficient-currency' | 'locked' | 'max-level' | 'missing-player';

export interface TransactionResult {
  success: boolean;
  reason: TransactionReason;
  missingCurrency: number;
}

export const getTechNode = (techId: string) =>
  GAME_CONFIG.tech.nodes.find((node) => node.id === techId);

export const getTechLevel = (state: SimulationState, techId: string): number =>
  state.tech.levels[techId] ?? 0;

export const getTechPrice = (state: SimulationState, techId: string): number => {
  const node = getTechNode(techId);
  if (node === undefined) return Number.POSITIVE_INFINITY;
  return Math.ceil(node.cost * GAME_CONFIG.tech.levelPriceGrowth ** getTechLevel(state, techId));
};

export const hasTechPrerequisite = (state: SimulationState, techId: string): boolean => {
  const node = getTechNode(techId);
  if (node === undefined) return false;
  return node.prerequisite === null || getTechLevel(state, node.prerequisite) > 0;
};

const applyRobotTechLevel = (robot: RobotState, techId: string, effect: number): void => {
  if (techId === 'mining-damage' && robot.damage > 0) robot.damage *= 1 + effect;
  if (techId === 'mining-speed' && robot.damage > 0) robot.attackIntervalSeconds /= 1 + effect;
  if (techId === 'transport-capacity' && robot.capacity > 0) robot.capacity = Math.ceil(robot.capacity * (1 + effect));
  if (techId === 'transport-speed' && robot.moveSpeed > 0) robot.moveSpeed *= 1 + effect;
};

export const applyPurchasedTechToRobot = (state: SimulationState, robot: RobotState): void => {
  for (const node of GAME_CONFIG.tech.nodes) {
    const level = getTechLevel(state, node.id);
    for (let applied = 0; applied < level; applied += 1) {
      applyRobotTechLevel(robot, node.id, node.effectPerLevel);
    }
  }
};

const applyTechEffect = (state: SimulationState, techId: string, effect: number): void => {
  for (const robot of state.robots) applyRobotTechLevel(robot, techId, effect);
  if (state.player === null) return;
  if (techId === 'mining-damage') state.player.damage *= 1 + effect;
  if (techId === 'mining-speed') state.player.attackIntervalSeconds /= 1 + effect;
  if (techId === 'transport-capacity') state.player.capacity = Math.ceil(state.player.capacity * (1 + effect));
  if (techId === 'transport-speed') state.player.moveSpeed *= 1 + effect;
};

export const purchaseTech = (state: SimulationState, techId: string): TransactionResult => {
  const node = getTechNode(techId);
  if (node === undefined || !hasTechPrerequisite(state, techId)) {
    return { success: false, reason: 'locked', missingCurrency: 0 };
  }
  const level = getTechLevel(state, techId);
  if (level >= node.maxLevel) return { success: false, reason: 'max-level', missingCurrency: 0 };
  const price = getTechPrice(state, techId);
  if (state.currency < price) {
    return { success: false, reason: 'insufficient-currency', missingCurrency: price - state.currency };
  }
  state.currency -= price;
  state.statistics.totalCurrencySpent += price;
  state.tech.levels[techId] = level + 1;
  applyTechEffect(state, techId, node.effectPerLevel);
  return { success: true, reason: 'ok', missingCurrency: 0 };
};

export const getTechEffectMultiplier = (state: SimulationState, techId: string): number => {
  const node = getTechNode(techId);
  if (node === undefined) return 1;
  return 1 + getTechLevel(state, techId) * node.effectPerLevel;
};
