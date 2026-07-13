import { GAME_CONFIG } from '../config/gameConfig';
import type { LooseResourceState, OreDepositState, SimulationState, Vector2 } from './types';

const spawnLooseResource = (
  state: SimulationState,
  deposit: OreDepositState,
): LooseResourceState => {
  const offsetIndex = state.nextEntityId % 4;
  const angle = offsetIndex * Math.PI / 2;
  const position: Vector2 = {
    x: deposit.position.x + Math.cos(angle) * GAME_CONFIG.looseResource.scatterRadius,
    y: deposit.position.y + Math.sin(angle) * GAME_CONFIG.looseResource.scatterRadius,
  };
  const resource: LooseResourceState = {
    id: `loose-${state.nextEntityId}`,
    oreType: deposit.dropType,
    position,
    amount: deposit.dropAmount,
    reservedByUnitId: null,
  };
  state.nextEntityId += 1;
  state.looseResources.push(resource);
  state.statistics.totalResourcesMined += deposit.dropAmount;
  return resource;
};

export const applyDamageToDeposit = (
  state: SimulationState,
  depositId: string,
  rawDamage: number,
): number => {
  const deposit = state.deposits.find((candidate) => candidate.id === depositId);
  if (deposit === undefined || deposit.health <= 0 || rawDamage <= 0) return 0;
  const vulnerabilityMultiplier = deposit.effects.iceRemainingSeconds > 0
    ? 1 + GAME_CONFIG.statusEffects.iceVulnerability
    : 1;
  const appliedDamage = Math.min(deposit.health, rawDamage * vulnerabilityMultiplier);
  deposit.health -= appliedDamage;
  deposit.damageTakenTotal += appliedDamage;
  if (deposit.health <= 0) {
    deposit.health = 0;
    deposit.reservedByUnitId = null;
    spawnLooseResource(state, deposit);
  }
  return appliedDamage;
};

export const releaseInvalidResourceReservations = (state: SimulationState): void => {
  const validUnitIds = new Set(state.robots.map((robot) => robot.id));
  for (const deposit of state.deposits) {
    if (deposit.health <= 0 || (deposit.reservedByUnitId !== null && !validUnitIds.has(deposit.reservedByUnitId))) {
      deposit.reservedByUnitId = null;
    }
  }
  for (const resource of state.looseResources) {
    if (resource.amount <= 0 || (resource.reservedByUnitId !== null && !validUnitIds.has(resource.reservedByUnitId))) {
      resource.reservedByUnitId = null;
    }
  }
};
