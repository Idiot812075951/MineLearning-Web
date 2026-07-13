import { describe, expect, it } from 'vitest';
import { GAME_CONFIG } from '../config/gameConfig';
import { cargoTotal, ORE_TYPE_IDS } from './ResourceUtils';
import { GameSimulation } from './simulation';
import { applyFireEffect, applyIceEffect } from './StatusEffectSystem';
import { getEngineerProcessorBonus } from './ProcessorSystem';

const pauseAllRobots = (simulation: GameSimulation): void => {
  for (const robot of simulation.state.robots) simulation.pauseRobot(robot.id);
};

const destroyAllDeposits = (simulation: GameSimulation): void => {
  for (const deposit of simulation.state.deposits) simulation.damageDeposit(deposit.id, deposit.maxHealth * 2);
};

const returnAllLooseResources = (simulation: GameSimulation): void => {
  for (const resource of simulation.state.looseResources) {
    simulation.state.warehouse.inventory[resource.oreType] += resource.amount;
  }
  simulation.state.looseResources = [];
  for (const robot of simulation.state.robots) {
    for (const oreType of ORE_TYPE_IDS) {
      simulation.state.warehouse.inventory[oreType] += robot.cargo[oreType];
      robot.cargo[oreType] = 0;
    }
  }
};

describe('milestone A stage loop', () => {
  it('advances to the next normal stage after deposits and field resources are cleared', () => {
    const simulation = new GameSimulation();
    pauseAllRobots(simulation);
    destroyAllDeposits(simulation);
    returnAllLooseResources(simulation);
    simulation.advance(GAME_CONFIG.timing.fixedStepSeconds);
    expect(simulation.state.stage.status).toBe('success-settlement');
    simulation.advance(GAME_CONFIG.timing.stageSettlementSeconds + 0.1);
    expect(simulation.state.stage.level).toBe(2);
    expect(simulation.state.deposits.length).toBeGreaterThan(0);
  });

  it('does not clear a stage while loose resources remain in the field', () => {
    const simulation = new GameSimulation();
    pauseAllRobots(simulation);
    destroyAllDeposits(simulation);
    expect(simulation.state.looseResources.length).toBeGreaterThan(0);
    simulation.advance(5);
    expect(simulation.state.stage.status).toBe('active');
    expect(simulation.state.stage.level).toBe(1);
  });

  it('automatically continues into later cave layers', () => {
    const simulation = new GameSimulation();
    simulation.advance(150);
    expect(simulation.state.stage.level).toBeGreaterThan(1);
  });

  it('creates a boss stage on level five', () => {
    const simulation = new GameSimulation();
    simulation.startStage(5);
    expect(simulation.state.stage.type).toBe('boss');
    expect(simulation.state.deposits).toHaveLength(1);
    expect(simulation.state.deposits[0]?.kind).toBe('boss');
    expect(simulation.state.stage.bossTimeRemainingSeconds).toBe(GAME_CONFIG.boss.timeLimitSeconds);
  });

  it('returns to level four after a boss timeout', () => {
    const simulation = new GameSimulation();
    simulation.startStage(5);
    pauseAllRobots(simulation);
    simulation.advance(GAME_CONFIG.boss.timeLimitSeconds + 0.1);
    expect(simulation.state.stage.result).toBe('boss-failure');
    simulation.advance(GAME_CONFIG.timing.stageSettlementSeconds + 0.1);
    expect(simulation.state.stage.level).toBe(4);
    expect(simulation.state.stage.type).toBe('normal');
  });

  it('enters level six after defeating a boss and returning its drop', () => {
    const simulation = new GameSimulation();
    simulation.startStage(5);
    pauseAllRobots(simulation);
    destroyAllDeposits(simulation);
    returnAllLooseResources(simulation);
    simulation.advance(GAME_CONFIG.timing.fixedStepSeconds);
    expect(simulation.state.stage.result).toBe('boss-success');
    expect(simulation.state.currency).toBe(GAME_CONFIG.boss.bonusCurrency);
    simulation.advance(GAME_CONFIG.timing.stageSettlementSeconds + 0.1);
    expect(simulation.state.stage.level).toBe(6);
  });

  it('freezes the boss countdown while the simulation is paused', () => {
    const simulation = new GameSimulation();
    simulation.startStage(5);
    const remaining = simulation.state.stage.bossTimeRemainingSeconds;
    simulation.setPaused(true);
    simulation.advance(10);
    expect(simulation.state.stage.bossTimeRemainingSeconds).toBe(remaining);
  });
});

