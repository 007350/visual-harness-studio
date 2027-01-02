import { checkAddSource } from "./add-check.ts";
import { runLoop, type LoopRuntime } from "./loop.ts";
import { BUGGY_FILE, mockModel, type ModelStep } from "./model.ts";
import { lastToolResult, SessionLog, type SessionEvent } from "./session.ts";

export const orchestrationPolicies = ["none", "plan-then-act"] as const;
export type OrchestrationPolicy = (typeof orchestrationPolicies)[number];
export type PhaseId = "plan" | "inspect" | "execute" | "verify" | "summary";
export type Phase = { id: PhaseId; detail: string; events?: readonly SessionEvent[] };

export async function runPlanThenAct(
  session: SessionLog,
  task: string,
  runtime: Omit<LoopRuntime, "askModel" | "handoff">,
  onPhase?: (phase: Phase) => void,
) {
  const review = runtime.skill?.name === "review-add";
  onPhase?.({ id: "plan", detail: review ? "检查 add.js → 审查实现 → 回读确认。" : "检查 add.js → 根据检查结果修复 → 回读验证。" });
  if (runtime.pauseMs) await new Promise((resolve) => setTimeout(resolve, runtime.pauseMs));

  const inspection = await readOnlyPhase("inspect", "派发只读子任务，检查 add.js。", "检查结果已交给主循环。", runtime, onPhase);
  const answer = await runLoop(session, task, {
    ...runtime,
    handoff: inspection,
    askModel: mockModel,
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
  runtime: Omit<LoopRuntime, "askModel" | "handoff">,
  onPhase?: (phase: Phase) => void,
) {
  const session = new SessionLog();
  await runLoop(session, task, {
    ...runtime,
    skill: undefined,
    permissionPolicy: "read-only",
    onUpdate(events, status) {
      onPhase?.({ id, detail: status === "stopped" ? done : task, events });
    },
    askModel(events): ModelStep {
      const read = lastToolResult(events, "read_file");
      if (read) return { kind: "final", answer: read.ok ? `Read ${BUGGY_FILE}.` : read.output };
      return { kind: "tool_call", name: "read_file", args: { path: BUGGY_FILE } };
    },
  });
  return lastToolResult(session.read(), "read_file");
}
