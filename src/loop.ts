/**
 * Loop：反复读会话、问模型、执行它提出的工具，直到最终回答。
 *
 * 模型提议，harness 动手。工具结果写回会话后，循环继续。
 */

import { mockModel } from "./model.ts";
import {
  readFinalAnswer,
  SessionLog,
  type SessionEvent,
} from "./session.ts";
import { executeTool } from "./tools.ts";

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

    if (step.kind === "tool_call") {
      session.append({
        type: "tool_call",
        name: step.name,
        args: step.args,
      });
      console.log(`model proposed: ${step.name} ${JSON.stringify(step.args)}`);
      console.log("harness executes the tool; the model does not touch files");

      const result = executeTool({ name: step.name, args: step.args });
      session.append({
        type: "tool_result",
        name: result.name,
        ok: result.ok,
        output: result.output,
      });
      console.log(
        `session append: tool_result ${result.name} ok=${result.ok}`,
      );
      console.log(result.output);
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
    } else if (event.type === "tool_call") {
      console.log(`  - tool_call: ${event.name} ${JSON.stringify(event.args)}`);
    } else if (event.type === "tool_result") {
      console.log(`  - tool_result: ${event.name} ok=${event.ok}`);
    } else {
      console.log(`  - final: ${event.answer}`);
    }
  }
}
