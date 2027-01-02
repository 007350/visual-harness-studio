/**
 * Model：`mock-model`。
 *
 * 不需要 API 密钥。它读取本轮组装的上下文，提出下一步。
 * 它自己不读盘、不写盘。要看文件或改文件，只能提出工具调用。
 */

import { addCheckMessage, BUGGY_FILE, CHECK_ADD_TOOL, checkAddSource, hasAddCheck } from "./add-check.ts";
import type { ContextInput } from "./context.ts";
import { lastToolResult, readTask, type SessionEvent } from "./session.ts";

export { BUGGY_FILE };

export type ModelStep =
  | { kind: "tool_call"; name: string; args: Record<string, string> }
  | { kind: "final"; answer: string };

const FIXED_SOURCE = `export function add(a, b) {
  return a + b;
}
`;

export function mockModel(events: readonly SessionEvent[], input?: ContextInput): ModelStep {
  const task = readTask(events);
  const handoff = events.find((event) => event.type === "handoff");
  const inspection = handoff?.name === "read_file" ? handoff : undefined;
  const readResult = lastToolResult(events, "read_file") ?? inspection;
  const writeResult = lastToolResult(events, "write_file");
  const canCheck = input && hasAddCheck(input.mcpTools);
  const skill = input?.skill?.name;

  // A narrow context can evict the initial read. A denied write or a completed
  // check is still conclusive. Never retry an approval just to recover history.
  if (writeResult && !writeResult.ok) {
    return { kind: "final", answer: `Could not write ${BUGGY_FILE}: ${writeResult.output}` };
  }
  const check = canCheck && lastToolResult(events, CHECK_ADD_TOOL);
  if (check && skill !== "review-add") {
    const verified = check.ok && check.output === addCheckMessage("addition");
    return {
      kind: "final",
      answer: `${verified ? "Verified" : "Could not verify"} ${BUGGY_FILE} with MCP ${CHECK_ADD_TOOL}. ${check.output}`,
    };
  }
  if (check && !readResult) {
    return { kind: "final", answer: `Reviewed ${BUGGY_FILE}. MCP ${check.ok ? "check" : "check failed"}: ${check.output}` };
  }
  if (!readResult && writeResult) {
    if (canCheck) return { kind: "tool_call", name: CHECK_ADD_TOOL, args: {} };
    if (skill !== "fix-and-verify") return { kind: "final", answer: `Fixed ${BUGGY_FILE} for task "${task}".` };
  }

  // 还没看见文件：先提出读取。模型自己打不开磁盘。
  if (!readResult) {
    return {
      kind: "tool_call",
      name: "read_file",
      args: { path: BUGGY_FILE },
    };
  }

  if (!readResult.ok) {
    return {
      kind: "final",
      answer: `Could not read ${BUGGY_FILE}: ${readResult.output}`,
    };
  }

  // The deterministic mock follows the two bundled skill names. The full instructions remain in its input.
  if (skill === "review-add") {
    if (canCheck && !check) return { kind: "tool_call", name: CHECK_ADD_TOOL, args: {} };
    const finding = addCheckMessage(checkAddSource(readResult.output));
    const confirmation = check ? ` MCP ${check.ok ? "check" : "check failed"}: ${check.output}` : "";
    return { kind: "final", answer: `Reviewed ${BUGGY_FILE}. ${finding}${confirmation}` };
  }

  const fileLooksFixed = skill || canCheck
    ? checkAddSource(readResult.output) === "addition"
    : readResult.output.includes("return a + b;");

  // 已经读到坏函数，但还没写回：提出修改。真正落盘的是 Tools。
  if (!fileLooksFixed && !writeResult) {
    return {
      kind: "tool_call",
      name: "write_file",
      args: { path: BUGGY_FILE, content: FIXED_SOURCE },
    };
  }

  if (canCheck) return { kind: "tool_call", name: CHECK_ADD_TOOL, args: {} };

  if (skill === "fix-and-verify") {
    if (!writeResult) return { kind: "final", answer: `${BUGGY_FILE} already uses addition.` };
    const reread = lastToolResult(events.slice(events.lastIndexOf(writeResult) + 1), "read_file");
    if (!reread) return { kind: "tool_call", name: "read_file", args: { path: BUGGY_FILE } };
    const verified = reread.ok && checkAddSource(reread.output) === "addition";
    return {
      kind: "final",
      answer: `${verified ? "Verified" : "Could not verify"} ${BUGGY_FILE} after writing. ${reread.ok ? addCheckMessage(checkAddSource(reread.output)) : reread.output}`,
    };
  }

  if (inspection) {
    return {
      kind: "final",
      answer: writeResult ? `Fixed ${BUGGY_FILE} using the inspection result.` : `${BUGGY_FILE} already uses addition.`,
    };
  }

  return {
    kind: "final",
    answer:
      `Fixed ${BUGGY_FILE} for task "${task}". ` +
      `The model only proposed read_file and write_file. ` +
      `The harness ran those tools and wrote the results back to the session log.`,
  };
}
