/**
 * 第 2 课入口：重置样例工作区，跑“修好坏函数”这个任务。
 */

import { runLoop } from "./loop.ts";
import { SessionLog } from "./session.ts";
import {
  BUGGY_FILE,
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
runLoop(session, task);

console.log(`\n--- ${BUGGY_FILE} after ---`);
console.log(readWorkspaceFile(BUGGY_FILE));

console.log("--- session log (only source of truth) ---");
for (const event of session.read()) {
  console.log(JSON.stringify(event));
}
