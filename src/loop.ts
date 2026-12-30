/**
 * Loop：反复读会话、问模型、把下一步写回会话，直到最终回答。
 *
 * 循环自己不记住任务进度。每一轮都从 Session 日志重新读。
 */

import { mockModel } from "./model.ts";
import {
  readFinalAnswer,
  SessionLog,
  type SessionEvent,
} from "./session.ts";

const MAX_TURNS = 8;

export function runLoop(session: SessionLog, task: string): string {
  session.append({ type: "task", text: task });
  console.log(`session append: task = ${task}`);

  for (let turn = 1; turn <= MAX_TURNS; turn += 1) {
    const events = session.read();
    console.log(`\n--- turn ${turn} ---`);
    console.log("loop reads the session log:");
    printEvents(events);

    const alreadyDone = readFinalAnswer(events);
    if (alreadyDone) {
      console.log("loop sees a final answer in the log and stops");
      return alreadyDone;
    }

    console.log("loop asks mock-model for the next step");
    const step = mockModel(events);

    if (step.kind === "continue") {
      session.append({ type: "model_continue", note: step.note });
      console.log(`model decided: continue`);
      console.log(`session append: note = ${step.note}`);
      continue;
    }

    session.append({ type: "final", answer: step.answer });
    console.log(`model decided: stop`);
    console.log(`session append: final answer`);
    console.log(`final answer: ${step.answer}`);
    return step.answer;
  }

  throw new Error("loop stopped: too many turns without a final answer");
}

function printEvents(events: readonly SessionEvent[]): void {
  for (const event of events) {
    if (event.type === "task") {
      console.log(`  - task: ${event.text}`);
    } else if (event.type === "model_continue") {
      console.log(`  - continue: ${event.note}`);
    } else {
      console.log(`  - final: ${event.answer}`);
    }
  }
}
