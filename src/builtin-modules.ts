import { ModuleRegistry } from "./registry.ts";
import { budgetLoop } from "./budget-loop.ts";
import { runLoop } from "./loop.ts";
import { fullHistory, hideFirstRead, slidingWindow } from "./context.ts";
import { mockModel } from "./model.ts";
import { authorizeTool, permissionPolicies } from "./permission.ts";
import { SessionLog } from "./session.ts";
import { runPlanThenAct } from "./orchestration.ts";

export function createRegistry() {
  const registry = new ModuleRegistry();
  registry.register("loop", {
    id: "react-loop", title: "ReAct 循环", description: "每轮根据模型的回答执行工具或结束，单个循环最多 8 轮。",
    create: () => runLoop,
  });
  registry.register("loop", {
    id: "budget-loop", title: "步数预算循环", description: "每次模型调用计 1 步。检查、执行和复核共用预算，已执行的工具不会回滚。",
    parameter: { key: "maxSteps", label: "总步数", min: 1, max: 32, initial: 3 },
    create: budgetLoop,
  });
  registry.register("context", {
    id: "full-history", title: "完整历史", description: "每轮传入完整的会话记录。", create: () => fullHistory,
  });
  registry.register("context", {
    id: "hide-first-read", title: "第 2 轮隐藏首次读取", description: "仅第 2 轮隐藏首次读取请求和结果。",
    create: () => hideFirstRead,
  });
  registry.register("context", {
    id: "sliding-window", title: "滑动窗口", description: "保留任务、交接和最近几轮工具调用及结果。完整记录仍在会话中。",
    parameter: { key: "windowSize", label: "保留轮数", min: 1, max: 16, initial: 1 },
    create: slidingWindow,
  });
  registry.register("session", {
    id: "event-log", title: "事件日志", description: "每个会话独立追加事件。", create: () => new SessionLog(),
  });
  registry.register("model", {
    id: "mock-model", title: "教学模型", description: "根据可见上下文模拟下一步。", create: () => mockModel,
  });
  registry.register("tools", {
    id: "typed-tools", title: "文件工具", description: "通过当前 Host 读写教学文件。",
    create: () => execute => call => {
      if (call.name !== "read_file" && call.name !== "write_file") {
        return { name: call.name, ok: false, output: "Unknown file tool." };
      }
      return execute(call);
    },
  });
  const labels = { allow: "允许读写", "read-only": "只读", "ask-before-write": "写入前询问" };
  for (const id of permissionPolicies) {
    registry.register("permission", {
      id, title: labels[id], description: "工具执行前检查权限，当前策略为" + labels[id] + "。",
      create: () => (call, ask, trusted) => authorizeTool(call, id, ask, trusted),
    });
  }
  registry.register("orchestration", {
    id: "none", title: "单循环", description: "使用一个会话完成任务。",
    create: () => (session, task, runtime) => runtime.loop(session, task, runtime),
  });
  registry.register("orchestration", {
    id: "plan-then-act", title: "先计划再执行", description: "先检查，执行后再派发只读复核。",
    create: () => runPlanThenAct,
  });
  return registry;
}

export const registry = createRegistry();
