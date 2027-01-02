import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { defaultAgent, selectModule, validateAgent } from "../../../src/agent-config.ts";
import { createRegistry } from "../../../src/builtin-modules.ts";
import { parseAgentFile, serializeAgent } from "../../../src/config-file.ts";
import { slidingWindow } from "../../../src/context.ts";
import { BudgetExceeded } from "../../../src/budget-loop.ts";
import { runLoop } from "../../../src/loop.ts";
import { connectWorkspaceMcp } from "../../../src/mcp.ts";
import { moduleKinds } from "../../../src/registry.ts";
import { buildAgent } from "../../../src/run-agent.ts";
import { SessionLog } from "../../../src/session.ts";
import { createMockWorkspace } from "../src/mockWorkspace.ts";

const sample = readFileSync(new URL("../../../examples/window-budget.yaml", import.meta.url), "utf8");
const read = { name: "read_file", args: { path: "add.js" } };

test("registry discovery, duplicate protection and compatibility checks precede instantiation", () => {
  const catalog = createRegistry();
  for (const kind of moduleKinds) assert.ok(catalog.list(kind).length > 0);
  assert.throws(() => catalog.register("loop", catalog.list("loop")[0]), /重复注册/);
  assert.throws(() => catalog.resolve("session", "not-found"), /未注册/);
  const def = { id: "requires-history", title: "test", description: "test",
    check: modules => modules.context !== "full-history" ? "需要完整历史" : undefined,
    create: () => assert.fail("factory must not run during validation"),
  };
  catalog.register("model", def);
  const config = parseAgentFile(sample);
  config.modules.model = def.id;
  assert.throws(() => buildAgent(config, {}, catalog), /需要完整历史/);
  const compatible = selectModule(config, "context", "full-history");
  const exported = serializeAgent(compatible, "yaml", catalog);
  assert.deepEqual(parseAgentFile(exported, catalog), compatible);
  assert.throws(() => parseAgentFile(exported), /未注册/);
});

test("seven substituted factories run without modifying the builder or the teaching loop", async () => {
  const catalog = createRegistry();
  const config = defaultAgent();
  const created = [];
  for (const kind of moduleKinds) {
    const base = catalog.resolve(kind, config.modules[kind]);
    const id = "test-" + kind;
    catalog.register(kind, { ...base, id, create(value) {
      created.push(kind);
      if (kind === "model") return async () => ({ kind: "final", answer: "custom answer" });
      return base.create(value);
    } });
    config.modules[kind] = id;
  }
  const agent = buildAgent(config, { executeTool: () => assert.fail() }, catalog);
  assert.equal(await agent.run("task"), "custom answer");
  assert.deepEqual(created.sort(), [...moduleKinds].sort());
});

test("planned runs use the registered loop, session factory and main model", async () => {
  const catalog = createRegistry();
  const sessions = [];
  const calls = [];
  const config = defaultAgent();
  const entry = { title: "test", description: "test", id: "probe" };
  catalog.register("loop", { ...entry, create: () => (session, task, runtime) => {
    sessions.push(session);
    return runLoop(session, task, runtime);
  } });
  let count = 0;
  catalog.register("session", { ...entry, create() { count++; return new SessionLog(); } });
  catalog.register("model", { ...entry, create: () => events => {
    assert.ok(events.some(event => event.type === "handoff"));
    return { kind: "final", answer: "chosen model" };
  } });
  Object.assign(config.modules, { loop: "probe", model: "probe", session: "probe", orchestration: "plan-then-act" });
  const workspace = createMockWorkspace();
  const result = await buildAgent(config, { executeTool(call) {
    calls.push(call.name);
    return workspace.executeTool(call);
  } }, catalog).run("task");
  assert.match(result, /chosen model/);
  assert.equal(count, 3);
  assert.equal(new Set(sessions).size, 3);
  assert.deepEqual(calls, ["read_file", "read_file"]);
});

test("v1 options round trip, reject unsupported values, and disappear on replacement", () => {
  const config = parseAgentFile(sample);
  for (const format of ["json", "yaml"]) assert.deepEqual(parseAgentFile(serializeAgent(config, format)), config);
  for (const options of [{ maxSteps: 0 }, { maxSteps: 33 }, { windowSize: -1 }, { windowSize: 17 },
    { windowSize: 1.5 }, { maxSteps: "2" }, { command: 1 }, { maxSteps: null }]) {
    assert.throws(() => validateAgent({ ...config, options }), /options/);
  }
  const classic = selectModule(config, "loop", "react-loop");
  assert.deepEqual(classic.options, { windowSize: 1 });
  assert.throws(() => validateAgent({ ...classic, options: config.options }), /maxSteps/);
  assert.equal(selectModule(classic, "context", "full-history").options, undefined);
  assert.throws(() => parseAgentFile(sample.replace("  model: mock-model", "")), /model/);
});

