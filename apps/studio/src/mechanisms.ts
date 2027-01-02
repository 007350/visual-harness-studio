import type { SessionEvent } from "../../../src/session.ts";
import type { ContextTurn, LoopActivity } from "../../../src/loop.ts";
import type { PhaseId } from "../../../src/orchestration.ts";
import type { ModuleId } from "./modules.ts";

export const lessons = {
  context: [
    "装入 · 新记录进入窗口",
    "压缩 · 合并旧记录",
    "移出 · 为新内容留出空间",
  ],
  model: ["输入 · 读取当前会话", "推理 · 逐层处理信息", "输出 · 提议调用工具"],
  tools: ["定位 · 接收工具请求", "加工 · 执行写入", "复位 · 返回结果"],
  session: ["追加 · 记录任务", "追加 · 记录工具调用", "追加 · 保存工具结果"],
  permission: ["询问 · 等待授权", "允许 · 解锁并开门", "拒绝 · 闭锁并拦截"],
  orchestration: [
    "分派 · 规划子任务",
    "切换 · 交给执行节点",
    "汇总 · 收集任务结果",
  ],
  host: ["启动 · 接收任务", "监听 · 显示工具调用", "回显 · 收到执行结果"],
} as const;
export type Instrument = keyof typeof lessons;
export type Demo = { id: Instrument; stage: number; playing: boolean };
export type Motion = {
  events: readonly SessionEvent[];
  running: boolean;
  demo: Demo | null;
  separated: boolean;
  activity: LoopActivity | null;
  permission: Extract<LoopActivity, { kind: "permission" }> | null;
  context?: ContextTurn;
  phase?: PhaseId;
};

const samples: SessionEvent[] = [
  { type: "task", text: "Fix add.js" },
  { type: "tool_call", name: "write_file", args: { path: "add.js" } },
  { type: "tool_result", name: "write_file", ok: true, output: "ok" },
];

export function displayLog(
  events: readonly SessionEvent[],
  stage: number | null,
) {
  return stage === null ? events : samples.slice(0, stage + 1);
}

export function eventText(event: SessionEvent) {
  switch (event.type) {
    case "task":
      return "TASK  " + Array.from(event.text).slice(0, 13).join("");
    case "handoff":
      return "IN  " + event.name;
    case "tool_call":
      return "> " + event.name;
    case "tool_result":
      return (event.ok ? "OK " : "ERR ") + event.name;
    case "final":
      return "FINAL  done";
  }
}

export function transfersFor({ events, running, activity, phase }: Motion): Partial<Record<ModuleId, number>> {
  if (!running) return {};
  const transfers: Partial<Record<ModuleId, number>> = {};
  if (phase) transfers.orchestration = phase === "verify" ? 1 : -1;
  switch (activity?.kind) {
    case "context":
      return { ...transfers, context: 1, model: -1 };
    case "permission":
      return { ...transfers, model: 1, permission: -1 };
    case "tool":
      return { ...transfers, permission: 1, tools: -1 };
    case "result":
      return { ...transfers, ...(activity.executed ? { tools: 1 } : { permission: 1 }), session: -1 };
  }
  return events.at(-1)?.type === "task" ? { ...transfers, host: 1, session: -1 } : transfers;
}

// Explanations for the three stops on each mechanical demonstration.
// They describe concepts, not side effects of the current mock run.
export const notes: Record<Instrument, readonly [string, string, string]> = {
  context: [
    "一张玻片代表一条记录。新记录进入模型本轮可见的窗口。",
    "旧记录可以先合并成摘要，给新内容留出空间。原始日志仍然保留。",
    "移出窗口的内容不会发给模型，但仍能从 Session 中找回。",
  ],
  model: [
    "芯片收到任务和已有记录，先查看上一次工具调用的结果。",
    "亮起的方格表示处理进度。这里用演示动画说明推理阶段。",
    "模型提出调用请求，Loop 决定接下来是否执行。",
  ],
  tools: [
    "工具先接收目标路径和写入内容，机械臂移到工位上方。",
    "主轴下探表示写入。在实际课程任务中，改动只发生在内存工作区。",
    "机械臂抬起复位。工具把成功或失败的结果交回 Loop。",
  ],
  permission: [
    "黄灯代表等待决定。接下来展示允许和拒绝两种可能的结果。",
    "绿灯亮起，手柄转动，门锁放行这次请求。",
    "红灯代表另一种决定。门保持锁定，工具不会执行。",
  ],
  orchestration: [
    "中心节点把任务拆成更小的工作，并选定一个执行节点。",
    "转盘更换执行节点，亮起的通道表示任务发往哪里。",
    "各节点交回结果，中心节点合并信息，再交回主循环。",
  ],
  session: [
    "打印机先记下任务。给每一条记录分配连续的序号。",
    "工具请求写入新的一行。发出请求时还不知道执行结果。",
    "执行结果单独追加，保留原来的请求，以便之后复查。",
  ],
  host: [
    "工作室接收用户输入，把任务交给 Loop。",
    "终端订阅会话更新，显示模型刚提出的工具请求。",
    "终端显示工具结果。实际运行时还会同步显示最终回答。",
  ],
};
