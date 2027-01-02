<h1 align="center">
  <img src="docs/images/orbit.png" alt="" width="32" align="absmiddle">
  Visual Harness Studio
</h1>

<p align="center">
  在 3D 工作台里组装 Agent，逐轮对照模型输入、工具调用和执行结果。
</p>

<p align="center">
  <a href="#快速开始">快速开始</a> · <a href="#动手实验">动手实验</a> · <a href="docs/studio.md">工作台指南</a> · <a href="docs/modules.md">模块开发</a>
</p>

![工作室运行截图，左侧选择引擎和扩展，中间的 3D 圆盘展示模块协作，右侧记录工具调用和模型上下文](docs/images/studio.jpg)

一个加法函数把 `a + b` 写成了 `a - b`。Agent 怎么发现错误？谁批准它改文件？改完又怎么确认？

**Visual Harness Studio** 用这个小任务演示 Agent Harness 的工作过程。你可以拆开圆盘上的模块，沿着发光的管线追踪一次调用，也可以换掉某个模块，用同一个任务比较结果。

## 快速开始

安装 **Node.js 22.12+ 或 24 LTS**。工作台使用内置教学模型，无需 API 密钥。

```bash
git clone https://github.com/007350/visual-harness-studio.git
cd visual-harness-studio
npm ci
npm run studio
```

打开 [localhost:5173](http://localhost:5173)，点击右侧的 **「开始一次运行」**。浏览器每次都会重置内存里的 `add.js`，不会改动本地项目。

| 想观察什么 | 在工作台里试一试 |
| --- | --- |
| 谁决定能不能写文件？ | 把 **Permission** 设为「写入前询问」，拒绝一次，看看会话里记录了什么。 |
| 为什么模型会重复读取？ | 把 **Context** 设为「第 2 轮隐藏首次读取」，对比前两轮模型看到的内容。 |
| 谁来复核改动？ | 选择 **Skills** 的「修复并复核」，打开 **MCP**，观察只读工具 `check_add` 的返回值。 |

## 动手实验

### 会话里有 5 条记录，为什么模型只能看到 3 条？

1. 打开顶部的 **「Agent 配置」**，导入仓库里的 [三步修复实验](examples/window-budget.yaml)，点击「保存并使用」。
2. 运行一次，在右侧「模型上下文」选第 3 轮。窗口只保留最近一轮工具调用，模型能看到任务、写入请求和写入结果。更早的读取请求和结果仍保存在会话中。
3. 把 **保留轮数** 从 1 改成 2，再跑一次。第 3 轮的模型现在能看到全部 5 条记录。

<p align="center">
  <a href="docs/images/agent.png"><img src="docs/images/agent.png" width="65%" alt="三步修复实验的配置，总步数为 3，滑动窗口保留 1 轮"></a>
  <a href="docs/images/context.png"><img src="docs/images/context.png" width="31%" alt="第 3 轮的上下文对照，5 条会话记录中有 2 条被隐藏"></a>
</p>

<details>
<summary><strong>在终端复现这个实验</strong></summary>

浏览器和 Node Host 共用一份配置。第一条命令只校验配置，第二条在临时目录中运行任务。

```bash
npm run studio:node -- --config examples/window-budget.yaml --check
npm run studio:node -- --config examples/window-budget.yaml
```

第 3 步会输出 `[window] hidden [2,3]`。也可以把文件路径换成工作台导出的 YAML 或 JSON。任务结束后，Node Host 自动清理临时目录。

</details>

## 继续探索

| 方向 | 入口 |
| --- | --- |
| 从零学 Harness | [第一课 · 循环如何停止](docs/lessons/01-loop.md) · [第二课 · 模型与工具如何分工](docs/lessons/02-tools.md) |
| 试试其他组合 | [工作台指南](docs/studio.md) · [加法审查员配置](examples/agent.yaml) · [内置技能](skills) |
| 开发自己的模块 | [七类模块与注册示例](docs/modules.md) · [注册表](src/registry.ts) · [组装器](src/run-agent.ts) |
| 了解运行环境 | [浏览器、Node Host 与桌面端规划](docs/runtime.md) |

浏览器版和 Node Host 目前都使用教学样例。桌面端与真实项目接入仍在规划中。
