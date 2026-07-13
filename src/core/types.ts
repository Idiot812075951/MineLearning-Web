export interface Vector2 {
  x: number;
  y: number;
}

export type OreTypeId = 'common' | 'hard' | 'crystal';
export type DepositKind = OreTypeId | 'boss';
export type StageType = 'normal' | 'boss';
export type StageStatus = 'active' | 'success-settlement' | 'failure-settlement';
export type StageResult = 'none' | 'success' | 'boss-success' | 'boss-failure';
export type UnitTargetKind = 'deposit' | 'loose-resource' | null;
export type RobotType = 'miner' | 'hauler' | 'ranger' | 'blaster' | 'engineer';
export type RobotStatus =
  | 'searching'
  | 'moving-to-target'
  | 'mining'
  | 'attacking'
  | 'collecting'
  | 'returning'
  | 'unloading'
  | 'guarding'
  | 'idle';
export type ProcessorStatus = 'processing' | 'waiting-input' | 'stopped';

export interface StatusEffectsState {
  fireRemainingSeconds: number;
  fireTickAccumulatorSeconds: number;
  iceRemainingSeconds: number;
}

export interface OreDepositState {
  id: string;
  kind: DepositKind;
  dropType: OreTypeId;
  displayName: string;
  position: Vector2;
  health: number;
  maxHealth: number;
  dropAmount: number;
  reservedByUnitId: string | null;
  effects: StatusEffectsState;
  damageTakenTotal: number;
}

export interface LooseResourceState {
  id: string;
  oreType: OreTypeId;
  position: Vector2;
  amount: number;
  reservedByUnitId: string | null;
}

export interface CargoState {
  common: number;
  hard: number;
  crystal: number;
}

export interface RobotState {
  id: string;
  type: RobotType;
  displayName: string;
  position: Vector2;
  status: RobotStatus;
  paused: boolean;
  cargo: CargoState;
  capacity: number;
  moveSpeed: number;
  damage: number;
  attackIntervalSeconds: number;
  attackRange: number;
  targetKind: UnitTargetKind;
  targetId: string | null;
  actionProgressSeconds: number;
  minedResourceTotal: number;
  transportedResourceTotal: number;
  attackEventCount: number;
}

export interface WarehouseState {
  position: Vector2;
  unloadPoint: Vector2;
  inventory: CargoState;
}

export interface ProcessorState {
  position: Vector2;
  status: ProcessorStatus;
  manuallyStopped: boolean;
  activeOreType: OreTypeId | null;
  progressSeconds: number;
  completedCount: number;
  lastEarnedCurrency: number;
}

export interface StageState {
  level: number;
  type: StageType;
  status: StageStatus;
  result: StageResult;
  settlementRemainingSeconds: number;
  bossTimeRemainingSeconds: number;
  bossBonusAwarded: boolean;
  initialDepositCount: number;
}

export interface StatisticsState {
  totalResourcesGenerated: number;
  totalResourcesMined: number;
  totalResourcesTransported: number;
  totalResourcesProcessed: number;
  totalCurrencyEarned: number;
  totalCurrencySpent: number;
  stagesCleared: number;
}

export interface PlayerInputState {
  moveX: number;
  moveY: number;
  mining: boolean;
}

export interface PlayerUpgradeLevels {
  damage: number;
  speed: number;
  capacity: number;
}

export interface PlayerState {
  position: Vector2;
  cargo: CargoState;
  damage: number;
  attackIntervalSeconds: number;
  moveSpeed: number;
  capacity: number;
  actionProgressSeconds: number;
  upgrades: PlayerUpgradeLevels;
  targetDepositId: string | null;
  input: PlayerInputState;
}

export interface TechState {
  levels: Record<string, number>;
}

export interface SimulationState {
  paused: boolean;
  elapsedSeconds: number;
  currency: number;
  stage: StageState;
  deposits: OreDepositState[];
  looseResources: LooseResourceState[];
  robots: RobotState[];
  warehouse: WarehouseState;
  processor: ProcessorState;
  player: PlayerState | null;
  tech: TechState;
  statistics: StatisticsState;
  nextEntityId: number;
}
