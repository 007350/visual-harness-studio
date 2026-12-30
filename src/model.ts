/**
 * Model：`mock-model`。
 *
 * 不需要 API 密钥。它读会话日志，发出一个真实的下一步：
 * 要么继续，要么给出最终回答。
 * 它自己不改日志；写回日志是循环的事。
 */

import {
  countContinueNotes,
  readTask,
  type SessionEvent,
} from "./session.ts";

export type ModelStep =
  | { kind: "continue"; note: string }
  | { kind: "final"; answer: string };

export function mockModel(events: readonly SessionEvent[]): ModelStep {
  const task = readTask(events);

  // 日志里还没有“继续”记录：先读任务，发出下一步。
  if (countContinueNotes(events) === 0) {
    return {
      kind: "continue",
      note: `I read the task: ${task}`,
    };
  }

  // 已经读过任务：根据日志给出最终回答。
  return {
    kind: "final",
    answer:
      `Final answer for "${task}": ` +
      `an agent is a loop. It reads the session log, asks the model for a next step, ` +
      `writes that step back to the log, and stops only when the model returns a final answer.`,
  };
}
