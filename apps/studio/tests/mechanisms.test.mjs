import test from "node:test";
import assert from "node:assert/strict";
import { runLoop } from "../../../src/loop.ts";
import { mockModel } from "../../../src/model.ts";
import { SessionLog } from "../../../src/session.ts";
import { createMockWorkspace } from "../src/mockWorkspace.ts";
import {
  displayLog,
  eventText,
  lessons,
  notes,
  transfersFor,
} from "../src/mechanisms.ts";
import { MODULES } from "../src/modules.ts";

test("every peripheral has a three-stage demonstration", () => {
  for (const { id } of MODULES) {
    if (id !== "loop") {
      assert.equal(lessons[id].length, 3, id);
      assert.equal(notes[id].length, 3, id);
    }
  }
});

test("a preview cannot write to the live log or affect the next run", () => {
  const log = Object.freeze([{ type: "task", text: "检查日志" }]);
  for (let i = 0; i < 3; i++) assert.equal(displayLog(log, i).length, i + 1);
  assert.equal(displayLog(log, null), log);
  assert.equal(log.length, 1);
  assert.equal(eventText(log[0]), "TASK  检查日志");
  assert.equal(
    eventText({
      type: "tool_result",
      name: "read_file",
      ok: false,
      output: "missing",
    }),
    "ERR read_file",
  );
});

test("the lesson 2 run drives circuits from Context through execution", async () => {
  const frames = [];
  const session = new SessionLog();
  const workspace = createMockWorkspace();
  await runLoop(session, "修复 add.js", {
    askModel: mockModel,
    executeTool: workspace.executeTool,
    onActivity(activity) {
      frames.push(transfersFor({ events: session.read(), running: true, activity }));
    },
  });
  assert.deepEqual(frames, [
    { context: 1, model: -1 },
    { model: 1, permission: -1 },
    { permission: 1, tools: -1 },
    { tools: 1, session: -1 },
    { context: 1, model: -1 },
    { model: 1, permission: -1 },
    { permission: 1, tools: -1 },
    { tools: 1, session: -1 },
    { context: 1, model: -1 },
  ]);
  assert.deepEqual(session.read().map(eventText), [
    "TASK  修复 add.js",
    "> read_file",
    "OK read_file",
    "> write_file",
    "OK write_file",
    "FINAL  done",
  ]);
});
