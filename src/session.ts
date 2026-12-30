/**
 * Session：只追加的会话日志，也是唯一事实源。
 *
 * 循环不在旁边另存一份“当前进度”。
 * 任务、模型的每一步、最终回答，都只写进这份日志。
 * 下一轮要知道发生过什么，只能把日志再读一遍。
 */

export type SessionEvent =
  | { type: "task"; text: string }
  | { type: "model_continue"; note: string }
  | { type: "final"; answer: string };

export class SessionLog {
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

export function countContinueNotes(events: readonly SessionEvent[]): number {
  return events.filter((event) => event.type === "model_continue").length;
}
