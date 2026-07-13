import * as Phaser from 'phaser';
import { GAME_CONFIG, type TimeScale } from '../config/gameConfig';
import { GameSimulation, type PlayerUpgradeId, type RobotType } from '../core';
import { Dashboard } from './Dashboard';
import { WorldRenderer } from './WorldRenderer';

export class MainScene extends Phaser.Scene {
  private readonly simulation = new GameSimulation();
  private speed: TimeScale = 1;
  private worldRenderer!: WorldRenderer;
  private dashboard!: Dashboard;
  private keyW!: Phaser.Input.Keyboard.Key;
  private keyA!: Phaser.Input.Keyboard.Key;
  private keyS!: Phaser.Input.Keyboard.Key;
  private keyD!: Phaser.Input.Keyboard.Key;
  private keySpace!: Phaser.Input.Keyboard.Key;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;

  constructor() {
    super('MainScene');
  }

  create(): void {
    this.worldRenderer = new WorldRenderer(this);
    this.dashboard = new Dashboard();
    const keyboard = this.input.keyboard;
    if (keyboard === null) throw new Error('Keyboard input is required');
    this.keyW = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W);
    this.keyA = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A);
    this.keyS = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S);
    this.keyD = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D);
    this.keySpace = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    this.cursors = keyboard.createCursorKeys();
    this.dashboard.render(this.simulation.state);
  }

  override update(_time: number, deltaMilliseconds: number): void {
    const realDelta = Math.min(
      deltaMilliseconds / GAME_CONFIG.timing.millisecondsPerSecond,
      GAME_CONFIG.timing.maxFrameDeltaSeconds,
    );
    const simulatedDelta = realDelta * this.speed;
    this.simulation.setPlayerInput({
      moveX: (this.keyD.isDown || this.cursors.right.isDown ? 1 : 0) - (this.keyA.isDown || this.cursors.left.isDown ? 1 : 0),
      moveY: (this.keyS.isDown || this.cursors.down.isDown ? 1 : 0) - (this.keyW.isDown || this.cursors.up.isDown ? 1 : 0),
      mining: this.keySpace.isDown,
    });
    this.simulation.advance(simulatedDelta);
    this.worldRenderer.render(this.simulation.state, simulatedDelta);
    this.dashboard.render(this.simulation.state);
  }

  setTimeScale(speed: TimeScale): void {
    this.speed = speed;
    this.simulation.setPaused(speed === 0);
  }

  toggleRobot(robotId: string): void {
    const robot = this.simulation.state.robots.find((candidate) => candidate.id === robotId);
    if (robot === undefined) return;
    if (robot.paused) this.simulation.resumeRobot(robotId);
    else this.simulation.pauseRobot(robotId);
  }

  stopProcessor(): void {
    this.simulation.stopProcessor();
  }

  resumeProcessor(): void {
    this.simulation.resumeProcessor();
  }

  purchaseRobot(type: RobotType): void {
    this.simulation.purchaseRobot(type);
  }

  purchasePlayerUpgrade(upgrade: PlayerUpgradeId): void {
    this.simulation.purchasePlayerUpgrade(upgrade);
  }

  purchaseTech(techId: string): void {
    this.simulation.purchaseTech(techId);
  }
}
