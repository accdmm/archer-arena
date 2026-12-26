# 模拟层用纯 TS、固定 60Hz 步进，与 Phaser 解耦

游戏规则全部放在 `src/sim/`：不依赖 Phaser 与 DOM 的纯 TS，固定 60Hz 逻辑步 + 累加器（单帧上限 100ms），带种子 RNG，由 `stepMatch(state, playerIntent, dt)` 推进并吐出事件；Phaser 只做渲染、输入和 UI。这样规则可以脱离引擎做 Vitest 单测并逐位复现，将来做联机时也能原样搬到 Node 服务端；代价是输入、渲染、AI 之间多出一层接口，且首版不做渲染插值。

## 考虑过的选项

- 直接在 Phaser 场景里写规则：代码更少，但规则与渲染耦合，无法单测，也搬不到服务端。
- 用 Phaser 物理引擎做碰撞：省事，但规则会绑定引擎，脱离 Phaser 就测不了。
