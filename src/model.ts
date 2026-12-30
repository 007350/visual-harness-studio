/**
 * Model：`mock-model`。
 *
 * 不需要 API 密钥。它只读会话日志，提出下一步。
 * 它自己不读盘、不写盘。要看文件或改文件，只能提出工具调用。
 */

import { lastToolResult, readTask, type SessionEvent } from "./session.ts";
import { BUGGY_FILE } from "./tools.ts";

export type ModelStep =
  | { kind: "tool_call"; name: string; args: Record<string, string> }
  | { kind: "final"; answer: string };

const FIXED_SOURCE = `export function add(a, b) {
  return a + b;
}
`;

export function mockModel(events: readonly SessionEvent[]): ModelStep {
  const task = readTask(events);
  const readResult = lastToolResult(events, "read_file");
  const writeResult = lastToolResult(events, "write_file");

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

  const fileLooksFixed = readResult.output.includes("return a + b;");

  // 已经读到坏函数，但还没写回：提出修改。真正落盘的是 Tools。
  if (!fileLooksFixed && !writeResult) {
    return {
      kind: "tool_call",
      name: "write_file",
      args: { path: BUGGY_FILE, content: FIXED_SOURCE },
    };
  }

  if (writeResult && !writeResult.ok) {
    return {
      kind: "final",
      answer: `Could not write ${BUGGY_FILE}: ${writeResult.output}`,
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
