/**
 * Tools：真正读写文件的地方。
 *
 * 模型只能提出调用，不能自己改磁盘。
 * 这里执行调用，并且只允许碰 fixtures/workspace。
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BUGGY_FILE } from "./model.ts";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const WORKSPACE_ROOT = path.join(repoRoot, "fixtures", "workspace");
export { BUGGY_FILE };

export const BUGGY_SOURCE = `export function add(a, b) {
  return a - b;
}
`;

export type ToolCall = {
  name: string;
  args: Record<string, string>;
};

export type ToolResult = {
  name: string;
  ok: boolean;
  output: string;
};

export function resetWorkspace(): void {
  fs.mkdirSync(WORKSPACE_ROOT, { recursive: true });
  fs.writeFileSync(path.join(WORKSPACE_ROOT, BUGGY_FILE), BUGGY_SOURCE, "utf8");
}

export function readWorkspaceFile(relativePath: string): string {
  return fs.readFileSync(resolveInWorkspace(relativePath), "utf8");
}

export function executeTool(call: ToolCall): ToolResult {
  try {
    if (call.name === "read_file") {
      const relativePath = requiredArg(call, "path");
      const output = readWorkspaceFile(relativePath);
      return { name: call.name, ok: true, output };
    }

    if (call.name === "write_file") {
      const relativePath = requiredArg(call, "path");
      const content = requiredArg(call, "content");
      fs.writeFileSync(resolveInWorkspace(relativePath), content, "utf8");
      return {
        name: call.name,
        ok: true,
        output: `wrote ${relativePath}`,
      };
    }

    return {
      name: call.name,
      ok: false,
      output: `unknown tool: ${call.name}`,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { name: call.name, ok: false, output: message };
  }
}

function requiredArg(call: ToolCall, key: string): string {
  const value = call.args[key];
  if (!value) {
    throw new Error(`missing argument: ${key}`);
  }
  return value;
}

function resolveInWorkspace(relativePath: string): string {
  const resolved = path.resolve(WORKSPACE_ROOT, relativePath);
  const root = path.resolve(WORKSPACE_ROOT);
  const inside = resolved === root || resolved.startsWith(root + path.sep);
  if (!inside) {
    throw new Error("tools may only touch fixtures/workspace");
  }
  return resolved;
}
