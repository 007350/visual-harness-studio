import { authorizeTool } from "./permission.ts";
import { checkAddSource } from "./add-check.ts";
import { runLoop, type LoopEngine, type LoopRuntime } from "./loop.ts";
import { BUGGY_FILE, mockModel, type ModelStep } from "./model.ts";
import { lastToolResult, SessionLog, type Session, type SessionEvent } from "./session.ts";

export const orchestrationPolicies = ["none", "plan-then-act"] as const;
export type OrchestrationPolicy = (typeof orchestrationPolicies)[number];
export type PhaseId = "plan" | "inspect" | "execute" | "verify" | "summary";
export type Phase = { id: PhaseId; detail: string; events?: readonly SessionEvent[] };

export type OrchestrationRuntime = Omit<LoopRuntime, "askModel" | "handoff"> & {
  askModel?: LoopRuntime["askModel"];
  loop?: LoopEngine;
  createSession?: () => Session;
};

export async function runPlanThenAct(
  session: Session,
  task: string,
  runtime: OrchestrationRuntime,
  onPhase?: (phase: Phase) => void,
) {
  const review = runtime.skill?.name === "review-add";
  onPhase?.({ id: "plan", detail: review ? "检查 add.js → 审查实现 → 回读确认。" : "检查 add.js → 根据检查结果修复 → 回读验证。" });
  if (runtime.pauseMs) await new Promise((resolve) => setTimeout(resolve, runtime.pauseMs));

  const inspection = await readOnlyPhase("inspect", "派发只读子任务，检查 add.js。", "检查结果已交给主循环。", runtime, onPhase);
  const answer = await (runtime.loop ?? runLoop)(session, task, {
    ...runtime,
    handoff: inspection,
    askModel: runtime.askModel ?? mockModel,
    onUpdate(events, status) {
      onPhase?.({ id: "execute", detail: "主循环使用检查结果处理任务。", events });
      runtime.onUpdate?.(events, status);
    },
  });

  const verification = await readOnlyPhase("verify", "派发只读子任务，回读 add.js。", "回读结果已交给编排模块。", runtime, onPhase);
  const operation = verification?.ok ? checkAddSource(verification.output) : "unknown";
  let detail = "回读未确认修复。";
  if (operation === "addition") detail = "回读确认 add.js 已使用加法。";
  else if (review) detail = operation === "subtraction" ? "回读确认 add.js 使用减法。" : "回读未能确认 add.js 的实现。";
  const summary = `${answer} ${detail}`;
  onPhase?.({ id: "summary", detail: summary });
  return summary;
}

async function readOnlyPhase(
  id: "inspect" | "verify",
  task: string,
  done: string,
  runtime: OrchestrationRuntime,
  onPhase?: (phase: Phase) => void,
) {
  const session = runtime.createSession?.() ?? new SessionLog();
  await (runtime.loop ?? runLoop)(session, task, {
    ...runtime,
    skill: undefined,
    async authorize(call, ask, trusted) {
      const denial = await authorizeTool(call, "read-only", undefined, trusted);
      if (denial) return denial;
      return runtime.authorize?.(call, ask, trusted);
    },
    onUpdate(events, status) {
      const detail = status === "running" ? task : events.at(-1)?.type === "final" ? done : "只读阶段提前停止。";
      onPhase?.({ id, detail, events });
    },
    askModel(events): ModelStep {
      const read = lastToolResult(events, "read_file");
      if (read) return { kind: "final", answer: read.ok ? `Read ${BUGGY_FILE}.` : read.output };
      return { kind: "tool_call", name: "read_file", args: { path: BUGGY_FILE } };
    },
  });
  return lastToolResult(session.read(), "read_file");
}
