/**
 * Loop：反复读会话、问模型、执行它提出的工具，直到最终回答。
 *
 * 模型提议，harness 动手。工具结果写回会话后，循环继续。
 * 进度只存在会话日志里。循环自己不另存一份。
 */

import type { ModelStep } from "./model.ts";
import {
  readFinalAnswer,
  SessionLog,
  type SessionEvent,
} from "./session.ts";

const MAX_TURNS = 8;

export type ToolResult = {
  name: string;
  ok: boolean;
  output: string;
};

export type LoopRuntime = {
  askModel: (events: readonly SessionEvent[]) => ModelStep;
  executeTool: (call: {
    name: string;
    args: Record<string, string>;
  }) => ToolResult | Promise<ToolResult>;
  onUpdate?: (
    events: readonly SessionEvent[],
    status: "running" | "stopped",
  ) => void;
  pauseMs?: number;
};

export async function runLoop(
  session: SessionLog,
  task: string,
  runtime: LoopRuntime,
): Promise<string> {
  session.append({ type: "task", text: task });
  runtime.onUpdate?.(session.read(), "running");
  await pause(runtime.pauseMs);

  for (let turn = 1; turn <= MAX_TURNS; turn += 1) {
    const events = session.read();

    const alreadyDone = readFinalAnswer(events);
    if (alreadyDone) {
      runtime.onUpdate?.(events, "stopped");
      return alreadyDone;
    }

    const step = runtime.askModel(events);

    if (step.kind === "tool_call") {
      session.append({
        type: "tool_call",
        name: step.name,
        args: step.args,
      });
      runtime.onUpdate?.(session.read(), "running");
      await pause(runtime.pauseMs);

      const result = await runtime.executeTool({
        name: step.name,
        args: step.args,
      });
      session.append({
        type: "tool_result",
        name: result.name,
        ok: result.ok,
        output: result.output,
      });
      runtime.onUpdate?.(session.read(), "running");
      await pause(runtime.pauseMs);
      continue;
    }

    session.append({ type: "final", answer: step.answer });
    runtime.onUpdate?.(session.read(), "stopped");
    return step.answer;
  }

  throw new Error("loop stopped: too many turns without a final answer");
}

function pause(ms: number | undefined): Promise<void> {
  if (!ms) return Promise.resolve();
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