test("window keeps complete rounds, task, handoff, extensions and stable record numbers", () => {
  const pair = [{ type: "tool_call", ...read }, { type: "tool_result", name: "read_file", output: "data", ok: true }];
  const history = [{ type: "task", text: "task" }, { type: "handoff", name: "read_file", output: "data", ok: true },
    ...pair, ...pair, ...pair];
  const extensions = { skill: { name: "review-add" }, mcpTools: [{ name: "check_add" }] };
  const turn = slidingWindow(2)(history, 4, extensions);
  assert.deepEqual(turn.visible.map(item => item.number), [1, 2, 5, 6, 7, 8]);
  assert.deepEqual(turn.hidden, [3, 4]);
  assert.deepEqual(turn.skill, extensions.skill);
  assert.deepEqual(turn.mcpTools, extensions.mcpTools);
  assert.throws(() => { turn.visible[2].event.args.path = "changed"; }, TypeError);
  assert.equal(history.length, 8);
  assert.deepEqual(slidingWindow(4)(history, 4, {}).hidden, []);
});

test("one step reads only, three finish exactly, and a reused builder gets a fresh budget", async () => {
  const config = parseAgentFile(sample);
  config.options.maxSteps = 1;
  const workspace = createMockWorkspace();
  const turns = [];
  const bindings = { executeTool: workspace.executeTool, onTurn: turn => turns.push(turn) };
  const agent = buildAgent(config, bindings);
  for (let i = 0; i < 2; i++) await assert.rejects(agent.run("task"), BudgetExceeded);
  assert.deepEqual(turns.map(t => t.budget.used), [1, 1]);
  assert.match(workspace.executeTool(read).output, /return a - b/);
  config.options.maxSteps = 3;
  const session = new SessionLog();
  await buildAgent(config, bindings).run("task", undefined, session);
  assert.deepEqual(turns.at(-1).hidden, [2, 3]);
  assert.equal(session.read().length, 6);
  assert.equal(session.read().at(-1).type, "final");
  assert.match(workspace.executeTool(read).output, /return a \+ b/);
});

test("budget counts across orchestration boundaries and never invents a final answer", async () => {
  for (const limit of [1, 2, 3, 4, 5, 6]) {
    const config = parseAgentFile(sample);
    config.modules.orchestration = "plan-then-act";
    config.options.maxSteps = limit;
    const workspace = createMockWorkspace();
    const turns = [], phases = [];
    const result = buildAgent(config, {
      executeTool: workspace.executeTool, onTurn: turn => turns.push(turn.budget.used),
    }).run("task", phase => phases.push(phase));
    if (limit < 6) {
      await assert.rejects(result, BudgetExceeded);
      assert.ok(!phases.some(phase => phase.id === "summary"));
    } else assert.match(await result, /回读确认/);
    assert.deepEqual(turns, Array.from({ length: limit }, (_, i) => i + 1));
    assert.match(workspace.executeTool(read).output, limit >= 3 ? /return a \+ b/ : /return a - b/);
  }
});

test("a one-round window respects denied approval and keeps MCP verification terminal", async () => {
  const workspace = createMockWorkspace();
  const config = parseAgentFile(sample);
  config.modules.permission = "ask-before-write";
  let approvals = 0;
  const denied = await buildAgent(config, { executeTool: workspace.executeTool,
    askPermission: async () => { approvals++; return false; },
  }).run("task");
  assert.match(denied, /permission denied/);
  assert.equal(approvals, 1);
  const mcp = await connectWorkspaceMcp(workspace.executeTool);
  try {
    config.extensions.mcp = ["add-check"];
    config.options.maxSteps = 4;
    for (const name of ["review-add", "fix-and-verify"]) {
      config.extensions.skills = [name];
      const answer = await buildAgent(config, { executeTool: workspace.executeTool, skill: { name },
        mcp, askPermission: async () => true }).run("task");
      assert.match(answer, name === "review-add" ? /subtraction/ : /Verified/);
    }
  } finally {
    await mcp.close();
  }
});

test("Node reports budget exhaustion separately from success or a configuration error", t => {
  const dir = mkdtempSync(join(tmpdir(), "studio-budget-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const host = fileURLToPath(new URL("../../../scripts/studio-node.mjs", import.meta.url));
  const file = join(dir, "agent.yaml");
  writeFileSync(file, sample.replace("maxSteps: 3", "maxSteps: 1"));
  const result = spawnSync(process.execPath, ["--experimental-strip-types", host, "--config", file],
    { encoding: "utf8", timeout: 20000 });
  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stdout, /\[stopped\]/);
  assert.doesNotMatch(result.stdout, /write_file|\[answer\]/);
  assert.match(result.stdout, /return a - b/);
});
