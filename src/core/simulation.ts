import { GAME_CONFIG } from '../config/gameConfig';
import { applyDamageToDeposit, releaseInvalidResourceReservations } from './FieldResourceSystem';
import { purchasePlayerUpgrade, purchaseRobot, type PlayerUpgradeId } from './EconomySystem';
import { createPlayer, setPlayerInput, updatePlayer } from './PlayerCharacter';
import { updateProcessor } from './ProcessorSystem';
import { createEmptyCargo, getResourceLedgerTotal } from './ResourceUtils';
import { createRobot, releaseRobotTarget, updateRobots } from './RobotSystem';
import { startStage, updateStage } from './StageManager';
import { updateStatusEffects } from './StatusEffectSystem';
import { purchaseTech, type TransactionResult } from './TechTreeSystem';
import type { PlayerInputState, RobotType, SimulationState } from './types';

export const createInitialState = (): SimulationState => {
  const state: SimulationState = {
    paused: false,
    elapsedSeconds: 0,
    currency: 0,
    stage: {
      level: GAME_CONFIG.stage.initialLevel,
      type: 'normal',
      status: 'active',
      result: 'none',
      settlementRemainingSeconds: 0,
      bossTimeRemainingSeconds: 0,
      bossBonusAwarded: false,
      initialDepositCount: 0,
    },
    deposits: [],
    looseResources: [],
    robots: GAME_CONFIG.robots.initialTypes.map((type, index) => createRobot(
      type,
      index + 1,
      {
        x: GAME_CONFIG.robots.spawn.x,
        y: GAME_CONFIG.robots.spawn.y + index * GAME_CONFIG.robots.spawnSpacing,
      },
    )),
    warehouse: {
      position: { ...GAME_CONFIG.warehouse.position },
      unloadPoint: { ...GAME_CONFIG.warehouse.unloadPoint },
      inventory: createEmptyCargo(),
    },
    processor: {
      position: { ...GAME_CONFIG.processor.position },
      status: 'waiting-input',
      manuallyStopped: false,
      activeOreType: null,
      progressSeconds: 0,
      completedCount: 0,
      lastEarnedCurrency: 0,
    },
    player: createPlayer(),
    tech: { levels: {} },
    statistics: {
      totalResourcesGenerated: 0,
      totalResourcesMined: 0,
      totalResourcesTransported: 0,
      totalResourcesProcessed: 0,
      totalCurrencyEarned: 0,
      totalCurrencySpent: 0,
      stagesCleared: 0,
    },
    nextEntityId: 1,
  };
  startStage(state, GAME_CONFIG.stage.initialLevel);
  return state;
};

const updateFixedStep = (state: SimulationState, seconds: number): void => {
  state.elapsedSeconds += seconds;
  releaseInvalidResourceReservations(state);
  updateStatusEffects(state, seconds);
  updatePlayer(state, seconds);
  updateRobots(state, seconds);
  updateProcessor(state, seconds);
  updateStage(state, seconds);
};

export class GameSimulation {
  readonly state: SimulationState;
  private accumulatorSeconds = 0;

  constructor(state: SimulationState = createInitialState()) {
    this.state = state;
  }

  advance(simulatedSeconds: number): void {
    if (!Number.isFinite(simulatedSeconds) || simulatedSeconds < 0) {
      throw new RangeError('simulatedSeconds must be a finite non-negative number');
    }
    if (this.state.paused) return;
    this.accumulatorSeconds += simulatedSeconds;
    const step = GAME_CONFIG.timing.fixedStepSeconds;
    const steps = Math.floor((this.accumulatorSeconds + step * 1e-9) / step);
    for (let index = 0; index < steps; index += 1) {
      updateFixedStep(this.state, step);
    }
    this.accumulatorSeconds -= steps * step;
    if (Math.abs(this.accumulatorSeconds) < step * 1e-9) this.accumulatorSeconds = 0;
  }

  setPaused(paused: boolean): void {
    this.state.paused = paused;
  }

  startStage(level: number): void {
    startStage(this.state, level);
  }

  damageDeposit(depositId: string, damage: number): number {
    return applyDamageToDeposit(this.state, depositId, damage);
  }

  pauseRobot(robotId: string): boolean {
    const robot = this.state.robots.find((candidate) => candidate.id === robotId);
    if (robot === undefined) return false;
    releaseRobotTarget(this.state, robot);
    robot.paused = true;
    robot.status = 'idle';
    return true;
  }

  resumeRobot(robotId: string): boolean {
    const robot = this.state.robots.find((candidate) => candidate.id === robotId);
    if (robot === undefined) return false;
    robot.paused = false;
    robot.status = 'searching';
    return true;
  }

  stopProcessor(): void {
    this.state.processor.manuallyStopped = true;
    this.state.processor.status = 'stopped';
  }

  resumeProcessor(): void {
    this.state.processor.manuallyStopped = false;
  }

  setPlayerInput(input: PlayerInputState): void {
    if (this.state.player !== null) setPlayerInput(this.state.player, input);
  }

  purchaseRobot(type: RobotType): TransactionResult {
    return purchaseRobot(this.state, type);
  }

  purchasePlayerUpgrade(upgrade: PlayerUpgradeId): TransactionResult {
    return purchasePlayerUpgrade(this.state, upgrade);
  }

  purchaseTech(techId: string): TransactionResult {
    return purchaseTech(this.state, techId);
  }

  addRobotForTesting(type: RobotType): void {
    const sequence = this.state.robots.filter((robot) => robot.type === type).length + 1;
    this.state.robots.push(createRobot(type, sequence, GAME_CONFIG.robots.spawn));
  }

  resourceLedgerTotal(): number {
    return getResourceLedgerTotal(this.state);
  }
}
