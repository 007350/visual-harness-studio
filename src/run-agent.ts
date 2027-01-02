import { validateAgent, type AgentConfig } from "./agent-config.ts";
import { registry } from "./builtin-modules.ts";
import type { ModuleKind, ModuleRegistry, Runtime } from "./registry.ts";
import type { LoopRuntime } from "./loop.ts";
import type { Phase } from "./orchestration.ts";
import type { Session } from "./session.ts";
import { hasAddCheck } from "./add-check.ts";

export type HostBindings = Omit<LoopRuntime,
  "context" | "authorize" | "contextPolicy" | "permissionPolicy" | "askModel" | "handoff">;

export function buildAgent(config: AgentConfig, bindings: HostBindings, catalog: ModuleRegistry = registry) {
  const { modules, options, extensions } = validateAgent(config, catalog);
  if (bindings.skill?.name !== extensions.skills[0]) throw new Error("当前技能与配置不一致。");
  if (Boolean(bindings.mcp) !== Boolean(extensions.mcp.length) ||
      (bindings.mcp && (!bindings.mcp.bundledChecker || !hasAddCheck(bindings.mcp.tools)))) {
    throw new Error("当前环境没有匹配的 MCP 检查服务。");
  }
  if (typeof bindings.executeTool !== "function") throw new Error("当前环境缺少工具执行器。");

  function create<K extends ModuleKind>(kind: K) {
    const entry = catalog.resolve(kind, modules[kind]);
    const p = entry.parameter;
    return entry.create(p ? options?.[p.key] ?? p.initial : 0);
  }

  // A builder can be reused, but a new run must never inherit a budget or a session.
  function run(task: string, onPhase?: (phase: Phase) => void, session?: Session) {
    const runtime: Runtime = {
      ...bindings,
      loop: create("loop"),
      context: create("context"),
      askModel: create("model"),
      authorize: create("permission"),
      executeTool: create("tools")(bindings.executeTool),
      createSession: () => create("session"),
    };
    return create("orchestration")(session ?? runtime.createSession(), task, runtime, onPhase);
  }
  return { run };
}

// Preserve the v1 entry point for callers that already own a session.
export function runAgent(
  config: AgentConfig, session: Session, task: string, bindings: HostBindings, onPhase?: (phase: Phase) => void,
) {
  return buildAgent(config, bindings).run(task, onPhase, session);
}