describe('milestone A processor and accounting', () => {
  it('converts a typed warehouse ore into currency', () => {
    const simulation = new GameSimulation();
    pauseAllRobots(simulation);
    simulation.state.warehouse.inventory.common = 1;
    simulation.advance(GAME_CONFIG.oreTypes.common.processingSeconds + 0.1);
    expect(simulation.state.warehouse.inventory.common).toBe(0);
    expect(simulation.state.currency).toBe(GAME_CONFIG.oreTypes.common.currencyValue);
    expect(simulation.state.processor.completedCount).toBe(1);
  });

  it('never allows typed warehouse inventory to become negative', () => {
    const simulation = new GameSimulation();
    pauseAllRobots(simulation);
    simulation.advance(10);
    expect(ORE_TYPE_IDS.every((oreType) => simulation.state.warehouse.inventory[oreType] >= 0)).toBe(true);
  });

  it('produces the same result for equal simulated time split into different multipliers', () => {
    const direct = new GameSimulation();
    const chunked = new GameSimulation();
    direct.advance(80);
    for (let elapsed = 0; elapsed < 4; elapsed += 1) chunked.advance(20);
    expect(chunked.state.stage.level).toBe(direct.state.stage.level);
    expect(chunked.state.currency).toBe(direct.state.currency);
    expect(chunked.state.statistics).toEqual(direct.state.statistics);
    expect(chunked.resourceLedgerTotal()).toBe(direct.resourceLedgerTotal());
  });

  it('conserves generated raw resources across deposits, loose piles, cargo, warehouse and processing', () => {
    const simulation = new GameSimulation();
    for (let elapsed = 0; elapsed < 120; elapsed += 0.25) {
      simulation.advance(0.25);
      expect(simulation.resourceLedgerTotal()).toBe(simulation.state.statistics.totalResourcesGenerated);
      expect(simulation.state.robots.every((robot) => cargoTotal(robot.cargo) <= robot.capacity)).toBe(true);
    }
  });
});

describe('milestone B player, economy and professions', () => {
  it('rejects robot purchases and player upgrades when currency is insufficient', () => {
    const simulation = new GameSimulation();
    const robotResult = simulation.purchaseRobot('hauler');
    const upgradeResult = simulation.purchasePlayerUpgrade('damage');
    expect(robotResult.success).toBe(false);
    expect(robotResult.reason).toBe('insufficient-currency');
    expect(upgradeResult.success).toBe(false);
    expect(upgradeResult.reason).toBe('insufficient-currency');
    expect(simulation.state.currency).toBe(0);
  });

  it('deducts the exact dynamic price when purchasing a robot', () => {
    const simulation = new GameSimulation();
    simulation.state.currency = 500;
    const countBefore = simulation.state.robots.length;
    const price = Math.ceil(GAME_CONFIG.robots.hauler.basePrice);
    const result = simulation.purchaseRobot('hauler');
    expect(result.success).toBe(true);
    expect(simulation.state.currency).toBe(500 - price);
    expect(simulation.state.robots).toHaveLength(countBefore + 1);
    expect(simulation.state.robots.at(-1)?.type).toBe('hauler');
  });

  it('enforces technology prerequisites before purchase', () => {
    const simulation = new GameSimulation();
    simulation.state.currency = 500;
    expect(simulation.purchaseTech('mining-speed').reason).toBe('locked');
    expect(simulation.purchaseTech('mining-damage').success).toBe(true);
    expect(simulation.purchaseTech('mining-speed').success).toBe(true);
  });

  it('keeps player cargo at or below upgraded transport capacity', () => {
    const simulation = new GameSimulation();
    const player = simulation.state.player;
    if (player === null) throw new Error('Expected player');
    simulation.state.looseResources.push({
      id: 'player-pickup-test',
      oreType: 'common',
      position: { ...player.position },
      amount: player.capacity * 3,
      reservedByUnitId: null,
    });
    simulation.advance(GAME_CONFIG.timing.fixedStepSeconds);
    expect(cargoTotal(player.cargo)).toBe(player.capacity);
  });

  it('prevents the transport robot from damaging deposits', () => {
    const simulation = new GameSimulation();
    pauseAllRobots(simulation);
    simulation.addRobotForTesting('hauler');
    const deposit = simulation.state.deposits[0];
    if (deposit === undefined) throw new Error('Expected deposit');
    const health = deposit.health;
    simulation.advance(5);
    expect(deposit.health).toBe(health);
  });

  it('allows a ranger robot to damage a deposit from range', () => {
    const simulation = new GameSimulation();
    pauseAllRobots(simulation);
    simulation.addRobotForTesting('ranger');
    const ranger = simulation.state.robots.find((robot) => robot.type === 'ranger');
    const deposit = simulation.state.deposits[0];
    if (ranger === undefined || deposit === undefined) throw new Error('Expected ranger and deposit');
    ranger.position = { x: deposit.position.x - GAME_CONFIG.robots.ranger.attackRange + 20, y: deposit.position.y };
    const position = { ...ranger.position };
    const health = deposit.health;
    simulation.advance(2);
    expect(deposit.health).toBeLessThan(health);
    expect(ranger.position).toEqual(position);
  });

  it('keeps locked robot professions unavailable until their technology is researched', () => {
    const simulation = new GameSimulation();
    simulation.state.currency = 1000;
    expect(simulation.purchaseRobot('ranger').reason).toBe('locked');
    expect(simulation.purchaseTech('unlock-ranger').success).toBe(true);
    expect(simulation.purchaseRobot('ranger').success).toBe(true);
  });
});

