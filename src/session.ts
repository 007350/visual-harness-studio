/**
 * Session：只追加的会话日志，也是唯一事实源。
 *
 * 任务、模型提出的工具调用、工具结果、最终回答，都只写进这份日志。
 * 下一轮要知道发生过什么，只能把日志再读一遍。
 */

export type SessionEvent =
  | { type: "task"; text: string }
  | { type: "handoff"; name: string; ok: boolean; output: string }
  | { type: "tool_call"; name: string; args: Record<string, string> }
  | { type: "tool_result"; name: string; ok: boolean; output: string }
  | { type: "final"; answer: string };

export interface Session {
  append(event: SessionEvent): void;
  read(): readonly SessionEvent[];
}

export class SessionLog implements Session {
  readonly #events: SessionEvent[] = [];

  append(event: SessionEvent): void {
    this.#events.push(event);
  }

  /** 返回一份只读副本，避免外面改到日志本身。 */
  read(): readonly SessionEvent[] {
    return this.#events.slice();
  }
}

export function readTask(events: readonly SessionEvent[]): string {
  const task = events.find((event) => event.type === "task");
  if (!task || task.type !== "task") {
    throw new Error("session has no task yet");
  }
  return task.text;
}

export function readFinalAnswer(
  events: readonly SessionEvent[],
): string | undefined {
  for (let i = events.length - 1; i >= 0; i -= 1) {
    const event = events[i];
    if (event.type === "final") {
      return event.answer;
    }
  }
  return undefined;
}

export function lastToolResult(
  events: readonly SessionEvent[],
  name: string,
): Extract<SessionEvent, { type: "tool_result" }> | undefined {
  for (let i = events.length - 1; i >= 0; i -= 1) {
    const event = events[i];
    if (event.type === "tool_result" && event.name === name) {
      return event;
    }
  }
  return undefined;
}
