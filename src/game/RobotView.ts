import * as Phaser from 'phaser';
import { GAME_CONFIG } from '../config/gameConfig';
import { cargoTotal, type RobotState, type Vector2 } from '../core';

export class RobotView {
  private readonly container: Phaser.GameObjects.Container;
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly label: Phaser.GameObjects.Text;
  private previousPosition: Vector2;
  private facingRadians = 0;

  constructor(scene: Phaser.Scene, robot: RobotState) {
    this.container = scene.add.container(robot.position.x, robot.position.y);
    this.graphics = scene.add.graphics();
    this.container.add(this.graphics);
    this.label = scene.add.text(robot.position.x, robot.position.y, robot.id, {
      color: GAME_CONFIG.visual.textColor,
      fontFamily: 'ui-monospace, monospace',
      fontSize: `${GAME_CONFIG.visual.fontSize}px`,
    }).setOrigin(0.5);
    this.previousPosition = { ...robot.position };
  }

  render(robot: RobotState, target: Vector2 | undefined, visualTime: number): void {
    const movedX = robot.position.x - this.previousPosition.x;
    const movedY = robot.position.y - this.previousPosition.y;
    if (Math.hypot(movedX, movedY) > 0) this.facingRadians = Math.atan2(movedY, movedX);
    if (target !== undefined && (robot.status === 'mining' || robot.status === 'attacking')) {
      this.facingRadians = Math.atan2(target.y - robot.position.y, target.x - robot.position.x);
    }
    const active = !robot.paused;
    const bob = active && robot.status === 'moving-to-target'
      ? Math.sin(visualTime * 12) * 1.5
      : 0;
    this.container.setPosition(robot.position.x, robot.position.y + bob);
    this.container.setRotation(this.facingRadians);
    this.label.setPosition(robot.position.x, robot.position.y - GAME_CONFIG.visual.robotLabelOffsetY);
    this.label.setText(robot.paused ? `${robot.id} · 暂停` : robot.id);
    this.draw(robot, visualTime);
    this.previousPosition = { ...robot.position };
  }

  destroy(): void {
    this.container.destroy();
    this.label.destroy();
  }

  private draw(robot: RobotState, visualTime: number): void {
    const width = GAME_CONFIG.visual.robotBodyWidth;
    const height = GAME_CONFIG.visual.robotBodyHeight;
    const color = GAME_CONFIG.robots[robot.type].color;
    const alpha = robot.paused ? 0.5 : 1;
    const cargo = cargoTotal(robot.cargo);
    this.graphics.clear();

    if (robot.type === 'hauler') {
      this.graphics.fillStyle(0x111820, alpha);
      this.graphics.fillRect(-width / 2, -height / 2 - 5, width + 8, height + 10);
      this.graphics.fillStyle(color, alpha);
      this.graphics.fillRect(-width / 2 + 3, -height / 2, width - 4, height);
      this.graphics.fillStyle(0x573622, alpha);
      this.graphics.fillRect(-width / 2 - 9, -height / 2 - 3, 14, height + 6);
    } else if (robot.type === 'ranger') {
      this.graphics.fillStyle(color, alpha);
      this.graphics.fillCircle(0, 0, 17);
      this.graphics.lineStyle(3, 0xe5edf3, alpha);
      this.graphics.strokeCircle(13, 0, 15);
      this.graphics.lineBetween(13, -15, 13, 15);
    } else if (robot.type === 'blaster') {
      this.graphics.fillStyle(color, alpha);
      this.graphics.fillCircle(0, 0, 19);
      this.graphics.fillStyle(0x24171a, alpha);
      this.graphics.fillRect(5, -7, 30, 14);
      this.graphics.strokeCircle(0, 0, 24 + Math.sin(visualTime * 5) * 2);
    } else if (robot.type === 'engineer') {
      this.graphics.fillStyle(color, alpha);
      this.graphics.fillRect(-15, -15, 30, 30);
      this.graphics.lineStyle(5, 0xe5edf3, alpha);
      this.graphics.lineBetween(-9, 9, 11, -11);
      this.graphics.strokeCircle(12, -12, 6);
    } else {
      this.graphics.fillStyle(0x090c0f, alpha);
      this.graphics.fillRect(-width / 2, -height / 2 - 6, width, 6);
      this.graphics.fillRect(-width / 2, height / 2, width, 6);
      this.graphics.fillStyle(color, alpha);
      this.graphics.fillRect(-width / 2, -height / 2, width, height);
      this.graphics.fillCircle(2, 0, 9);
      this.graphics.fillStyle(0xaab7c2, alpha);
      this.graphics.fillRect(width / 2 - 2, -3, 24, 6);
      const drillPulse = robot.status === 'mining' ? Math.sin(visualTime * 22) * 4 : 0;
      this.graphics.fillTriangle(width / 2 + 28 + drillPulse, 0, width / 2 + 18, -7, width / 2 + 18, 7);
    }

    if (cargo > 0) {
      this.graphics.fillStyle(0xf08a45, 1);
      for (let index = 0; index < Math.min(cargo, 6); index += 1) {
        this.graphics.fillCircle(-10 + (index % 3) * 7, -4 + Math.floor(index / 3) * 8, 3);
      }
    }
  }
}
