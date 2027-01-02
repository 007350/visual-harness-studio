/** The harness asks for a model step, authorizes tools, and records their results. */
import { CHECK_ADD_TOOL, hasAddCheck } from "./add-check.ts";
import { buildContext, type ContextEngine, type ContextInput, type ContextPolicy } from "./context.ts";
import type { WorkspaceMcp } from "./mcp.ts";
import type { ModelStep } from "./model.ts";
import { authorizeTool, type PermissionEngine, type PermissionPolicy, type ToolCall } from "./permission.ts";
import { readFinalAnswer, type Session, type SessionEvent } from "./session.ts";
import type { Skill } from "./skills.ts";

const MAX_TURNS = 8;

export type ToolResult = { name: string; ok: boolean; output: string };
export type ContextTurn = ContextInput & { step: ModelStep; budget?: { used: number; limit: number } };
export type LoopActivity =
  | { kind: "context"; input: ContextInput }
  | { kind: "permission"; state: "pending" | "allowed" | "denied"; call: ToolCall }
  | { kind: "tool"; call: ToolCall }
  | { kind: "result"; executed: boolean };

export type LoopRuntime = {
  askModel: (events: readonly SessionEvent[], input: ContextInput) => ModelStep | Promise<ModelStep>;
  executeTool: (call: ToolCall) => ToolResult | Promise<ToolResult>;
  context?: ContextEngine;
  authorize?: PermissionEngine;
  contextPolicy?: ContextPolicy;
  permissionPolicy?: PermissionPolicy;
  handoff?: ToolResult;
  skill?: Skill;
  mcp?: WorkspaceMcp;
  askPermission?: (call: ToolCall) => Promise<boolean>;
  onTurn?: (turn: ContextTurn) => void;
  onActivity?: (activity: LoopActivity) => void;
  onUpdate?: (events: readonly SessionEvent[], status: "running" | "stopped") => void;
  pauseMs?: number;
};

export type LoopEngine = (session: Session, task: string, runtime: LoopRuntime) => Promise<string>;

export const runLoop: LoopEngine = (session, task, runtime) => runTurns(session, task, runtime);

export class TurnLimitExceeded extends Error {}

export async function runTurns(
  session: Session, task: string, runtime: LoopRuntime, limit = MAX_TURNS,
): Promise<string> {
  session.append({ type: "task", text: task });
  if (runtime.handoff) session.append({ ...runtime.handoff, type: "handoff" });
  runtime.onUpdate?.(session.read(), "running");
  await pause(runtime.pauseMs);

  for (let turn = 1; turn <= limit; turn += 1) {
    const events = session.read();
    const alreadyDone = readFinalAnswer(events);
    if (alreadyDone !== undefined) {
      runtime.onUpdate?.(events, "stopped");
      return alreadyDone;
    }

    const extensions = { skill: runtime.skill, mcpTools: runtime.mcp?.tools };
    const input = runtime.context
      ? runtime.context(events, turn, extensions)
      : buildContext(events, turn, runtime.contextPolicy, extensions);
    const step = await runtime.askModel(input.visible.map(({ event }) => event), input);
    runtime.onTurn?.({ ...input, step });
    if (runtime.onActivity) {
      runtime.onActivity({ kind: "context", input });
      await pause(runtime.pauseMs);
    }

    if (step.kind === "tool_call") {
      const call: ToolCall = { name: step.name, args: step.args };
      session.append({ type: "tool_call", ...call });
      runtime.onUpdate?.(session.read(), "running");

      const mcp = call.name === CHECK_ADD_TOOL && runtime.mcp && hasAddCheck(runtime.mcp.tools)
        ? runtime.mcp
        : undefined;
      const ask = runtime.askPermission;
      const requestApproval = ask && ((request: ToolCall) => {
        runtime.onActivity?.({ kind: "permission", state: "pending", call });
        return ask(request);
      });
      const rejection = runtime.authorize
        ? await runtime.authorize(call, requestApproval, !!mcp?.bundledChecker)
        : await authorizeTool(call, runtime.permissionPolicy, requestApproval, mcp?.bundledChecker);
      runtime.onActivity?.({ kind: "permission", state: rejection ? "denied" : "allowed", call });
      await pause(runtime.onActivity ? runtime.pauseMs : undefined);

      if (!rejection) {
        runtime.onActivity?.({ kind: "tool", call });
        await pause(runtime.pauseMs);
      }
      const result = rejection
        ? { name: call.name, ok: false, output: rejection }
        : await (mcp ? mcp.callTool(call) : runtime.executeTool(call));
      session.append({ type: "tool_result", ...result });
      runtime.onActivity?.({ kind: "result", executed: !rejection });
      if (turn === limit) break;
      runtime.onUpdate?.(session.read(), "running");
      await pause(runtime.pauseMs);
      continue;
    }

    session.append({ type: "final", answer: step.answer });
    runtime.onUpdate?.(session.read(), "stopped");
    return step.answer;
  }

  runtime.onUpdate?.(session.read(), "stopped");
  throw new TurnLimitExceeded("loop stopped: too many turns without a final answer");
}

function pause(ms: number | undefined): Promise<void> {
  if (!ms) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}
