import type { SessionEvent } from "./session.ts";

export const contextPolicies = ["full-history", "hide-first-read"] as const;
export type ContextPolicy = (typeof contextPolicies)[number];

export function buildContext(
  history: readonly SessionEvent[],
  turn: number,
  policy: ContextPolicy = "full-history",
) {
  const hidden = new Set<number>();
  if (policy === "hide-first-read" && turn === 2) {
    const call = history.findIndex((event) => event.type === "tool_call" && event.name === "read_file");
    const result = history[call + 1];
    if (call >= 0 && result?.type === "tool_result" && result.name === "read_file") {
      hidden.add(call);
      hidden.add(call + 1);
    }
  }

  const visible = history.flatMap((event, index) =>
    hidden.has(index) ? [] : [{ number: index + 1, event: copyEvent(event) }],
  );
  return { turn, policy, visible, hidden: [...hidden].map((index) => index + 1) };
}

function copyEvent(event: SessionEvent): SessionEvent {
  if (event.type === "tool_call") {
    return Object.freeze({ ...event, args: Object.freeze({ ...event.args }) });
  }
  return Object.freeze({ ...event });
}
