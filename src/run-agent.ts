import { validateAgent, type AgentConfig } from "./agent-config.ts";
import { runLoop, type LoopRuntime } from "./loop.ts";
import { mockModel } from "./model.ts";
import { runPlanThenAct, type Phase } from "./orchestration.ts";
import type { SessionLog } from "./session.ts";
import { hasAddCheck } from "./add-check.ts";

export type HostBindings = Omit<LoopRuntime, "contextPolicy" | "permissionPolicy" | "askModel" | "handoff">;

// Each host resolves its own bundled skill and MCP connection before starting.
export function runAgent(
  config: AgentConfig,
  session: SessionLog,
  task: string,
  bindings: HostBindings,
  onPhase?: (phase: Phase) => void,
) {
  const { modules, extensions } = validateAgent(config);
  if (bindings.skill?.name !== extensions.skills[0]) throw new Error("当前技能与配置不一致。");
  if (Boolean(bindings.mcp) !== Boolean(extensions.mcp.length) ||
      (bindings.mcp && (!bindings.mcp.bundledChecker || !hasAddCheck(bindings.mcp.tools)))) {
    throw new Error("当前环境没有匹配的 MCP 检查服务。");
  }
  const runtime: LoopRuntime = {
    ...bindings, askModel: mockModel,
    contextPolicy: modules.context, permissionPolicy: modules.permission,
  };
  return modules.orchestration === "plan-then-act"
    ? runPlanThenAct(session, task, runtime, onPhase)
    : runLoop(session, task, runtime);
}
