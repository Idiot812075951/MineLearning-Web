import * as Phaser from 'phaser';
import { GAME_CONFIG } from '../config/gameConfig';
import {
  getOreConfig,
  getProcessorProgress,
  getTechLevel,
  type DepositKind,
  type SimulationState,
} from '../core';
import { RobotView } from './RobotView';

interface AttackEffect {
  type: 'arrow' | 'blast' | 'impact';
  start: { x: number; y: number };
  end: { x: number; y: number };
  elapsed: number;
  duration: number;
  fire: boolean;
  ice: boolean;
}

const depositColor = (kind: DepositKind): number =>
  kind === 'boss' ? GAME_CONFIG.boss.color : getOreConfig(kind).color;

export class WorldRenderer {
  private readonly scene: Phaser.Scene;
  private readonly dynamicGraphics: Phaser.GameObjects.Graphics;
  private readonly robotViews = new Map<string, RobotView>();
  private readonly depositLabels = new Map<string, Phaser.GameObjects.Text>();
  private readonly looseLabels = new Map<string, Phaser.GameObjects.Text>();
  private readonly playerLabel: Phaser.GameObjects.Text;
  private readonly previousAttacks = new Map<string, number>();
  private readonly attackEffects: AttackEffect[] = [];
  private visualTime = 0;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.drawStaticWorld();
    this.dynamicGraphics = scene.add.graphics();
    this.playerLabel = scene.add.text(0, 0, '主角', this.textStyle()).setOrigin(0.5);
  }

  render(state: SimulationState, visualDeltaSeconds: number): void {
    this.visualTime += visualDeltaSeconds;
    this.dynamicGraphics.clear();
    this.drawDeposits(state);
    this.drawLooseResources(state);
    this.drawProcessorProgress(state);
    this.drawPlayer(state);
    this.syncRobotViews(state);
    this.drawAttackEffects(visualDeltaSeconds);
  }

  private drawStaticWorld(): void {
    const graphics = this.scene.add.graphics();
    graphics.lineStyle(
      GAME_CONFIG.world.gridLineWidth,
      GAME_CONFIG.world.gridColor,
      GAME_CONFIG.world.gridAlpha,
    );
    for (let x = 0; x <= GAME_CONFIG.world.width; x += GAME_CONFIG.world.gridSize) {
      graphics.lineBetween(x, 0, x, GAME_CONFIG.world.height);
    }
    for (let y = 0; y <= GAME_CONFIG.world.height; y += GAME_CONFIG.world.gridSize) {
      graphics.lineBetween(0, y, GAME_CONFIG.world.width, y);
    }
    this.drawWarehouse(graphics);
    this.drawProcessor(graphics);
  }

  private drawWarehouse(graphics: Phaser.GameObjects.Graphics): void {
    const config = GAME_CONFIG.warehouse;
    graphics.fillStyle(config.color, 1);
    graphics.fillRect(config.position.x - config.width / 2, config.position.y - config.height / 2, config.width, config.height);
    graphics.fillStyle(config.roofColor, 1);
    graphics.fillTriangle(
      config.position.x - config.width / 2 - 8,
      config.position.y - config.height / 2,
      config.position.x + config.width / 2 + 8,
      config.position.y - config.height / 2,
      config.position.x,
      config.position.y - config.height / 2 - 38,
    );
    graphics.fillStyle(config.doorColor, 1);
    graphics.fillRect(config.position.x + 10, config.position.y + 18, 38, 77);
    graphics.lineStyle(3, GAME_CONFIG.processor.accentColor, 0.85);
    graphics.strokeCircle(config.unloadPoint.x, config.unloadPoint.y, config.unloadRange);
    this.scene.add.text(config.position.x, config.position.y + 116, '远征仓库', this.textStyle()).setOrigin(0.5);
  }

  private drawProcessor(graphics: Phaser.GameObjects.Graphics): void {
    const config = GAME_CONFIG.processor;
    graphics.fillStyle(config.color, 1);
    graphics.fillRect(config.position.x - config.width / 2, config.position.y - config.height / 2, config.width, config.height);
    graphics.fillStyle(config.darkColor, 1);
    graphics.fillCircle(config.position.x - 36, config.position.y - 9, 25);
    graphics.fillCircle(config.position.x + 35, config.position.y - 9, 19);
    graphics.lineStyle(4, config.accentColor, 1);
    graphics.strokeCircle(config.position.x - 36, config.position.y - 9, 17);
    graphics.strokeCircle(config.position.x + 35, config.position.y - 9, 12);
    this.scene.add.text(config.position.x, config.position.y + 70, '矿物处理机', this.textStyle()).setOrigin(0.5);
  }

  private drawDeposits(state: SimulationState): void {
    const activeIds = new Set<string>();
    for (const deposit of state.deposits) {
      activeIds.add(deposit.id);
      const radius = deposit.kind === 'boss' ? GAME_CONFIG.boss.radius : getOreConfig(deposit.kind).radius;
      const alive = deposit.health > 0;
      const hitPulse = alive ? 1 + Math.sin(this.visualTime * 7 + deposit.damageTakenTotal) * 0.025 : 1;
      this.dynamicGraphics.fillStyle(alive ? depositColor(deposit.kind) : 0x29323b, alive ? 1 : 0.45);
      this.dynamicGraphics.fillCircle(deposit.position.x, deposit.position.y, radius * hitPulse);
      if (deposit.kind === 'crystal' || deposit.kind === 'boss') {
        this.dynamicGraphics.lineStyle(3, 0xd6fbff, 0.75);
        this.dynamicGraphics.strokeCircle(deposit.position.x, deposit.position.y, radius * 0.72);
      }
      if (deposit.effects.fireRemainingSeconds > 0) {
        this.dynamicGraphics.lineStyle(4, 0xff733d, 0.9);
        this.dynamicGraphics.strokeCircle(deposit.position.x, deposit.position.y, radius + 6 + Math.sin(this.visualTime * 12) * 3);
      }
      if (deposit.effects.iceRemainingSeconds > 0) {
        this.dynamicGraphics.lineStyle(4, 0x7adfff, 0.9);
        this.dynamicGraphics.strokeCircle(deposit.position.x, deposit.position.y, radius + 11);
      }
      const barWidth = deposit.kind === 'boss'
        ? GAME_CONFIG.visual.bossHealthBarWidth
        : GAME_CONFIG.visual.oreHealthBarWidth;
      const barHeight = deposit.kind === 'boss'
        ? GAME_CONFIG.visual.bossHealthBarHeight
        : GAME_CONFIG.visual.oreHealthBarHeight;
      const ratio = deposit.maxHealth <= 0 ? 0 : deposit.health / deposit.maxHealth;
      const barY = deposit.position.y - radius - 18;
      this.dynamicGraphics.fillStyle(0x13191f, 1);
      this.dynamicGraphics.fillRect(deposit.position.x - barWidth / 2, barY, barWidth, barHeight);
      this.dynamicGraphics.fillStyle(deposit.kind === 'boss' ? 0xc367ff : 0x53d3c5, 1);
      this.dynamicGraphics.fillRect(deposit.position.x - barWidth / 2, barY, barWidth * ratio, barHeight);

      let label = this.depositLabels.get(deposit.id);
      if (label === undefined) {
        label = this.scene.add.text(deposit.position.x, deposit.position.y, '', this.textStyle()).setOrigin(0.5);
        this.depositLabels.set(deposit.id, label);
      }
      label.setPosition(deposit.position.x, deposit.position.y + radius + 16);
      const statuses = `${deposit.effects.fireRemainingSeconds > 0 ? ' 🔥' : ''}${deposit.effects.iceRemainingSeconds > 0 ? ' ❄' : ''}`;
      label.setText(alive ? `${deposit.displayName} ${Math.ceil(deposit.health)}/${deposit.maxHealth}${statuses}` : '已击碎');
    }
    this.removeStaleText(this.depositLabels, activeIds);
  }

  private drawLooseResources(state: SimulationState): void {
    const activeIds = new Set<string>();
    for (const resource of state.looseResources) {
      activeIds.add(resource.id);
      const color = getOreConfig(resource.oreType).color;
      const bob = Math.sin(this.visualTime * 5 + resource.position.x) * 2;
      this.dynamicGraphics.fillStyle(color, 1);
      this.dynamicGraphics.fillCircle(
        resource.position.x,
        resource.position.y + bob,
        GAME_CONFIG.looseResource.radius,
      );
      let label = this.looseLabels.get(resource.id);
      if (label === undefined) {
        label = this.scene.add.text(resource.position.x, resource.position.y, '', this.textStyle()).setOrigin(0.5);
        this.looseLabels.set(resource.id, label);
      }
      label.setPosition(resource.position.x, resource.position.y + 20);
      label.setText(`×${resource.amount}`);
    }
    this.removeStaleText(this.looseLabels, activeIds);
  }

  private drawProcessorProgress(state: SimulationState): void {
    const config = GAME_CONFIG.processor;
    const width = config.width - 18;
    const y = config.position.y + 35;
    this.dynamicGraphics.fillStyle(config.darkColor, 1);
    this.dynamicGraphics.fillRect(config.position.x - width / 2, y, width, 9);
    this.dynamicGraphics.fillStyle(config.accentColor, 1);
    this.dynamicGraphics.fillRect(config.position.x - width / 2, y, width * getProcessorProgress(state), 9);
  }

  private drawPlayer(state: SimulationState): void {
    const player = state.player;
    if (player === null) {
      this.playerLabel.setVisible(false);
      return;
    }
    this.playerLabel.setVisible(true).setPosition(player.position.x, player.position.y - 30);
    this.dynamicGraphics.fillStyle(GAME_CONFIG.player.color, 1);
    this.dynamicGraphics.fillCircle(player.position.x, player.position.y, GAME_CONFIG.player.radius);
    this.dynamicGraphics.fillStyle(0x172532, 1);
    this.dynamicGraphics.fillCircle(player.position.x, player.position.y - 3, 7);
    this.dynamicGraphics.lineStyle(4, 0xf6c945, 1);
    this.dynamicGraphics.lineBetween(player.position.x + 9, player.position.y, player.position.x + 26, player.position.y);
    const cargo = player.cargo.common + player.cargo.hard + player.cargo.crystal;
    if (cargo > 0) {
      this.dynamicGraphics.fillStyle(0xe48b45, 1);
      this.dynamicGraphics.fillRect(player.position.x - 18, player.position.y + 9, 12 + cargo, 8);
    }
  }

  private syncRobotViews(state: SimulationState): void {
    const activeIds = new Set(state.robots.map((robot) => robot.id));
    for (const [id, view] of this.robotViews) {
      if (!activeIds.has(id)) {
        view.destroy();
        this.robotViews.delete(id);
      }
    }
    for (const robot of state.robots) {
      let view = this.robotViews.get(robot.id);
      if (view === undefined) {
        view = new RobotView(this.scene, robot);
        this.robotViews.set(robot.id, view);
        this.previousAttacks.set(robot.id, robot.attackEventCount);
      }
      const target = robot.targetKind === 'deposit'
        ? state.deposits.find((deposit) => deposit.id === robot.targetId)?.position
        : state.looseResources.find((resource) => resource.id === robot.targetId)?.position;
      view.render(robot, target, this.visualTime);
      const previous = this.previousAttacks.get(robot.id) ?? robot.attackEventCount;
      for (let count = previous; count < robot.attackEventCount; count += 1) {
        if (target !== undefined) {
          this.attackEffects.push({
            type: robot.type === 'ranger' ? 'arrow' : robot.type === 'blaster' ? 'blast' : 'impact',
            start: { ...robot.position },
            end: { ...target },
            elapsed: 0,
            duration: GAME_CONFIG.visual.effectDurationSeconds,
            fire: robot.type === 'ranger' && getTechLevel(state, 'unlock-fire') > 0,
            ice: robot.type === 'ranger' && getTechLevel(state, 'unlock-ice') > 0,
          });
        }
      }
      this.previousAttacks.set(robot.id, robot.attackEventCount);
    }
  }

  private drawAttackEffects(seconds: number): void {
    for (let index = this.attackEffects.length - 1; index >= 0; index -= 1) {
      const effect = this.attackEffects[index];
      if (effect === undefined) continue;
      effect.elapsed += seconds;
      const ratio = Math.min(1, effect.elapsed / effect.duration);
      if (effect.type === 'arrow') {
        const x = effect.start.x + (effect.end.x - effect.start.x) * ratio;
        const y = effect.start.y + (effect.end.y - effect.start.y) * ratio;
        const color = effect.ice ? 0x7adfff : effect.fire ? 0xff733d : 0xe7edf2;
        this.dynamicGraphics.lineStyle(3, color, 1 - ratio * 0.35);
        this.dynamicGraphics.lineBetween(x - 14, y, x + 8, y);
        if (effect.fire) {
          this.dynamicGraphics.fillStyle(0xff9c42, 0.8);
          this.dynamicGraphics.fillCircle(x - 16, y + Math.sin(ratio * 30) * 4, 4);
        }
        if (effect.ice) {
          this.dynamicGraphics.fillStyle(0xbaf6ff, 0.8);
          this.dynamicGraphics.fillCircle(x - 10, y - 6, 3);
        }
      } else if (effect.type === 'blast') {
        this.dynamicGraphics.lineStyle(5, 0xff755f, 1 - ratio);
        this.dynamicGraphics.strokeCircle(
          effect.end.x,
          effect.end.y,
          GAME_CONFIG.robots.blaster.blastRadius * ratio,
        );
      } else {
        this.dynamicGraphics.lineStyle(3, 0xf6c945, 1 - ratio);
        this.dynamicGraphics.strokeCircle(effect.end.x, effect.end.y, 8 + ratio * 20);
      }
      if (ratio >= 1) this.attackEffects.splice(index, 1);
    }
  }

  private removeStaleText(map: Map<string, Phaser.GameObjects.Text>, activeIds: Set<string>): void {
    for (const [id, text] of map) {
      if (!activeIds.has(id)) {
        text.destroy();
        map.delete(id);
      }
    }
  }

  private textStyle(): Phaser.Types.GameObjects.Text.TextStyle {
    return {
      color: GAME_CONFIG.visual.textColor,
      fontFamily: 'ui-monospace, monospace',
      fontSize: `${GAME_CONFIG.visual.fontSize}px`,
    };
  }
}
