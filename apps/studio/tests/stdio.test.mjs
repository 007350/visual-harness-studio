import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const host = fileURLToPath(new URL("../../../scripts/studio-node.mjs", import.meta.url));

test("Node Host discovers check_add via stdio and checks the modified file", () => {
  const output = execFileSync(process.execPath, ["--experimental-strip-types", host], {
    encoding: "utf8", timeout: 20000,
  });
  assert.match(output, /\[stdio\].*check_add/);
  const events = output.split("\n").filter(line => line.startsWith("{")).map(line => JSON.parse(line));
  const write = events.findIndex(e => e.type === "tool_result" && e.name === "write_file" && e.ok);
  const check = events.findIndex(e => e.type === "tool_result" && e.name === "check_add" && e.ok);
  assert.ok(write >= 0 && check > write, output);
  assert.match(output, /\[add.js\][\s\S]*return a \+ b;/);
});
