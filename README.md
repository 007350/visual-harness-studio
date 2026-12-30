# Visual Harness Studio

边做边学的可视化 Agent Harness。现在只有第 1 课：把最小循环拆成 Loop、Model、Session。

不需要 API 密钥，也不使用 LangChain / LangGraph。模型是本地的 `mock-model`。

## 第 1 课

先读 [`docs/lessons/01-loop.md`](docs/lessons/01-loop.md)，再按这个顺序看代码：

1. `src/session.ts` — 只追加的会话日志
2. `src/model.ts` — mock 模型怎样发出下一步
3. `src/loop.ts` — 循环怎样读日志、写日志、停止
4. `src/main.ts` — 跑一个 mock 任务

## 运行

需要 Node.js 22 或更新版本。

```bash
npm start
```

也可以自己传入任务：

```bash
npm start -- "Explain what an agent loop does"
```

从仓库根目录直接跑也可以：

```bash
node --experimental-strip-types src/main.ts
```
