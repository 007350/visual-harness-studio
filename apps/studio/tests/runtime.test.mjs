import test from "node:test";
import assert from "node:assert/strict";
import { runLoop } from "../../../src/loop.ts";
import { mockModel } from "../../../src/model.ts";
import { runPlanThenAct } from "../../../src/orchestration.ts";
import { SessionLog } from "../../../src/session.ts";
import { transfersFor } from "../src/mechanisms.ts";
import { createMockWorkspace } from "../src/mockWorkspace.ts";

const task = "Fix add.js";
const read = { name: "read_file", args: { path: "add.js" } };

function recordingWorkspace() {
  const workspace = createMockWorkspace();
  const calls = [];
  return {
    calls,
    read: () => workspace.executeTool(read).output,
    executeTool(call) {
      calls.push(call.name);
      return workspace.executeTool(call);
    },
  };
}

test("Context changes only the model input and resets each time", async () => {
  for (const policy of ["full-history", "hide-first-read", "hide-first-read"]) {
    const workspace = recordingWorkspace();
    const session = new SessionLog();
    const turns = [];
    const experimental = policy === "hide-first-read";
    await runLoop(session, task, {
      contextPolicy: policy,
      askModel(events) {
        const call = events.find((event) => event.type === "tool_call");
        if (call) assert.throws(() => { call.args.path = "changed"; }, TypeError);
        return mockModel(events);
      },
      executeTool: workspace.executeTool,
      onTurn: (turn) => turns.push(turn),
    });
    assert.deepEqual(turns.map((turn) => turn.visible.map(({ number }) => number)), experimental
      ? [[1], [1], [1, 2, 3, 4, 5], [1, 2, 3, 4, 5, 6, 7]]
      : [[1], [1, 2, 3], [1, 2, 3, 4, 5]]);
    assert.deepEqual(turns.flatMap((turn) => turn.hidden), experimental ? [2, 3] : []);
    assert.deepEqual(workspace.calls, experimental ? ["read_file", "read_file", "write_file"] : ["read_file", "write_file"]);
    assert.equal(session.read().length, experimental ? 8 : 6);
    assert.equal(session.read()[1].args.path, "add.js");
    assert.match(session.read()[2].output, /return a - b;/);
    assert.match(workspace.read(), /return a \+ b;/);
  }
});

test("read-only refuses the tool and routes the failed result directly to Session", async () => {
  const workspace = recordingWorkspace();
  const session = new SessionLog();
  const frames = [];
  const answer = await runLoop(session, task, {
    askModel: mockModel,
    executeTool: workspace.executeTool,
    permissionPolicy: "read-only",
    onActivity(activity) {
      frames.push({ activity, transfers: transfersFor({ events: session.read(), running: true, activity }) });
    },
  });
  assert.deepEqual(workspace.calls, ["read_file"]);
  assert.match(workspace.read(), /return a - b;/);
  assert.deepEqual(session.read()[4], { type: "tool_result", name: "write_file", ok: false, output: "permission denied: workspace is read-only" });
  assert.match(answer, /Could not write/);
  assert.ok(frames.some(({ activity }) => activity.kind === "permission" && activity.state === "denied"));
  assert.equal(frames.some(({ activity }) => activity.kind === "tool" && activity.call.name === "write_file"), false);
  assert.deepEqual(frames.find(({ activity }) => activity.kind === "result" && !activity.executed).transfers, { permission: 1, session: -1 });
});

for (const allowed of [true, false]) {
  test(`write approval waits and then ${allowed ? "runs once" : "refuses execution"}`, async () => {
    const workspace = recordingWorkspace();
    const session = new SessionLog();
    const prompt = Promise.withResolvers();
    const approval = Promise.withResolvers();
    const running = runLoop(session, task, {
      askModel: mockModel,
      executeTool: workspace.executeTool,
      permissionPolicy: "ask-before-write",
      askPermission(call) {
        prompt.resolve(call);
        return approval.promise;
      },
    });
    const call = await prompt.promise;
    assert.equal(call.name, "write_file");
    assert.deepEqual(workspace.calls, ["read_file"]);
    assert.equal(session.read().at(-1).type, "tool_call");
    approval.resolve(allowed);
    await running;
    assert.deepEqual(workspace.calls, allowed ? ["read_file", "write_file"] : ["read_file"]);
    assert.equal(session.read()[4].ok, allowed);
    assert.match(workspace.read(), allowed ? /return a \+ b;/ : /return a - b;/);
  });
}

test("ask-before-write refuses if no approval callback is configured", async () => {
  const workspace = recordingWorkspace();
  const session = new SessionLog();
  await runLoop(session, task, {
    askModel: mockModel,
    executeTool: workspace.executeTool,
    permissionPolicy: "ask-before-write",
  });
  assert.deepEqual(workspace.calls, ["read_file"]);
  assert.match(session.read()[4].output, /approval was not granted/);
});

for (const policy of ["allow", "read-only"]) {
  test(`orchestration hands off a real read, verifies the workspace, and respects ${policy}`, async () => {
    const workspace = recordingWorkspace();
    const session = new SessionLog();
    const phases = new Map();
    const turns = [];
    let active;
    const allowed = policy === "allow";
    const answer = await runPlanThenAct(session, task, {
      executeTool: workspace.executeTool,
      permissionPolicy: policy,
      onTurn(turn) { turns.push({ active, turn }); },
    }, (phase) => {
      active = phase.id;
      phases.set(phase.id, phase);
    });
    assert.deepEqual([...phases.keys()], ["plan", "inspect", "execute", "verify", "summary"]);
    assert.deepEqual(workspace.calls, allowed ? ["read_file", "write_file", "read_file"] : ["read_file", "read_file"]);
    assert.deepEqual(phases.get("inspect").events.map((event) => event.type), ["task", "tool_call", "tool_result", "final"]);
    const mainInput = turns.find(({ active }) => active === "execute").turn.visible.map(({ event }) => event);
    assert.deepEqual(mainInput[1], { ...phases.get("inspect").events[2], type: "handoff" });
    assert.match(phases.get("verify").events[2].output, allowed ? /return a \+ b;/ : /return a - b;/);
    assert.match(answer, allowed ? /回读确认/ : /回读未确认/);
  });
}