describe('milestone C status effects and specialist robots', () => {
  it('applies fire damage over unified simulation time without stacking', () => {
    const simulation = new GameSimulation();
    pauseAllRobots(simulation);
    const deposit = simulation.state.deposits[0];
    if (deposit === undefined) throw new Error('Expected deposit');
    const health = deposit.health;
    applyFireEffect(simulation.state, deposit.id);
    applyFireEffect(simulation.state, deposit.id);
    simulation.advance(1);
    expect(deposit.health).toBeCloseTo(health - GAME_CONFIG.statusEffects.fireDamagePerSecond, 5);
    expect(deposit.effects.fireRemainingSeconds).toBeCloseTo(
      GAME_CONFIG.statusEffects.fireDurationSeconds - 1,
      5,
    );
  });

  it('increases all direct damage while ice vulnerability is active', () => {
    const simulation = new GameSimulation();
    pauseAllRobots(simulation);
    const deposit = simulation.state.deposits[0];
    if (deposit === undefined) throw new Error('Expected deposit');
    const health = deposit.health;
    applyIceEffect(simulation.state, deposit.id);
    simulation.damageDeposit(deposit.id, 10);
    expect(deposit.health).toBeCloseTo(
      health - 10 * (1 + GAME_CONFIG.statusEffects.iceVulnerability),
      5,
    );
  });

  it('hits every nearby deposit only once per blaster explosion', () => {
    const simulation = new GameSimulation();
    pauseAllRobots(simulation);
    simulation.addRobotForTesting('blaster');
    const blaster = simulation.state.robots.find((robot) => robot.type === 'blaster');
    const primary = simulation.state.deposits[0];
    const nearby = simulation.state.deposits[1];
    if (blaster === undefined || primary === undefined || nearby === undefined) throw new Error('Expected blaster targets');
    primary.health = 100;
    primary.maxHealth = 100;
    nearby.health = 100;
    nearby.maxHealth = 100;
    nearby.position = { x: primary.position.x + 40, y: primary.position.y };
    blaster.position = { x: primary.position.x - 50, y: primary.position.y };
    blaster.targetKind = 'deposit';
    blaster.targetId = primary.id;
    blaster.status = 'attacking';
    blaster.actionProgressSeconds = blaster.attackIntervalSeconds;
    primary.reservedByUnitId = blaster.id;
    simulation.advance(GAME_CONFIG.timing.fixedStepSeconds);
    expect(primary.health).toBe(100 - GAME_CONFIG.robots.blaster.damage);
    expect(nearby.health).toBe(100 - GAME_CONFIG.robots.blaster.splashDamage);
  });

  it('caps the combined engineer processor speed bonus', () => {
    const simulation = new GameSimulation();
    for (let index = 0; index < 10; index += 1) simulation.addRobotForTesting('engineer');
    expect(getEngineerProcessorBonus(simulation.state)).toBe(GAME_CONFIG.engineer.maxProcessorSpeedBonus);
  });

  it('clears stale targets and reservations when switching stages', () => {
    const simulation = new GameSimulation();
    simulation.advance(GAME_CONFIG.timing.fixedStepSeconds);
    expect(simulation.state.robots.some((robot) => robot.targetId !== null)).toBe(true);
    simulation.startStage(2);
    expect(simulation.state.robots.every((robot) => robot.targetId === null)).toBe(true);
    expect(simulation.state.deposits.every((deposit) => deposit.reservedByUnitId === null)).toBe(true);
    expect(simulation.state.looseResources).toHaveLength(0);
  });
});
