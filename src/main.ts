/**
 * 第 2 课入口：重置样例工作区，跑“修好坏函数”这个任务。
 */

import { runLoop } from "./loop.ts";
import { mockModel } from "./model.ts";
import { SessionLog } from "./session.ts";
import {
  BUGGY_FILE,
  executeTool,
  readWorkspaceFile,
  resetWorkspace,
} from "./tools.ts";

const task =
  process.argv.slice(2).join(" ").trim() ||
  "Fix add.js so add(a, b) returns a + b";

resetWorkspace();

console.log(`--- ${BUGGY_FILE} before ---`);
console.log(readWorkspaceFile(BUGGY_FILE));

const session = new SessionLog();
await runLoop(session, task, {
  askModel: mockModel,
  executeTool,
  onUpdate(events, status) {
    const latest = events[events.length - 1];
    if (!latest) return;
    console.log(`session ${status}: ${latest.type}`);
  },
});

console.log(`\n--- ${BUGGY_FILE} after ---`);
console.log(readWorkspaceFile(BUGGY_FILE));

console.log("--- session log (only source of truth) ---");
for (const event of session.read()) {
  console.log(JSON.stringify(event));
}
