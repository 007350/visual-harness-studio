import type { McpTool } from "./mcp.ts";
import type { SessionEvent } from "./session.ts";
import type { Skill } from "./skills.ts";

export type ContextExtensions = {
  skill?: Skill;
  mcpTools?: readonly McpTool[];
};
export type ContextInput = ReturnType<typeof selectContext>;
export type ContextEngine = (history: readonly SessionEvent[], turn: number, extensions: ContextExtensions) => ContextInput;

// All policies preserve the original session indices and isolate the model's input.
export function selectContext(
  history: readonly SessionEvent[],
  turn: number,
  policy: string,
  extensions: ContextExtensions,
  hide: (event: SessionEvent, index: number) => boolean,
) {
  const hidden: number[] = [];
  const visible = history.flatMap((event, index) => {
    if (!hide(event, index)) return [{ number: index + 1, event: copyEvent(event) }];
    hidden.push(index + 1);
    return [];
  });
  return {
    turn, policy, visible, hidden,
    skill: extensions.skill && Object.freeze({ ...extensions.skill }),
    mcpTools: structuredClone(extensions.mcpTools ?? []),
  };
}

export const fullHistory: ContextEngine = (history, turn, extensions) =>
  selectContext(history, turn, "full-history", extensions, () => false);

export const hideFirstRead: ContextEngine = (history, turn, extensions) => {
  const call = history.findIndex(event => event.type === "tool_call" && event.name === "read_file");
  const result = history[call + 1];
  const hide = turn === 2 && call >= 0 && result?.type === "tool_result" && result.name === "read_file";
  return selectContext(history, turn, "hide-first-read", extensions,
    (_, index) => hide && (index === call || index === call + 1));
};

export function slidingWindow(size: number): ContextEngine {
  if (!Number.isSafeInteger(size) || size < 1) throw new Error("窗口必须为正整数。");
  return (history, turn, extensions) => {
    // A round starts with a tool call. Never split it from its result.
    let start = 0;
    let rounds = 0;
    for (let i = history.length - 1; i >= 0; i--) {
      if (history[i].type === "tool_call" && ++rounds === size) {
        start = i;
        break;
      }
    }
    return selectContext(history, turn, "sliding-window", extensions,
      (event, index) => index < start && (event.type === "tool_call" || event.type === "tool_result"));
  };
}

// Compatibility for callers of the original lesson API.
const policies = { "full-history": fullHistory, "hide-first-read": hideFirstRead, "sliding-window": slidingWindow(1) };
export type ContextPolicy = keyof typeof policies;
export const contextPolicies = Object.keys(policies) as ContextPolicy[];
export function buildContext(
  history: readonly SessionEvent[], turn: number, policy: ContextPolicy = "full-history", extensions: ContextExtensions = {},
) {
  return policies[policy](history, turn, extensions);
}

function copyEvent(event: SessionEvent): SessionEvent {
  if (event.type === "tool_call") {
    return Object.freeze({ ...event, args: Object.freeze({ ...event.args }) });
  }
  return Object.freeze({ ...event });
}
