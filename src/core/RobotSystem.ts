import { GAME_CONFIG } from '../config/gameConfig';
import { applyDamageToDeposit } from './FieldResourceSystem';
import {
  addCargo,
  cargoTotal,
  createEmptyCargo,
  distance,
  moveTowards,
  ORE_TYPE_IDS,
} from './ResourceUtils';
import type {
  LooseResourceState,
  OreDepositState,
  RobotState,
  RobotStatus,
  RobotType,
  SimulationState,
  Vector2,
} from './types';
import { applyFireEffect, applyIceEffect } from './StatusEffectSystem';
import { getTechLevel } from './TechTreeSystem';

export const getRobotConfig = (type: RobotType) => GAME_CONFIG.robots[type];

export const createRobot = (
  type: RobotType,
  sequence: number,
  position: Vector2,
): RobotState => {
  const config = getRobotConfig(type);
  return {
    id: `${config.displayName}-${String(sequence).padStart(2, '0')}`,
    type,
    displayName: config.displayName,
    position: { ...position },
    status: type === 'engineer' ? 'guarding' : 'searching',
    paused: false,
    cargo: createEmptyCargo(),
    capacity: config.capacity,
    moveSpeed: config.moveSpeed,
    damage: config.damage,
    attackIntervalSeconds: config.attackIntervalSeconds,
    attackRange: config.attackRange,
    targetKind: null,
    targetId: null,
    actionProgressSeconds: 0,
    minedResourceTotal: 0,
    transportedResourceTotal: 0,
    attackEventCount: 0,
  };
};

const setStatus = (robot: RobotState, status: RobotStatus): void => {
  robot.status = status;
  robot.actionProgressSeconds = 0;
};

export const releaseRobotTarget = (state: SimulationState, robot: RobotState): void => {
  if (robot.targetKind === 'deposit') {
    const deposit = state.deposits.find((candidate) => candidate.id === robot.targetId);
    if (deposit?.reservedByUnitId === robot.id) deposit.reservedByUnitId = null;
  }
  if (robot.targetKind === 'loose-resource') {
    const resource = state.looseResources.find((candidate) => candidate.id === robot.targetId);
    if (resource?.reservedByUnitId === robot.id) resource.reservedByUnitId = null;
  }
  robot.targetKind = null;
  robot.targetId = null;
};

const nearestDeposit = (state: SimulationState, robot: RobotState): OreDepositState | undefined => {
  let nearest: OreDepositState | undefined;
  let nearestDistance = Number.POSITIVE_INFINITY;
  for (const deposit of state.deposits) {
    if (deposit.health <= 0 || deposit.reservedByUnitId !== null) continue;
    const candidateDistance = distance(robot.position, deposit.position);
    if (candidateDistance < nearestDistance) {
      nearest = deposit;
      nearestDistance = candidateDistance;
    }
  }
  return nearest;
};

const nearestLooseResource = (
  state: SimulationState,
  robot: RobotState,
): LooseResourceState | undefined => {
  let nearest: LooseResourceState | undefined;
  let nearestDistance = Number.POSITIVE_INFINITY;
  for (const resource of state.looseResources) {
    if (resource.amount <= 0 || resource.reservedByUnitId !== null) continue;
    const candidateDistance = distance(robot.position, resource.position);
    if (candidateDistance < nearestDistance) {
      nearest = resource;
      nearestDistance = candidateDistance;
    }
  }
  return nearest;
};

const assignDeposit = (robot: RobotState, deposit: OreDepositState): void => {
  deposit.reservedByUnitId = robot.id;
  robot.targetKind = 'deposit';
  robot.targetId = deposit.id;
  setStatus(robot, 'moving-to-target');
};

const assignLooseResource = (robot: RobotState, resource: LooseResourceState): void => {
  resource.reservedByUnitId = robot.id;
  robot.targetKind = 'loose-resource';
  robot.targetId = resource.id;
  setStatus(robot, 'moving-to-target');
};

const canMine = (robot: RobotState): boolean => robot.damage > 0 && robot.type !== 'hauler';
const canTransport = (robot: RobotState): boolean => robot.capacity > 0;

const searchForWork = (state: SimulationState, robot: RobotState): void => {
  if (cargoTotal(robot.cargo) >= robot.capacity && robot.capacity > 0) {
    setStatus(robot, 'returning');
    return;
  }
  if (canMine(robot)) {
    const deposit = nearestDeposit(state, robot);
    if (deposit !== undefined) {
      assignDeposit(robot, deposit);
      return;
    }
  }
  if (canTransport(robot) && cargoTotal(robot.cargo) < robot.capacity) {
    const resource = nearestLooseResource(state, robot);
    if (resource !== undefined) {
      assignLooseResource(robot, resource);
      return;
    }
  }
  if (cargoTotal(robot.cargo) > 0) {
    setStatus(robot, 'returning');
    return;
  }
  setStatus(robot, 'idle');
};

