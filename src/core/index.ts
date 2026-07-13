export { applyDamageToDeposit } from './FieldResourceSystem';
export {
  getPlayerUpgradePrice,
  getRobotPrice,
  isRobotUnlocked,
  purchasePlayerUpgrade,
  purchaseRobot,
} from './EconomySystem';
export type { PlayerUpgradeId } from './EconomySystem';
export { createPlayer, setPlayerInput } from './PlayerCharacter';
export { getEngineerProcessorBonus, getProcessorProgress } from './ProcessorSystem';
export {
  cargoTotal,
  createEmptyCargo,
  getOreConfig,
  getResourceLedgerTotal,
  ORE_TYPE_IDS,
} from './ResourceUtils';
export { createRobot, getRobotConfig } from './RobotSystem';
export { getStageProgress, startStage } from './StageManager';
export { applyFireEffect, applyIceEffect } from './StatusEffectSystem';
export {
  getTechEffectMultiplier,
  getTechLevel,
  getTechNode,
  getTechPrice,
  hasTechPrerequisite,
  purchaseTech,
} from './TechTreeSystem';
export type { TransactionReason, TransactionResult } from './TechTreeSystem';
export { GameSimulation, createInitialState } from './simulation';
export type {
  CargoState,
  DepositKind,
  LooseResourceState,
  OreDepositState,
  OreTypeId,
  PlayerInputState,
  PlayerUpgradeLevels,
  PlayerState,
  ProcessorState,
  ProcessorStatus,
  RobotState,
  RobotStatus,
  RobotType,
  SimulationState,
  StageResult,
  StageState,
  StageStatus,
  StageType,
  StatisticsState,
  TechState,
  UnitTargetKind,
  Vector2,
  WarehouseState,
} from './types';
