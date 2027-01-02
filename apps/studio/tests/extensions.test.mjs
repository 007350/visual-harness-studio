import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runLoop } from "../../../src/loop.ts";
import { connectWorkspaceMcp } from "../../../src/mcp.ts";
import { mockModel } from "../../../src/model.ts";
import { runPlanThenAct } from "../../../src/orchestration.ts";
import { SessionLog } from "../../../src/session.ts";
import { parseSkill } from "../../../src/skills.ts";
import { createMockWorkspace } from "../src/mockWorkspace.ts";

const task = "Fix add.js";
const skillFile = (name) => readFileSync(new URL(`../../../skills/${name}/SKILL.md`, import.meta.url), "utf8");
const review = parseSkill(skillFile("review-add"));
const fix = parseSkill(skillFile("fix-and-verify"));
const calls = (session) => session.read().filter((event) => event.type === "tool_call").map(({ name }) => name);
const check = { name: "check_add", args: {} };
const read = { name: "read_file", args: { path: "add.js" } };

test("Skill Markdown is parsed and included in the actual model input", async () => {
  assert.deepEqual(parseSkill(skillFile("review-add").replaceAll("\n", "\r\n")).name, review.name);
  assert.throws(() => parseSkill("---\nname: review-add\n---\n"), /Invalid SKILL.md/);
  const workspace = createMockWorkspace();
  const session = new SessionLog();
  const inputs = [];
  const answer = await runLoop(session, task, {
    skill: review,
    executeTool: workspace.executeTool,
    askModel(events, input) {
      inputs.push(input);
      return mockModel(events, input);
    },
  });
  assert.deepEqual(calls(session), ["read_file"]);
  assert.match(answer, /uses subtraction/);
  assert.match(workspace.executeTool(read).output, /return a - b;/);
  assert.deepEqual(inputs.map((input) => input.skill), [review, review]);
  assert.match(inputs[0].skill.instructions, /不调用 `write_file`/);
  assert.deepEqual(inputs[0].mcpTools, []);
});

test("the fix skill rereads after writing even if a read was hidden on turn two", async () => {
  const workspace = createMockWorkspace();
  const session = new SessionLog();
  const turns = [];
  const answer = await runLoop(session, task, {
    askModel: mockModel,
    contextPolicy: "hide-first-read",
    executeTool: workspace.executeTool,
    onTurn: (turn) => turns.push(turn),
    skill: fix,
  });
  assert.deepEqual(calls(session), ["read_file", "read_file", "write_file", "read_file"]);
  assert.deepEqual(turns[1].hidden, [2, 3]);
  assert.deepEqual(turns[1].skill, fix);
  assert.match(answer, /Verified add.js after writing/);
  assert.match(session.read().at(-2).output, /return a \+ b;/);
});

for (const skill of [undefined, fix]) {
  test(`the linked MCP client discovers check_add and verifies the current workspace (${skill?.name ?? "no skill"})`, async (t) => {
    const workspace = createMockWorkspace();
    const mcp = await connectWorkspaceMcp(workspace.executeTool);
    t.after(() => mcp.close());
    assert.equal(mcp.serverInfo.name, "visual-harness-add-check");
    assert.deepEqual(mcp.tools.map(({ name, annotations }) => [name, annotations.readOnlyHint]), [["check_add", true]]);
    const session = new SessionLog();
    const turns = [];
    assert.match((await mcp.callTool(check)).output, /uses subtraction/);
    const answer = await runLoop(session, task, {
      askModel: mockModel,
      executeTool: workspace.executeTool,
      mcp,
      onTurn: (turn) => turns.push(turn),
      skill,
    });
    assert.deepEqual(calls(session), ["read_file", "write_file", "check_add"]);
    assert.equal(session.read().length, 8);
    assert.match(session.read().at(-2).output, /uses addition/);
    assert.match(answer, /Verified add.js with MCP check_add/);
    assert.deepEqual(turns[0].mcpTools, mcp.tools);
  });
}

for (const permissionPolicy of ["read-only", "ask-before-write"]) {
  test(`review plus MCP reaches the read-only checker under ${permissionPolicy}`, async (t) => {
    const workspace = createMockWorkspace();
    const mcp = await connectWorkspaceMcp(workspace.executeTool);
    t.after(() => mcp.close());
    const session = new SessionLog();
    const answer = await runLoop(session, task, {
      askModel: mockModel,
      askPermission: () => assert.fail("review should never request approval"),
      executeTool: workspace.executeTool,
      mcp,
      permissionPolicy,
      skill: review,
    });
    assert.deepEqual(calls(session), ["read_file", "check_add"]);
    assert.equal(session.read().at(-2).ok, true);
    assert.match(answer, /MCP check: add.js uses subtraction/);
    assert.match(workspace.executeTool(read).output, /return a - b;/);
  });
}

test("a call named check_add must come from a connected MCP tool to bypass write restrictions", async () => {
  const session = new SessionLog();
  await runLoop(session, task, {
    askModel: (events) => events.length === 1 ? { ...check, kind: "tool_call" } : { kind: "final", answer: "Done" },
    executeTool: () => assert.fail("an unregistered call should not run under read-only"),
    permissionPolicy: "read-only",
  });
  assert.match(session.read().at(-2).output, /permission denied/);
});

test("orchestration gives the selected skill only to the main loop", async (t) => {
  const workspace = createMockWorkspace();
  const mcp = await connectWorkspaceMcp(workspace.executeTool);
  t.after(() => mcp.close());
  const session = new SessionLog();
  const phases = [];
  const turns = [];
  const answer = await runPlanThenAct(session, task, {
    executeTool: workspace.executeTool,
    mcp,
    skill: review,
    onTurn: (turn) => turns.push({ phase: phases.at(-1).id, turn }),
  }, (phase) => phases.push(phase));
  assert.deepEqual(calls(session), ["check_add"]);
  assert.ok(turns.some(({ phase, turn }) => phase === "execute" && turn.skill?.name === review.name));
  assert.ok(turns.filter(({ phase }) => phase === "inspect" || phase === "verify").every(({ turn }) => !turn.skill));
  assert.match(answer, /回读确认 add.js 使用减法/);
  assert.match(workspace.executeTool(read).output, /return a - b;/);
});

test("MCP tool and protocol errors remain traceable", async (t) => {
  const workspace = createMockWorkspace();
  const mcp = await connectWorkspaceMcp((call) => ({ name: call.name, ok: false, output: "read failed" }));
  t.after(() => mcp.close());
  const invalid = await mcp.callTool({ name: "check_add", args: { path: "index.js" } });
  assert.equal(invalid.ok, false);
  assert.match(invalid.output, /takes no arguments/);

  const session = new SessionLog();
  const answer = await runLoop(session, task, { askModel: mockModel, executeTool: workspace.executeTool, mcp });
  assert.deepEqual(session.read().at(-2), {
    type: "tool_result",
    name: "check_add",
    ok: false,
    output: "Could not check add.js: read failed",
  });
  assert.match(answer, /Could not verify add.js/);
});

test("a remote readOnlyHint alone does not authorize a similarly named checker", async () => {
  const workspace = createMockWorkspace();
  const session = new SessionLog();
  await runLoop(session, task, {
    askModel: mockModel,
    skill: review,
    permissionPolicy: "read-only",
    executeTool: workspace.executeTool,
    mcp: {
      bundledChecker: false,
      tools: [{ name: "check_add", annotations: { readOnlyHint: true } }],
      callTool: () => assert.fail("an untrusted checker must not run without permission"),
    },
  });
  assert.match(session.read().at(-2).output, /permission denied/);
});