const updateMoving = (state: SimulationState, robot: RobotState, seconds: number): void => {
  if (robot.targetKind === 'deposit') {
    const deposit = state.deposits.find((candidate) => candidate.id === robot.targetId);
    if (deposit === undefined || deposit.health <= 0 || deposit.reservedByUnitId !== robot.id) {
      releaseRobotTarget(state, robot);
      setStatus(robot, 'searching');
      return;
    }
    const range = robot.type === 'ranger' || robot.type === 'blaster'
      ? robot.attackRange
      : getRobotConfig(robot.type).miningRange;
    if (distance(robot.position, deposit.position) <= range) {
      setStatus(robot, robot.type === 'ranger' || robot.type === 'blaster' ? 'attacking' : 'mining');
      return;
    }
    robot.position = moveTowards(robot.position, deposit.position, robot.moveSpeed * seconds);
    return;
  }
  if (robot.targetKind === 'loose-resource') {
    const resource = state.looseResources.find((candidate) => candidate.id === robot.targetId);
    if (resource === undefined || resource.amount <= 0 || resource.reservedByUnitId !== robot.id) {
      releaseRobotTarget(state, robot);
      setStatus(robot, 'searching');
      return;
    }
    if (distance(robot.position, resource.position) <= GAME_CONFIG.looseResource.pickupRange) {
      setStatus(robot, 'collecting');
      return;
    }
    robot.position = moveTowards(robot.position, resource.position, robot.moveSpeed * seconds);
    return;
  }
  setStatus(robot, 'searching');
};

const updateMining = (state: SimulationState, robot: RobotState, seconds: number): void => {
  const deposit = state.deposits.find((candidate) => candidate.id === robot.targetId);
  if (deposit === undefined || deposit.health <= 0 || deposit.reservedByUnitId !== robot.id) {
    releaseRobotTarget(state, robot);
    setStatus(robot, 'searching');
    return;
  }
  robot.actionProgressSeconds += seconds;
  if (robot.actionProgressSeconds + Number.EPSILON < robot.attackIntervalSeconds) return;
  robot.actionProgressSeconds -= robot.attackIntervalSeconds;
  const healthBefore = deposit.health;
  applyDamageToDeposit(state, deposit.id, robot.damage);
  robot.attackEventCount += 1;
  if (robot.type === 'ranger') {
    if (getTechLevel(state, 'unlock-fire') > 0) applyFireEffect(state, deposit.id);
    if (getTechLevel(state, 'unlock-ice') > 0) applyIceEffect(state, deposit.id);
  }
  if (robot.type === 'blaster') {
    const config = GAME_CONFIG.robots.blaster;
    const hitIds = new Set<string>([deposit.id]);
    for (const nearby of state.deposits) {
      if (
        nearby.health > 0
        && !hitIds.has(nearby.id)
        && distance(deposit.position, nearby.position) <= config.blastRadius
      ) {
        hitIds.add(nearby.id);
        applyDamageToDeposit(state, nearby.id, config.splashDamage);
      }
    }
  }
  if (healthBefore > 0 && deposit.health <= 0) robot.minedResourceTotal += deposit.dropAmount;
};

const updateCollecting = (state: SimulationState, robot: RobotState): void => {
  const resource = state.looseResources.find((candidate) => candidate.id === robot.targetId);
  if (resource === undefined || resource.amount <= 0 || resource.reservedByUnitId !== robot.id) {
    releaseRobotTarget(state, robot);
    setStatus(robot, 'searching');
    return;
  }
  const freeCapacity = Math.max(0, robot.capacity - cargoTotal(robot.cargo));
  const pickedUp = Math.min(freeCapacity, resource.amount);
  addCargo(robot.cargo, resource.oreType, pickedUp);
  resource.amount -= pickedUp;
  if (resource.amount <= 0) {
    state.looseResources = state.looseResources.filter((candidate) => candidate.id !== resource.id);
  } else {
    resource.reservedByUnitId = null;
  }
  releaseRobotTarget(state, robot);
  setStatus(robot, cargoTotal(robot.cargo) >= robot.capacity ? 'returning' : 'searching');
};

const updateReturning = (state: SimulationState, robot: RobotState, seconds: number): void => {
  robot.position = moveTowards(robot.position, state.warehouse.unloadPoint, robot.moveSpeed * seconds);
  if (distance(robot.position, state.warehouse.unloadPoint) <= GAME_CONFIG.warehouse.unloadRange) {
    setStatus(robot, 'unloading');
  }
};

const updateUnloading = (state: SimulationState, robot: RobotState, seconds: number): void => {
  if (distance(robot.position, state.warehouse.unloadPoint) > GAME_CONFIG.warehouse.unloadRange) {
    setStatus(robot, 'returning');
    return;
  }
  robot.actionProgressSeconds += seconds;
  if (robot.actionProgressSeconds + Number.EPSILON < GAME_CONFIG.timing.unloadingSeconds) return;
  const transported = cargoTotal(robot.cargo);
  for (const oreType of ORE_TYPE_IDS) {
    state.warehouse.inventory[oreType] += robot.cargo[oreType];
    robot.cargo[oreType] = 0;
  }
  robot.transportedResourceTotal += transported;
  state.statistics.totalResourcesTransported += transported;
  setStatus(robot, 'searching');
};

export const updateRobots = (state: SimulationState, seconds: number): void => {
  if (state.stage.status !== 'active') return;
  for (const robot of state.robots) {
    if (robot.paused) continue;
    if (robot.type === 'engineer') {
      robot.status = 'guarding';
      robot.position = moveTowards(robot.position, state.processor.position, robot.moveSpeed * seconds);
      continue;
    }
    switch (robot.status) {
      case 'searching':
      case 'idle':
        searchForWork(state, robot);
        break;
      case 'moving-to-target':
        updateMoving(state, robot, seconds);
        break;
      case 'mining':
      case 'attacking':
        updateMining(state, robot, seconds);
        break;
      case 'collecting':
        updateCollecting(state, robot);
        break;
      case 'returning':
        updateReturning(state, robot, seconds);
        break;
      case 'unloading':
        updateUnloading(state, robot, seconds);
        break;
      case 'guarding':
        break;
    }
  }
};
