# Visual Harness Studio

边做边学的可视化 Agent Harness。现在做到第 2 课：模型提出工具调用，harness 去执行。

不需要 API 密钥，也不使用 LangChain / LangGraph。模型是本地的 `mock-model`。

## 课程

- 第 1 课：[`docs/lessons/01-loop.md`](docs/lessons/01-loop.md) — Loop、Model、Session
- 第 2 课：[`docs/lessons/02-tools.md`](docs/lessons/02-tools.md) — 加上 Tools

第 2 课建议按这个顺序看代码：

1. `src/session.ts` — 日志里现在也有工具调用和工具结果
2. `src/model.ts` — mock 模型只提议，不改文件
3. `src/tools.ts` — 真正读写 `fixtures/workspace`
4. `src/loop.ts` — 执行工具，把结果写回日志，再继续
5. `src/main.ts` — 重置样例工作区并跑修 bug 任务

## 运行

需要 Node.js 22 或更新版本。

```bash
npm start
```

也可以自己传入任务：

```bash
npm start -- "Fix add.js so add(a, b) returns a + b"
```

从仓库根目录直接跑也可以：

```bash
node --experimental-strip-types src/main.ts
```
