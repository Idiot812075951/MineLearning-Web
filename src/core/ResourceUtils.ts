import { GAME_CONFIG } from '../config/gameConfig';
import type { CargoState, OreTypeId, SimulationState, Vector2 } from './types';

export const ORE_TYPE_IDS: readonly OreTypeId[] = ['common', 'hard', 'crystal'];

export const createEmptyCargo = (): CargoState => ({ common: 0, hard: 0, crystal: 0 });

export const cargoTotal = (cargo: CargoState): number =>
  cargo.common + cargo.hard + cargo.crystal;

export const addCargo = (cargo: CargoState, oreType: OreTypeId, amount: number): void => {
  cargo[oreType] += amount;
};

export const removeCargo = (cargo: CargoState, oreType: OreTypeId, amount: number): boolean => {
  if (amount < 0 || cargo[oreType] < amount) return false;
  cargo[oreType] -= amount;
  return true;
};

export const distance = (a: Vector2, b: Vector2): number => Math.hypot(a.x - b.x, a.y - b.y);

export const moveTowards = (current: Vector2, target: Vector2, maxDistance: number): Vector2 => {
  const separation = distance(current, target);
  if (separation <= maxDistance || separation === 0) return { ...target };
  const ratio = maxDistance / separation;
  return {
    x: current.x + (target.x - current.x) * ratio,
    y: current.y + (target.y - current.y) * ratio,
  };
};

export const getOreConfig = (oreType: OreTypeId) => GAME_CONFIG.oreTypes[oreType];

export const currentRawResourceTotal = (state: SimulationState): number => {
  const deposits = state.deposits.reduce(
    (sum, deposit) => sum + (deposit.health > 0 ? deposit.dropAmount : 0),
    0,
  );
  const loose = state.looseResources.reduce((sum, resource) => sum + resource.amount, 0);
  const robots = state.robots.reduce((sum, robot) => sum + cargoTotal(robot.cargo), 0);
  const player = state.player === null ? 0 : cargoTotal(state.player.cargo);
  const warehouse = cargoTotal(state.warehouse.inventory);
  const processor = state.processor.activeOreType === null ? 0 : 1;
  return deposits + loose + robots + player + warehouse + processor;
};

export const getResourceLedgerTotal = (state: SimulationState): number =>
  currentRawResourceTotal(state) + state.statistics.totalResourcesProcessed;
