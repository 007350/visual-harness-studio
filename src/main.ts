/**
 * 第 1 课入口：建一份空会话，跑一个 mock 任务，直到最终回答。
 */

import { runLoop } from "./loop.ts";
import { SessionLog } from "./session.ts";

const task =
  process.argv.slice(2).join(" ").trim() ||
  "Explain what an agent loop does";

const session = new SessionLog();
runLoop(session, task);

console.log("\n--- session log (only source of truth) ---");
for (const event of session.read()) {
  console.log(JSON.stringify(event));
}
