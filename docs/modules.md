# 如何替换 Agent 模块

打开工作台，导入[三步修复实验](../examples/window-budget.yaml)，保存后点击「开始一次运行」。也可在仓库根目录运行同一个实验。

```sh
npm run studio:node -- --config examples/window-budget.yaml --check
npm run studio:node -- --config examples/window-budget.yaml
```

## 先观察，再改一个参数

使用单循环、允许读写、无技能和无 MCP。每次都从出错的加法样例开始。

| 总步数 | 窗口轮数 | 预期观察 |
| --- | --- | --- |
| 1 | 1 | 模型请求读取，工具返回减法源码。预算耗尽，未写入 |
| 2 | 1 | 第二步请求写入加法，写入完成后停止。会话中没有最终回答 |
| 3 | 1 | 第三步给出最终回答。此时日志已有 5 条记录，模型仅看到任务和最近一次写入的请求与结果 |
| 3 | 2 | 第三步仍能看到最初读取的代码。模型看到全部 5 条记录 |

**一步的含义**　每次向模型请求下一步计一次，最终回答也计一次。这一步发起的工具调用仍走权限检查并记录结果。达到上限时，已经执行的工具不会被回滚。正好在最后一步完成整个任务算成功。耗尽时网页显示停止原因，Node 输出 `[stopped]` 并返回退出码 2。常规错误返回 1。默认 ReAct 循环保留每个循环最多 8 轮的保护。

**编排的影响**　切换到「先计划再执行」后，三个会话共享同一份预算。上述样例需要 6 步，检查 2 步、主循环 2 步、回读 2 步。计划和汇总是确定性的展示逻辑，不调用模型。即使主循环已经回答，预算不足以完成回读时整个任务仍会显示提前停止。

**窗口的含义**　窗口按工具调用轮数截取，每轮包含请求及其结果。任务、交接、当前技能和工具说明保留。窗口只影响模型输入，完整日志与原始记录编号保持不变。选择右侧「模型上下文」的某一轮，可以看到当时的全局步数和该会话内可见的记录。

## 从配置到运行

1. [接口](../src/registry.ts)中的 `ModuleImplementations` 定义七类实现的类型。`ModuleRegistry` 按模块类别和标识注册、列举和查找实现，拒绝同类重名。
2. [内置注册表](../src/builtin-modules.ts)提供工厂、显示名称、说明、可选整数参数和兼容性检查。工作台侧栏与配置编辑器都从注册表生成选项。只有一个实现且没有参数的模块显示在固定引擎区。
3. [配置校验](../src/agent-config.ts)先检查 v1 结构，逐项查找已注册的实现，运行纯函数 `check` 并检查参数范围。未知标识和不属于当前实现的选项都会被拒绝。切换实现时工作台清理原实现的参数。
4. [组装器](../src/run-agent.ts)核对 Host 提供的技能、MCP 和工具执行器。每次 `run()` 创建独立的模块实例，默认创建新的主会话。编排子任务使用同一个 Loop 和独立会话。内置检查与回读保留专用的只读逻辑，主循环使用所选模型。

| 类别 | 实现职责 | 当前内置标识 |
| --- | --- | --- |
| Loop | 控制每轮执行和停止条件 | `react-loop`、`budget-loop` |
| Model | 从可见上下文返回工具请求或最终回答，支持异步返回 | `mock-model` |
| Context | 组装可见记录、隐藏编号和扩展信息 | `full-history`、`hide-first-read`、`sliding-window` |
| Tools | 将 Host 的执行器包装成当前工具集 | `typed-tools` |
| Session | 提供追加与读取记录的接口 | `event-log` |
| Permission | 在工具执行前决定放行、询问或拒绝 | `allow`、`ask-before-write`、`read-only` |
| Orchestration | 调用选定的 Loop，管理子任务和阶段记录 | `none`、`plan-then-act` |

## 注册一个新实现

例如，在 `createRegistry()` 返回前加入以下代码，即可提供一个只展示任务与交接的教学对照组。把 `selectContext` 加入文件顶部从 `./context.ts` 的导入列表。重启服务或重新构建后，工作台会自动列出该策略。

```ts
registry.register("context", {
  id: "task-only",
  title: "仅任务与交接",
  description: "观察模型看不到所有工具结果时会做什么。",
  check: modules => modules.loop === "budget-loop" ? undefined : "请搭配步数预算循环。",
  create: () => (history, turn, extensions) =>
    selectContext(history, turn, "task-only", extensions,
      event => event.type === "tool_call" || event.type === "tool_result"),
});
```

选择单循环和 3 步预算。模型每轮都看不到上次读取结果，因此连续读 3 次后停止。整个会话仍记录这 3 次读取。测试时也可用 `createRegistry()` 生成独立注册表，作为可选参数传给 `parseAgentFile`、`validateAgent` 和 `buildAgent`，避免修改默认实例。见[替换测试](../apps/studio/tests/registry.test.mjs)。

注册属于开发阶段的受信代码。配置只能选择当前应用已经注册的实现，不能指定脚本、模块路径或安装命令。交换配置时，接收端也需要注册对应标识。真实模型、外部 Agent 和桌面项目权限仍由未来的适配器与 Host 实现。
