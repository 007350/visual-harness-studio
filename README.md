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

- 拖动旋转，滚轮缩放，右键拖动平移。点击模块或名称聚焦，再次点击返回。按 Esc 或点击“重置视角”回到初始全景。
- 点击顶部“标签”显示或隐藏名称。左右面板可独立收起，窄屏上一次展开一侧。
- 点击“开始一次运行”，观察模拟模型提出读写请求、工具返回结果、会话追加记录。管线上的光点表示数据方向，Loop 每收到一个新事件就会产生一次脉冲。
- 示例使用浏览器内存中的 add.js，每次运行都会重置。预设控制可见模块，当前执行逻辑固定为第 2 课的模拟任务，尚不支持更换引擎。
