import { GAME_CONFIG } from '../config/gameConfig';
import { cargoTotal, getOreConfig, ORE_TYPE_IDS } from './ResourceUtils';
import type { DepositKind, OreDepositState, OreTypeId, SimulationState, StageType } from './types';

const isBossLevel = (level: number): boolean => level % GAME_CONFIG.stage.bossEveryLevels === 0;

const createDeposit = (
  state: SimulationState,
  kind: DepositKind,
  position: { x: number; y: number },
  index: number,
): OreDepositState => {
  if (kind === 'boss') {
    const tier = Math.max(1, Math.floor(state.stage.level / GAME_CONFIG.stage.bossEveryLevels));
    const maxHealth = GAME_CONFIG.boss.baseHealth + (tier - 1) * GAME_CONFIG.boss.healthPerBossTier;
    return {
      id: `stage-${state.stage.level}-boss`,
      kind,
      dropType: GAME_CONFIG.boss.dropType,
      displayName: GAME_CONFIG.boss.displayName,
      position: { ...position },
      health: maxHealth,
      maxHealth,
      dropAmount: GAME_CONFIG.boss.dropAmount,
      reservedByUnitId: null,
      effects: { fireRemainingSeconds: 0, fireTickAccumulatorSeconds: 0, iceRemainingSeconds: 0 },
      damageTakenTotal: 0,
    };
  }
  const config = getOreConfig(kind);
  return {
    id: `stage-${state.stage.level}-ore-${index}`,
    kind,
    dropType: kind,
    displayName: config.displayName,
    position: { ...position },
    health: config.maxHealth,
    maxHealth: config.maxHealth,
    dropAmount: config.dropAmount,
    reservedByUnitId: null,
    effects: { fireRemainingSeconds: 0, fireTickAccumulatorSeconds: 0, iceRemainingSeconds: 0 },
    damageTakenTotal: 0,
  };
};

const eligibleOreTypes = (level: number): OreTypeId[] =>
  ORE_TYPE_IDS.filter((oreType) => getOreConfig(oreType).minimumLevel <= level);

const generateDeposits = (state: SimulationState, level: number, type: StageType): OreDepositState[] => {
  if (type === 'boss') return [createDeposit(state, 'boss', GAME_CONFIG.boss.position, 0)];
  const count = Math.min(
    GAME_CONFIG.stage.maxOreCount,
    GAME_CONFIG.stage.normalBaseOreCount
      + Math.floor((level - 1) / GAME_CONFIG.stage.extraOreEveryLevels),
  );
  const eligible = eligibleOreTypes(level);
  const deposits: OreDepositState[] = [];
  for (let index = 0; index < count; index += 1) {
    const position = GAME_CONFIG.stage.positions[index % GAME_CONFIG.stage.positions.length];
    const oreType = eligible[(index + level - 1) % eligible.length];
    if (position === undefined || oreType === undefined) continue;
    deposits.push(createDeposit(state, oreType, position, index));
  }
  return deposits;
};

const clearUnitTargetsForNewStage = (state: SimulationState): void => {
  for (const robot of state.robots) {
    robot.targetKind = null;
    robot.targetId = null;
    robot.actionProgressSeconds = 0;
    robot.status = robot.type === 'engineer' ? 'guarding' : 'searching';
    robot.position = {
      x: GAME_CONFIG.robots.spawn.x,
      y: GAME_CONFIG.robots.spawn.y + state.robots.indexOf(robot) * GAME_CONFIG.robots.spawnSpacing,
    };
  }
  if (state.player !== null) {
    state.player.targetDepositId = null;
    state.player.position = { ...GAME_CONFIG.player.start };
    state.player.actionProgressSeconds = 0;
  }
};

export const startStage = (state: SimulationState, level: number): void => {
  state.stage.level = Math.max(GAME_CONFIG.stage.initialLevel, level);
  state.stage.type = isBossLevel(state.stage.level) ? 'boss' : 'normal';
  state.stage.status = 'active';
  state.stage.result = 'none';
  state.stage.settlementRemainingSeconds = 0;
  state.stage.bossTimeRemainingSeconds = state.stage.type === 'boss'
    ? GAME_CONFIG.boss.timeLimitSeconds
    : 0;
  state.stage.bossBonusAwarded = false;
  state.looseResources = [];
  state.deposits = generateDeposits(state, state.stage.level, state.stage.type);
  state.stage.initialDepositCount = state.deposits.length;
  state.statistics.totalResourcesGenerated += state.deposits.reduce(
    (sum, deposit) => sum + deposit.dropAmount,
    0,
  );
  clearUnitTargetsForNewStage(state);
};

const allFieldResourcesReturned = (state: SimulationState): boolean =>
  state.looseResources.length === 0
  && state.robots.every((robot) => cargoTotal(robot.cargo) === 0)
  && (state.player === null || cargoTotal(state.player.cargo) === 0);

const beginSettlement = (state: SimulationState, success: boolean): void => {
  state.stage.status = success ? 'success-settlement' : 'failure-settlement';
  state.stage.result = success
    ? state.stage.type === 'boss' ? 'boss-success' : 'success'
    : 'boss-failure';
  state.stage.settlementRemainingSeconds = GAME_CONFIG.timing.stageSettlementSeconds;
  for (const deposit of state.deposits) deposit.reservedByUnitId = null;
  for (const resource of state.looseResources) resource.reservedByUnitId = null;
  for (const robot of state.robots) {
    robot.targetKind = null;
    robot.targetId = null;
    robot.status = 'idle';
  }
};

export const updateStage = (state: SimulationState, seconds: number): void => {
  if (state.stage.status !== 'active') {
    state.stage.settlementRemainingSeconds = Math.max(
      0,
      state.stage.settlementRemainingSeconds - seconds,
    );
    if (state.stage.settlementRemainingSeconds <= 0) {
      const nextLevel = state.stage.status === 'failure-settlement'
        ? Math.max(GAME_CONFIG.stage.initialLevel, state.stage.level - 1)
        : state.stage.level + 1;
      if (state.stage.status === 'success-settlement') state.statistics.stagesCleared += 1;
      startStage(state, nextLevel);
    }
    return;
  }

  const aliveDeposits = state.deposits.filter((deposit) => deposit.health > 0);
  if (state.stage.type === 'boss') {
    const bossAlive = aliveDeposits.length > 0;
    if (bossAlive) {
      state.stage.bossTimeRemainingSeconds = Math.max(0, state.stage.bossTimeRemainingSeconds - seconds);
      if (state.stage.bossTimeRemainingSeconds <= 0) {
        beginSettlement(state, false);
        return;
      }
    } else if (!state.stage.bossBonusAwarded) {
      state.currency += GAME_CONFIG.boss.bonusCurrency;
      state.statistics.totalCurrencyEarned += GAME_CONFIG.boss.bonusCurrency;
      state.stage.bossBonusAwarded = true;
    }
  }

  if (aliveDeposits.length === 0 && allFieldResourcesReturned(state)) beginSettlement(state, true);
};

export const getStageProgress = (state: SimulationState): number => {
  const totalHealth = state.deposits.reduce((sum, deposit) => sum + deposit.maxHealth, 0);
  const remainingHealth = state.deposits.reduce((sum, deposit) => sum + deposit.health, 0);
  if (totalHealth <= 0) return 1;
  return Math.min(1, Math.max(0, 1 - remainingHealth / totalHealth));
};
