import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { defaultAgent, validateAgent, compatibilityNote } from "../../../src/agent-config.ts";
import { parseAgentFile, serializeAgent } from "../../../src/config-file.ts";
import { runAgent } from "../../../src/run-agent.ts";
import { SessionLog } from "../../../src/session.ts";

const example = fileURLToPath(new URL("../../../examples/agent.yaml", import.meta.url));
const host = fileURLToPath(new URL("../../../scripts/studio-node.mjs", import.meta.url));
const sample = readFileSync(example, "utf8");

test("v1 round-trips the example and applies only optional defaults", () => {
  const agent = parseAgentFile(sample);
  assert.deepEqual(agent.extensions, { skills: ["review-add"], mcp: ["add-check"] });
  const { version, name, modules } = defaultAgent();
  assert.deepEqual(validateAgent({ version, name, modules }), defaultAgent());
  for (const format of ["yaml", "json"]) {
    for (const value of [agent, defaultAgent("001"), defaultAgent("中文: #1"), defaultAgent("true")]) {
      assert.deepEqual(parseAgentFile(serializeAgent(value, format)), value);
    }
  }
});

test("reject malformed, ambiguous, incompatible and oversized files", () => {
  for (const text of [
    sample.replace("version: 1", "version: 2"), sample + "name: again",
    sample.replace("加法审查员", "!tag named"), sample + "---\n" + sample,
    sample.replace("add-check", "other"), sample.replace("review-add", "unknown"),
    sample.replace("review-add", "review-add, fix-and-verify"), sample.replace("typed-tools", "shell"),
    sample.replace("read-only", "admin"), sample + "# " + "字".repeat(22000),
  ]) assert.throws(() => parseAgentFile(text));
  assert.throws(() => parseAgentFile(sample.replace("view: full", "view: minimal")), /最小组合/);
  assert.throws(() => parseAgentFile(sample.replace("name: 加法审查员", "name: '  '")), /名称/);
  assert.throws(() => parseAgentFile(sample.replace("react-loop", "&id react-loop").replace("mock-model", "*id")), /别名/);
});

test("unknown fields never carry commands, secrets, prior approval or runtime data", () => {
  for (const key of ["apiKey", "task", "events", "approved", "host", "path", "command"]) {
    const config = { ...defaultAgent(), [key]: "secret-value" };
    assert.throws(() => serializeAgent(config), /未知字段/);
    assert.throws(() => parseAgentFile(JSON.stringify(config)), /未知字段/);
  }
  assert.throws(() => parseAgentFile(sample.replace("extensions:", "extensions:\n  command: node")), /extensions/);
  const readOnly = defaultAgent();
  readOnly.modules.permission = "read-only";
  assert.match(compatibilityNote(validateAgent(readOnly)), /拦截/);
});

test("runtime rejects missing or unsolicited extensions before touching a session", () => {
  const config = parseAgentFile(sample);
  const session = new SessionLog();
  const skill = { name: "review-add" };
  assert.throws(() => runAgent(config, session, "task", {}), /技能/);
  assert.throws(() => runAgent(defaultAgent(), session, "task", { skill }), /技能/);
  assert.throws(() => runAgent(config, session, "task", { skill }), /MCP/);
  assert.throws(() => runAgent(config, session, "task", { skill, mcp: { bundledChecker: false } }), /MCP/);
  assert.deepEqual(session.read(), []);
});

function cli(path, ...args) {
  const result = spawnSync(process.execPath, ["--experimental-strip-types", host, "--config", path, ...args],
    { encoding: "utf8", timeout: 20000 });
  assert.ifError(result.error);
  return result;
}

test("Node checks without running, then runs the same plan with stdio and no writes", () => {
  const preview = cli(example, "--check");
  assert.equal(preview.status, 0, preview.stderr);
  assert.match(preview.stdout, /orchestration: plan-then-act/);
  assert.doesNotMatch(preview.stdout, /\[(stdio|phase|answer|add.js)\]/);
  const run = cli(example);
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /\[stdio\].*check_add/);
  assert.match(run.stdout, /\[phase\] inspect/);
  assert.match(run.stdout, /"type":"tool_result","name":"check_add","ok":true/);
  assert.doesNotMatch(run.stdout, /write_file/);
  assert.match(run.stdout, /\[add.js\][\s\S]*return a - b;/);
});

test("Node reads JSON, honors context, fails closed without a TTY and rejects invalid input", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "studio-config-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, "config.json");
  const agent = defaultAgent();
  agent.modules.permission = "ask-before-write";
  agent.modules.context = "hide-first-read";
  writeFileSync(path, serializeAgent(agent, "json"));
  const run = cli(path);
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stderr, /已拒绝写入/);
  assert.doesNotMatch(run.stdout, /\[stdio\]/);
  assert.equal(run.stdout.match(/"type":"tool_call","name":"read_file"/g)?.length, 2);
  assert.match(run.stdout, /\[add.js\][\s\S]*return a - b;/);
  const strict = cli(path, "--read-only", "--check");
  assert.match(strict.stdout, /permission: read-only/);
  assert.notEqual(cli(path, "--skill", "review-add").status, 0);
  writeFileSync(path, sample + "command: whoami");
  const invalid = cli(path);
  assert.notEqual(invalid.status, 0);
  assert.match(invalid.stderr, /未知字段/);
  assert.equal(invalid.stdout, "");
});
