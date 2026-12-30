# Visual Harness Studio

这是给初学者看的最小循环。它只做三件事：读任务、让模型决定下一步、在最终回答处停止。

不需要 API 密钥，也不使用 LangChain / LangGraph。模型是本地的 `mockModel`。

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
node --experimental-strip-types src/loop.ts
```

读代码时从 `src/loop.ts` 开始。先看 `runLoop`，再看 `mockModel`。
