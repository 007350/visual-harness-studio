# Visual Harness Studio

边做边学的可视化 Agent Harness。课程代码还在 `src/`。画布第一层是浏览器里的 3D 工作室。

不需要 API 密钥，也不使用 LangChain / LangGraph。

## 课程代码

- 第 1 课：[`docs/lessons/01-loop.md`](docs/lessons/01-loop.md)
- 第 2 课：[`docs/lessons/02-tools.md`](docs/lessons/02-tools.md)

```bash
npm start
```

## 3D 工作室

需要 Node.js 22 或更新版本。先安装依赖，再启动画布：

```bash
npm install
npm run studio
```

浏览器打开 [http://localhost:5173](http://localhost:5173)。

这一层可以：旋转、缩放、平移；悬停时模块浮起并亮起底光；点击模块后镜头拉近并显示说明；收起左右面板。运行、换引擎动画和后面的课还没接上。
