import { GAME_CONFIG } from '../config/gameConfig';
import {
  cargoTotal,
  getOreConfig,
  getEngineerProcessorBonus,
  getPlayerUpgradePrice,
  getProcessorProgress,
  getRobotPrice,
  getStageProgress,
  getTechLevel,
  getTechPrice,
  getTechEffectMultiplier,
  hasTechPrerequisite,
  isRobotUnlocked,
  type PlayerUpgradeId,
  type ProcessorStatus,
  type RobotStatus,
  type RobotType,
  type SimulationState,
} from '../core';

const ROBOT_LABELS: Record<RobotStatus, string> = {
  searching: '搜索任务', 'moving-to-target': '移动中', mining: '钻探矿脉', attacking: '远程攻击',
  collecting: '拾取矿物', returning: '返回仓库', unloading: '卸货中', guarding: '驻守处理机', idle: '待命',
};
const PROCESSOR_LABELS: Record<ProcessorStatus, string> = { processing: '处理中', 'waiting-input': '等待原料', stopped: '手动停止' };
const ROBOT_TYPES: readonly RobotType[] = ['miner', 'hauler', 'ranger', 'blaster', 'engineer'];
const PLAYER_UPGRADES: readonly PlayerUpgradeId[] = ['damage', 'speed', 'capacity'];
const PLAYER_UPGRADE_LABELS: Record<PlayerUpgradeId, string> = { damage: '采矿效率', speed: '移动速度', capacity: '运输容量' };

const requiredElement = <T extends HTMLElement>(selector: string): T => {
  const element = document.querySelector<T>(selector);
  if (element === null) throw new Error(`Missing dashboard element: ${selector}`);
  return element;
};

export class Dashboard {
  private robotSignature = '';
  private playerSignature = '';
  private shopSignature = '';
  private techSignature = '';
  private readonly level = requiredElement<HTMLElement>('#stage-level');
  private readonly stageType = requiredElement<HTMLElement>('#stage-type');
  private readonly stageProgress = requiredElement<HTMLElement>('#stage-progress');
  private readonly remainingDeposits = requiredElement<HTMLElement>('#remaining-deposits');
  private readonly bossPanel = requiredElement<HTMLElement>('#boss-panel');
  private readonly bossTime = requiredElement<HTMLElement>('#boss-time');
  private readonly bossHealth = requiredElement<HTMLElement>('#boss-health');
  private readonly currency = requiredElement<HTMLElement>('#currency');
  private readonly commonStock = requiredElement<HTMLElement>('#stock-common');
  private readonly hardStock = requiredElement<HTMLElement>('#stock-hard');
  private readonly crystalStock = requiredElement<HTMLElement>('#stock-crystal');
  private readonly processorStatus = requiredElement<HTMLElement>('#processor-status');
  private readonly processorType = requiredElement<HTMLElement>('#processor-type');
  private readonly processorProgress = requiredElement<HTMLElement>('#processor-progress');
  private readonly processorYield = requiredElement<HTMLElement>('#processor-yield');
  private readonly processedCount = requiredElement<HTMLElement>('#processed-count');
  private readonly engineerBonus = requiredElement<HTMLElement>('#engineer-bonus');
  private readonly robotList = requiredElement<HTMLElement>('#robot-list');
  private readonly settlement = requiredElement<HTMLElement>('#settlement');
  private readonly settlementTitle = requiredElement<HTMLElement>('#settlement-title');
  private readonly playerPanel = requiredElement<HTMLElement>('#player-upgrades');
  private readonly shopPanel = requiredElement<HTMLElement>('#robot-shop');
  private readonly techPanel = requiredElement<HTMLElement>('#tech-tree');

  render(state: SimulationState): void {
    const boss = state.deposits.find((deposit) => deposit.kind === 'boss');
    this.level.textContent = String(state.stage.level);
    this.stageType.textContent = state.stage.type === 'boss' ? 'BOSS矿脉' : '普通矿层';
    this.stageProgress.textContent = `${Math.floor(getStageProgress(state) * 100)}%`;
    this.remainingDeposits.textContent = String(state.deposits.filter((deposit) => deposit.health > 0).length);
    this.bossPanel.hidden = state.stage.type !== 'boss';
    this.bossTime.textContent = `${state.stage.bossTimeRemainingSeconds.toFixed(1)}s`;
    this.bossHealth.textContent = boss === undefined ? '0 / 0' : `${Math.ceil(boss.health)} / ${boss.maxHealth}`;
    this.currency.textContent = String(Math.floor(state.currency));
    this.commonStock.textContent = String(state.warehouse.inventory.common);
    this.hardStock.textContent = String(state.warehouse.inventory.hard);
    this.crystalStock.textContent = String(state.warehouse.inventory.crystal);
    const activeType = state.processor.activeOreType;
    this.processorStatus.textContent = PROCESSOR_LABELS[state.processor.status];
    this.processorType.textContent = activeType === null ? '—' : getOreConfig(activeType).displayName;
    this.processorProgress.textContent = `${Math.floor(getProcessorProgress(state) * 100)}%`;
    this.processorYield.textContent = activeType === null
      ? '—'
      : `+${Math.ceil(getOreConfig(activeType).currencyValue * getTechEffectMultiplier(state, 'processing-value'))}`;
    this.processedCount.textContent = String(state.processor.completedCount);
    this.engineerBonus.textContent = `+${Math.floor(getEngineerProcessorBonus(state) * 100)}%`;
    this.renderRobots(state);
    this.renderPlayer(state);
    this.renderShop(state);
    this.renderTech(state);
    this.renderSettlement(state);
  }

