import { GAME_CONFIG } from '../config/gameConfig';
import { applyDamageToDeposit } from './FieldResourceSystem';
import { addCargo, cargoTotal, createEmptyCargo, distance, ORE_TYPE_IDS } from './ResourceUtils';
import type { PlayerInputState, PlayerState, SimulationState } from './types';

export const createPlayer = (): PlayerState => ({
  position: { ...GAME_CONFIG.player.start },
  cargo: createEmptyCargo(),
  damage: GAME_CONFIG.player.baseDamage,
  attackIntervalSeconds: GAME_CONFIG.player.baseAttackIntervalSeconds,
  moveSpeed: GAME_CONFIG.player.baseMoveSpeed,
  capacity: GAME_CONFIG.player.baseCapacity,
  actionProgressSeconds: 0,
  upgrades: { damage: 0, speed: 0, capacity: 0 },
  targetDepositId: null,
  input: { moveX: 0, moveY: 0, mining: false },
});

export const setPlayerInput = (player: PlayerState, input: PlayerInputState): void => {
  player.input = {
    moveX: Math.max(-1, Math.min(1, input.moveX)),
    moveY: Math.max(-1, Math.min(1, input.moveY)),
    mining: input.mining,
  };
};

const movePlayer = (player: PlayerState, seconds: number): void => {
  const magnitude = Math.hypot(player.input.moveX, player.input.moveY);
  if (magnitude <= 0) return;
  const distanceToMove = player.moveSpeed * seconds;
  player.position.x += player.input.moveX / magnitude * distanceToMove;
  player.position.y += player.input.moveY / magnitude * distanceToMove;
  player.position.x = Math.max(GAME_CONFIG.player.radius, Math.min(
    GAME_CONFIG.world.width - GAME_CONFIG.player.radius,
    player.position.x,
  ));
  player.position.y = Math.max(GAME_CONFIG.player.radius, Math.min(
    GAME_CONFIG.world.height - GAME_CONFIG.player.radius,
    player.position.y,
  ));
};

const mineNearbyDeposit = (state: SimulationState, player: PlayerState, seconds: number): void => {
  if (!player.input.mining) {
    player.actionProgressSeconds = 0;
    player.targetDepositId = null;
    return;
  }
  const target = state.deposits
    .filter((deposit) => deposit.health > 0 && distance(player.position, deposit.position) <= GAME_CONFIG.player.miningRange)
    .sort((a, b) => distance(player.position, a.position) - distance(player.position, b.position))[0];
  if (target === undefined) {
    player.targetDepositId = null;
    return;
  }
  player.targetDepositId = target.id;
  player.actionProgressSeconds += seconds;
  if (player.actionProgressSeconds + Number.EPSILON < player.attackIntervalSeconds) return;
  player.actionProgressSeconds -= player.attackIntervalSeconds;
  applyDamageToDeposit(state, target.id, player.damage);
};

const pickUpNearbyResource = (state: SimulationState, player: PlayerState): void => {
  const freeCapacity = player.capacity - cargoTotal(player.cargo);
  if (freeCapacity <= 0) return;
  const resource = state.looseResources.find(
    (candidate) => candidate.amount > 0
      && candidate.reservedByUnitId === null
      && distance(player.position, candidate.position) <= GAME_CONFIG.player.pickupRange,
  );
  if (resource === undefined) return;
  const amount = Math.min(freeCapacity, resource.amount);
  addCargo(player.cargo, resource.oreType, amount);
  resource.amount -= amount;
  if (resource.amount <= 0) {
    state.looseResources = state.looseResources.filter((candidate) => candidate.id !== resource.id);
  }
};

const unloadAtWarehouse = (state: SimulationState, player: PlayerState): void => {
  if (cargoTotal(player.cargo) <= 0) return;
  if (distance(player.position, state.warehouse.unloadPoint) > GAME_CONFIG.warehouse.unloadRange) return;
  const amount = cargoTotal(player.cargo);
  for (const oreType of ORE_TYPE_IDS) {
    state.warehouse.inventory[oreType] += player.cargo[oreType];
    player.cargo[oreType] = 0;
  }
  state.statistics.totalResourcesTransported += amount;
};

export const updatePlayer = (state: SimulationState, seconds: number): void => {
  const player = state.player;
  if (player === null || state.stage.status !== 'active') return;
  movePlayer(player, seconds);
  mineNearbyDeposit(state, player, seconds);
  pickUpNearbyResource(state, player);
  unloadAtWarehouse(state, player);
};
