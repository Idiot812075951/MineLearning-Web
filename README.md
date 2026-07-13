# MineLearning-Web

MineLearning v0.3“矿洞远征”是一个使用 Phaser 4、TypeScript、Vite 和 Vitest 制作的纯前端挖矿生产模拟。

## 运行

需要 Node.js 22 和 npm：

```bash
npm install
npm run dev
```

Windows PowerShell 如果阻止 `npm.ps1`，使用：

```powershell
npm.cmd install
npm.cmd run dev
```

## 操作

- WASD 或方向键：移动主角。
- 靠近矿脉按住空格：主角采矿。
- 主角靠近散落矿物自动拾取，靠近仓库卸货点自动卸货。
- 暂停、1×、5×、20×：控制统一模拟时间，暂停会冻结 BOSS 倒计时。
- 底部标签页：升级主角、购买机器人、研发科技。

## 玩法闭环

矿脉受到伤害后被击碎，在世界中生成散落矿物；主角、挖矿机器人或运输机器人拾取矿物并运回仓库。处理机按矿物类型消耗独立加工时间并转换为货币。货币用于主角升级、机器人购买和科技研发。

普通矿层在所有矿脉被击碎且场上、单位携带中的资源全部运回后结算。每 5 层为限时 BOSS 核心矿脉；成功后进入下一层并获得奖励，超时后保留经济与升级并回退一层。

机器人职业：

- OREBUDDY-07：高伤害近距离采矿，兼顾少量运输。
- HAULER-01：无采矿能力，高速大容量运输。
- RANGER-03：远程箭矢攻击，可通过科技解锁火焰和冰冻。
- BLASTER-05：低攻速范围爆破。
- ENGINEER-02：驻守处理机并提供有上限的加工速度加成。

## 架构

- `src/config/gameConfig.ts`：关卡、矿种、BOSS、单位、经济、科技、状态和表现数值。
- `src/core/StageManager.ts`：关卡生成、结算、BOSS 成败和层数推进。
- `src/core/FieldResourceSystem.ts`：矿脉伤害、击碎和散落资源生成。
- `src/core/RobotSystem.ts`：机器人职业、目标、采矿、攻击、拾取和运输。
- `src/core/PlayerCharacter.ts`：主角输入、移动、采矿、拾取和卸货。
- `src/core/ProcessorSystem.ts`：分类型加工、货币和工程机器人加成。
- `src/core/EconomySystem.ts`：购买机器人和主角升级。
- `src/core/TechTreeSystem.ts`：科技前置、价格、等级和即时效果。
- `src/core/StatusEffectSystem.ts`：火焰持续伤害和冰冻易伤。
- `src/core/simulation.ts`：单一固定时间步入口。
- `src/game`：Phaser 图形、输入、动画和 DOM 展示，不修改核心资源。

## 验证

```bash
npm run typecheck
npm run test
npm run build
```

Vite 的 GitHub Pages `base` 保持为 `/MineLearning-Web/`。