  private renderRobots(state: SimulationState): void {
    const signature = state.robots.map((robot) => [
      robot.id,
      robot.status,
      robot.paused,
      cargoTotal(robot.cargo),
      robot.capacity,
      robot.targetId,
    ].join(':')).join('|');
    if (signature === this.robotSignature) return;
    this.robotSignature = signature;
    this.robotList.innerHTML = state.robots.map((robot) => `<article class="robot-card">
      <div class="card-title"><strong>${robot.id}</strong><i style="background:#${GAME_CONFIG.robots[robot.type].color.toString(16)}"></i></div>
      <dl><div><dt>状态</dt><dd>${robot.paused ? '已暂停' : ROBOT_LABELS[robot.status]}</dd></div><div><dt>携带</dt><dd>${cargoTotal(robot.cargo)}/${robot.capacity}</dd></div><div><dt>目标</dt><dd>${robot.targetId ?? '—'}</dd></div></dl>
      <button type="button" class="secondary-button" data-toggle-robot="${robot.id}">${robot.paused ? '恢复' : '暂停'}</button>
    </article>`).join('');
  }

  private renderPlayer(state: SimulationState): void {
    const player = state.player;
    if (player === null) return;
    const signature = JSON.stringify({
      currency: Math.floor(state.currency),
      damage: player.damage,
      moveSpeed: player.moveSpeed,
      capacity: player.capacity,
      cargo: cargoTotal(player.cargo),
      upgrades: player.upgrades,
    });
    if (signature === this.playerSignature) return;
    this.playerSignature = signature;
    this.playerPanel.innerHTML = `<div class="player-summary"><div><span>采矿伤害</span><strong>${player.damage.toFixed(1)}</strong></div><div><span>移动速度</span><strong>${player.moveSpeed.toFixed(0)}</strong></div><div><span>运输容量</span><strong>${cargoTotal(player.cargo)}/${player.capacity}</strong></div></div><div class="upgrade-grid">${PLAYER_UPGRADES.map((upgrade) => {
      const price = getPlayerUpgradePrice(state, upgrade);
      const disabled = state.currency < price;
      return `<button class="upgrade-button" data-upgrade="${upgrade}" ${disabled ? 'disabled' : ''}><span>${PLAYER_UPGRADE_LABELS[upgrade]} Lv.${player.upgrades[upgrade]}</span><b>¤ ${price}</b>${disabled ? `<small>缺少 ${price - state.currency}</small>` : ''}</button>`;
    }).join('')}</div>`;
  }

  private renderShop(state: SimulationState): void {
    const signature = JSON.stringify({
      currency: Math.floor(state.currency),
      counts: ROBOT_TYPES.map((type) => state.robots.filter((robot) => robot.type === type).length),
      unlocks: ROBOT_TYPES.map((type) => isRobotUnlocked(state, type)),
    });
    if (signature === this.shopSignature) return;
    this.shopSignature = signature;
    this.shopPanel.innerHTML = ROBOT_TYPES.map((type) => {
      const config = GAME_CONFIG.robots[type];
      const price = getRobotPrice(state, type);
      const unlocked = isRobotUnlocked(state, type);
      const disabled = !unlocked || state.currency < price;
      const count = state.robots.filter((robot) => robot.type === type).length;
      const reason = !unlocked ? '科技未解锁' : state.currency < price ? `缺少 ${price - state.currency}` : '立即部署';
      return `<article class="shop-card"><div><i style="background:#${config.color.toString(16)}"></i><strong>${config.displayName}</strong><span>已拥有 ${count}</span></div><p>伤害 ${config.damage} · 速度 ${config.moveSpeed} · 容量 ${config.capacity}</p><button class="shop-button" data-buy-robot="${type}" ${disabled ? 'disabled' : ''}>¤ ${price} · ${reason}</button></article>`;
    }).join('');
  }

  private renderTech(state: SimulationState): void {
    const signature = JSON.stringify({
      currency: Math.floor(state.currency),
      levels: GAME_CONFIG.tech.nodes.map((node) => getTechLevel(state, node.id)),
    });
    if (signature === this.techSignature) return;
    this.techSignature = signature;
    this.techPanel.innerHTML = GAME_CONFIG.tech.nodes.map((node) => {
      const level = getTechLevel(state, node.id);
      const price = getTechPrice(state, node.id);
      const prerequisiteMet = hasTechPrerequisite(state, node.id);
      const atMax = level >= node.maxLevel;
      const disabled = !prerequisiteMet || atMax || state.currency < price;
      const reason = atMax ? '已完成' : !prerequisiteMet ? `需要 ${node.prerequisite}` : state.currency < price ? `缺少 ${price - state.currency}` : `¤ ${price}`;
      return `<article class="tech-node ${prerequisiteMet ? '' : 'locked'}"><span>${node.branch}</span><strong>${node.displayName}</strong><small>Lv.${level}/${node.maxLevel}</small><button class="tech-button" data-buy-tech="${node.id}" ${disabled ? 'disabled' : ''}>${reason}</button></article>`;
    }).join('');
  }

  private renderSettlement(state: SimulationState): void {
    const active = state.stage.status !== 'active';
    this.settlement.classList.toggle('active', active);
    if (!active) return;
    this.settlementTitle.textContent = state.stage.result === 'boss-failure' ? 'BOSS 挑战失败 · 回退一层' : state.stage.result === 'boss-success' ? `BOSS 击破 · 奖励 ${GAME_CONFIG.boss.bonusCurrency} 金币` : `第 ${state.stage.level} 层清理完成`;
  }
}
