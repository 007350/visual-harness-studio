# Visual Harness Studio

边做边学的可视化 Agent Harness。课程代码还在 `src/`。画布第一层是浏览器里的 3D 工作室。

不需要 API 密钥，也不使用 LangChain / LangGraph。

浏览器版用于教学和实验。桌面工作版仍在规划中。详见[两种运行环境](docs/runtime.md)。

## 课程代码

- 第 1 课：[`docs/lessons/01-loop.md`](docs/lessons/01-loop.md)
- 第 2 课：[`docs/lessons/02-tools.md`](docs/lessons/02-tools.md)

```bash
npm start
```

## 3D 工作室

建议使用 Node.js 22.12+ 或 24 LTS。先安装依赖，再启动画布：

```bash
npm install
npm run studio
```

浏览器打开 [http://localhost:5173](http://localhost:5173)。

- 拖动旋转，滚轮缩放，右键拖动平移。点击模块或名称聚焦，再次点击返回。按 Esc 或点击“重置视角”回到初始全景。
- 点击顶部“标签”显示或隐藏名称。左右面板可独立收起，窄屏上一次展开一侧。
- 点击“开始一次运行”，观察模拟模型提出读写请求、工具返回结果、会话追加记录。管线上的光点表示数据方向，Loop 每收到一个新事件就会产生一次脉冲。
- 示例使用浏览器内存中的 `add.js`。每次点击运行都会重置文件、会话和逐轮记录。默认配置和 `npm start` 都保留第 2 课的六条会话记录。

### Agent 配置 v1

1. 点顶部机器人按钮「Agent 配置」。可以直接保存当前工作台的组合，也可以点「新建 Agent」从默认值开始。
2. 填写名称，选择策略、视图、技能和 MCP。点「保存并使用」后，顶部显示当前名称。再次点击可以切换、重命名、恢复默认值或删除。运行和等待审批期间锁定配置。
3. 工作台里的调整立即生效，橙点表示尚未保存。刷新会恢复该浏览器在当前站点上最后保存的配置。换设备或清理浏览器数据前，先选择 YAML 或 JSON 导出。
4. 试着导入[加法审查员](examples/agent.yaml)。导入只更新预览，同名配置自动加编号。确认使用后，点击「开始一次运行」，观察只读检查、主循环和回读。关闭预览不会改变工作台。

格式、兼容性和 Host 权限边界见[运行环境说明](docs/runtime.md)。文件不包含任务、会话或审批记录。

### 动手替换 Loop 和 Context

导入[三步修复实验](examples/window-budget.yaml)，选择「保存并使用」。默认窗口只保留最近一轮工具调用。执行后查看右栏「模型上下文」的第三轮，原始记录中的首次读取仍在，模型看到的只有任务和写入记录。把左栏总步数调为 1 再运行，观察只读了一次就停止的过程。

[模块接口、注册与组装说明](docs/modules.md)包含七类模块清单、实验对照表和自定义 Context 示例。浏览器与 Node 使用同一份注册表定义。

### 对照运行模块

在左侧“引擎”选择策略，再从右侧启动任务。窄屏上可用两侧按钮切换面板。

| 模块 | 操作与观察 |
| --- | --- |
| Loop | 使用 ReAct，或切换到「步数预算循环」设置 1–32 步。检查、执行、复核共用预算。每次模型调用计一步，耗尽后保留工具执行结果。 |
| Context | 在单循环下分别选择“完整历史”和“第 2 轮隐藏首次读取”。前者读一次再写，后者读两次再写。“模型上下文”可以点击任一轮，对照原始记录、模型可见的条目和下一步。第 2 轮隐藏的两条记录仍留在会话里，第 3 轮起恢复完整历史。 |
| Permission | “只读”会拒绝写入并在会话中记录失败。“写入前询问”会暂停在授权提示，收起侧栏后也可以决定。允许时实际写入一次，拒绝时 `add.js` 保持原样。 |
| Orchestration | 选择“先计划再执行”预设，或直接切换编排策略。工作室先运行只读检查子任务，把读到的内容交给主循环，执行后再派发独立的只读回读。各阶段共享本次运行的内存工作区，子任务各有自己的会话。主循环的写入仍由 Permission 决定。可在“编排记录”中展开查看各阶段的日志和汇总。 |

### Skills 与 MCP 实验

从左栏「扩展」选择技能，切换 MCP 开关。也可点击圆盘前方的 Skills 卡槽循环切换，或点击 MCP 插座连接和断开。运行期间锁定配置。点击「模型上下文」中的具体轮次，可以看到实际传入的技能指令与工具说明。

选择「自主运行」「完整历史」「允许读写」，对比下面的工具调用。

| 技能 | MCP 断开 | MCP 已连接 |
| --- | --- | --- |
| 不加载 | 读 → 写 | 读 → 写 → check_add |
| 只读审查 | 读，报告使用了减法 | 读 → check_add，报告减法，文件保持原样 |
| 修复并复核 | 读 → 写 → 再读 | 读 → 写 → check_add，确认加法 |

[只读审查](skills/review-add/SKILL.md)和[修复并复核](skills/fix-and-verify/SKILL.md)是随应用打包的教学技能。主循环读取技能全文，模拟模型根据技能名选择预设动作。修改 Markdown 不会让模拟模型自动理解新流程。子任务不继承主循环的技能。

MCP 使用官方 TypeScript SDK。网页在内存中完成初始化、工具发现和调用，未连接外部服务器。内置的只读工具 `check_add` 只检查样例函数的源码形式，不执行 JavaScript 或项目测试。审批被拒绝后不会继续写入。

### Node 跨进程实验

在仓库根目录任选一条命令。每次都用临时目录里的样例文件，执行结束自动清理。MCP 服务使用独立的 Node 进程和标准输入输出。

```sh
npm run studio:node
npm run studio:node -- --skill review-add
npm run studio:node -- --read-only
npm run studio:node -- --config examples/agent.yaml --check
npm run studio:node -- --config examples/agent.yaml
npm run studio:node -- --config examples/window-budget.yaml
```

可将示例路径换成工作台导出的文件。`--check` 仅校验和打印有效配置，不启动 MCP 或执行任务。`--config` 与 `--skill` 互斥，`--read-only` 可以进一步禁止写入。选用「写入前询问」时需要在交互终端输入 `y`，无交互终端时自动拒绝。

### 拆解与演示

选中任意模块，点“拆解”观察各层结构，再点“合拢”复位。Loop 外围的七个模块各有三步演示。第一次运行前，点选外围模块会自动演示，开启系统减少动态效果时停在第一步。底部可以暂停、上一步、下一步或重播，右侧说明跟随当前步骤。

任务运行时，演示自动退出。任务结束后，选择模块可以查看本次记录，点击“演示工作原理”可重新进入教学模式。关闭演示即可恢复本次记录。演示使用独立样例，不会执行工具或写入会话。

| 模块 | 可以观察什么 |
| --- | --- |
| Context | 玻片演示装入、压缩和移出。实际实验在第 2 轮移出两条记录 |
| Model | 计算单元依次亮起，说明读取输入、推理、提出工具调用三个阶段 |
| Tools | 双关节机械臂定位、主轴下探、复位。读写动作的下探深度不同 |
| Session | 纸带按事件逐行出纸，显示最近六条记录 |
| Permission | 黄灯等待，绿灯开锁，红灯拦截。运行中的权限状态驱动门锁，只有获准的调用会启动机械臂 |
| Orchestration | 转盘随只读检查、主循环、回读验证和汇总切换执行节点 |
| Host | 终端同步显示任务、工具调用、结果和结束状态 |

在仓库根目录检查类型、运行测试并构建工作室。

```sh
npx tsc -p apps/studio --noEmit
node --experimental-strip-types --test apps/studio/tests/*.mjs
npx vite build --config apps/studio/vite.config.ts
```

启动 `npm run studio` 后，可另开终端执行 `node --experimental-strip-types apps/studio/scripts/check-config.mjs`。这项 Playwright 测试跳过 WebGL 场景，检查配置的保存、切换、文件交换和多标签页冲突。使用自定义端口时设置 `STUDIO_URL`。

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
