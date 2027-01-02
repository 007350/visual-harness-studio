import { BUGGY_FILE } from "../../../src/model.ts";

const BUGGY_SOURCE = `export function add(a, b) {
  return a - b;
}
`;

export function createMockWorkspace() {
  const files = new Map<string, string>([[BUGGY_FILE, BUGGY_SOURCE]]);

  return {
    reset() {
      files.clear();
      files.set(BUGGY_FILE, BUGGY_SOURCE);
    },
    executeTool(call: { name: string; args: Record<string, string> }) {
      if (call.name === "read_file") {
        const path = call.args.path;
        const output = path ? files.get(path) : undefined;
        if (!path || output === undefined) {
          return {
            name: call.name,
            ok: false,
            output: `missing file: ${path ?? ""}`,
          };
        }
        return { name: call.name, ok: true, output };
      }

      if (call.name === "write_file") {
        const path = call.args.path;
        const content = call.args.content;
        if (!path || content === undefined) {
          return {
            name: call.name,
            ok: false,
            output: "missing argument",
          };
        }
        files.set(path, content);
        return { name: call.name, ok: true, output: `wrote ${path}` };
      }

      return {
        name: call.name,
        ok: false,
        output: `unknown tool: ${call.name}`,
      };
    },
  };
}
