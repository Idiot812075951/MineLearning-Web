import * as Phaser from 'phaser';
import { GAME_CONFIG, TIME_SCALES, type TimeScale } from './config/gameConfig';
import { MainScene } from './game/MainScene';
import type { PlayerUpgradeId, RobotType } from './core';
import './style.css';

const scene = new MainScene();

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_CONFIG.world.width,
  height: GAME_CONFIG.world.height,
  backgroundColor: GAME_CONFIG.world.backgroundColor,
  scene,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
});

document.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((button) => {
  button.addEventListener('click', () => {
    const speed = Number(button.dataset.speed);
    if (!TIME_SCALES.some((candidate) => candidate === speed)) return;
    scene.setTimeScale(speed as TimeScale);
    document.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((candidate) => {
      candidate.classList.toggle('active', candidate === button);
    });
  });
});

document.querySelector('#robot-list')?.addEventListener('click', (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const button = target.closest<HTMLButtonElement>('[data-toggle-robot]');
  const robotId = button?.dataset.toggleRobot;
  if (robotId !== undefined) scene.toggleRobot(robotId);
});

document.querySelector('#stop-processor')?.addEventListener('click', () => scene.stopProcessor());
document.querySelector('#resume-processor')?.addEventListener('click', () => scene.resumeProcessor());

document.querySelector('.management-shell')?.addEventListener('click', (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const tabButton = target.closest<HTMLButtonElement>('[data-tab]');
  if (tabButton !== null) {
    const tabId = tabButton.dataset.tab;
    document.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((button) => {
      button.classList.toggle('active', button === tabButton);
    });
    document.querySelectorAll<HTMLElement>('[data-tab-panel]').forEach((panel) => {
      panel.hidden = panel.dataset.tabPanel !== tabId;
    });
    return;
  }
  const robotButton = target.closest<HTMLButtonElement>('[data-buy-robot]');
  const robotType = robotButton?.dataset.buyRobot;
  if (robotType === 'miner' || robotType === 'hauler' || robotType === 'ranger' || robotType === 'blaster' || robotType === 'engineer') {
    scene.purchaseRobot(robotType as RobotType);
    return;
  }
  const upgradeButton = target.closest<HTMLButtonElement>('[data-upgrade]');
  const upgrade = upgradeButton?.dataset.upgrade;
  if (upgrade === 'damage' || upgrade === 'speed' || upgrade === 'capacity') {
    scene.purchasePlayerUpgrade(upgrade as PlayerUpgradeId);
    return;
  }
  const techButton = target.closest<HTMLButtonElement>('[data-buy-tech]');
  const techId = techButton?.dataset.buyTech;
  if (techId !== undefined) scene.purchaseTech(techId);
});
