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

### 拆解与演示

选中任意模块，点“拆解”观察各层结构，再点“合拢”复位。Loop 外围的七个模块各有三步演示。第一次运行前，点选外围模块会自动演示，开启系统减少动态效果时停在第一步。底部可以暂停、上一步、下一步或重播，右侧说明跟随当前步骤。

任务运行时，演示自动退出。任务结束后，选择模块可以查看本次记录，点击“演示工作原理”可重新进入教学模式。关闭演示即可恢复本次记录。演示使用独立样例，不会执行工具或写入会话。

| 模块 | 可以观察什么 |
| --- | --- |
| Context | 玻片的装入、压缩和移出。实际课程循环仍读取完整日志 |
| Model | 计算单元依次亮起，说明读取输入、推理、提出工具调用三个阶段 |
| Tools | 双关节机械臂定位、主轴下探、复位。读写动作的下探深度不同 |
| Session | 纸带按事件逐行出纸，显示最近六条记录 |
| Permission | 黄灯等待，绿灯开锁，红灯拦截。两种决定仅作演示 |
| Orchestration | 转盘切换执行节点，最后汇总。演示不会创建子任务 |
| Host | 终端同步显示任务、工具调用、结果和结束状态 |

在仓库根目录检查类型、运行测试并构建工作室。

```sh
npx tsc -p apps/studio
node --experimental-strip-types --test apps/studio/tests/*.mjs
npx vite build --config apps/studio/vite.config.ts
```

### 建模与截图

圆盘底座、Host 外壳和 Session 打印机外壳由 Blender 脚本生成，导出到 `apps/studio/public/models/`。修改脚本后在仓库根目录重新生成：

```sh
blender --background --python apps/studio/blender/build_platform.py -- apps/studio/public/models/platform.glb
blender --background --python apps/studio/blender/build_host.py -- apps/studio/public/models/host.glb
blender --background --python apps/studio/blender/build_printer.py -- apps/studio/public/models/printer.glb
```

工作室在启动时用内置的虚拟灯箱生成环境反射贴图，无需下载 HDR 文件。

用 Playwright 截图检查画面，可选缩放到某个模块、拆解或运行一次任务；`--hide` 可按对象名或材质色临时隐藏某些部件，用来排查画面问题：

```sh
node apps/studio/scripts/shot.mjs apps/studio/shots/studio.png --click host --explode --run
node apps/studio/scripts/shot.mjs apps/studio/shots/check.png --hide=Grooves,color:e2e6ea
```

截图前请先启动 `npm run studio`。首次使用可执行 `npx playwright install chromium`，也可用 `CHROMIUM_PATH` 指定本机 Chromium 路径。`--run` 默认等任务结束，追加 `--run-wait 2000` 可在运行过程中取样。页面报错或任务失败时脚本以非零状态退出。
