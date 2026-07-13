import { GAME_CONFIG } from '../config/gameConfig';
import { createRobot, getRobotConfig } from './RobotSystem';
import { applyPurchasedTechToRobot, getTechLevel, type TransactionResult } from './TechTreeSystem';
import type { PlayerUpgradeLevels, RobotType, SimulationState } from './types';

export type PlayerUpgradeId = keyof PlayerUpgradeLevels;

const robotUnlockTech = (type: RobotType): string | null => {
  if (type === 'ranger') return 'unlock-ranger';
  if (type === 'blaster') return 'unlock-blaster';
  if (type === 'engineer') return 'unlock-engineer';
  return null;
};

export const isRobotUnlocked = (state: SimulationState, type: RobotType): boolean => {
  const requiredTech = robotUnlockTech(type);
  return requiredTech === null || getTechLevel(state, requiredTech) > 0;
};

export const getRobotPrice = (state: SimulationState, type: RobotType): number => {
  const config = getRobotConfig(type);
  const owned = state.robots.filter((robot) => robot.type === type).length;
  return Math.ceil(config.basePrice * config.priceGrowth ** owned);
};

export const purchaseRobot = (state: SimulationState, type: RobotType): TransactionResult => {
  if (!isRobotUnlocked(state, type)) return { success: false, reason: 'locked', missingCurrency: 0 };
  const price = getRobotPrice(state, type);
  if (state.currency < price) {
    return { success: false, reason: 'insufficient-currency', missingCurrency: price - state.currency };
  }
  state.currency -= price;
  state.statistics.totalCurrencySpent += price;
  const sequence = state.robots.filter((robot) => robot.type === type).length + 1;
  const robot = createRobot(type, sequence, {
    x: GAME_CONFIG.robots.spawn.x,
    y: GAME_CONFIG.robots.spawn.y + state.robots.length * GAME_CONFIG.robots.spawnSpacing,
  });
  applyPurchasedTechToRobot(state, robot);
  state.robots.push(robot);
  return { success: true, reason: 'ok', missingCurrency: 0 };
};

export const getPlayerUpgradePrice = (state: SimulationState, upgrade: PlayerUpgradeId): number => {
  if (state.player === null) return Number.POSITIVE_INFINITY;
  const base = GAME_CONFIG.player.upgradeBasePrices[upgrade];
  return Math.ceil(base * GAME_CONFIG.player.upgradePriceGrowth ** state.player.upgrades[upgrade]);
};

export const purchasePlayerUpgrade = (
  state: SimulationState,
  upgrade: PlayerUpgradeId,
): TransactionResult => {
  const player = state.player;
  if (player === null) return { success: false, reason: 'missing-player', missingCurrency: 0 };
  const price = getPlayerUpgradePrice(state, upgrade);
  if (state.currency < price) {
    return { success: false, reason: 'insufficient-currency', missingCurrency: price - state.currency };
  }
  state.currency -= price;
  state.statistics.totalCurrencySpent += price;
  player.upgrades[upgrade] += 1;
  if (upgrade === 'damage') player.damage += GAME_CONFIG.player.upgradeEffects.damage;
  if (upgrade === 'speed') player.moveSpeed += GAME_CONFIG.player.upgradeEffects.speed;
  if (upgrade === 'capacity') player.capacity += GAME_CONFIG.player.upgradeEffects.capacity;
  return { success: true, reason: 'ok', missingCurrency: 0 };
};
