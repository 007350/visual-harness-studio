/**
 * 最小循环：读任务 → 让模型决定下一步 → 直到给出最终回答。
 *
 * 这里没有工具、没有付费模型。mock 模型只根据会话里已经有的内容，
 * 决定“再走一步”还是“可以停了”。
 */

type Step =
  | { kind: "continue"; note: string }
  | { kind: "final"; answer: string };

type Session = {
  task: string;
  notes: string[];
};

function mockModel(session: Session): Step {
  // 第一步：先读任务，记下自己看见了什么。
  if (session.notes.length === 0) {
    return {
      kind: "continue",
      note: `I read the task: ${session.task}`,
    };
  }

  // 第二步：根据已经记下的内容，给出最终回答并停止。
  return {
    kind: "final",
    answer:
      `Final answer for "${session.task}": ` +
      `an agent is a loop. It reads the task, decides a next step, ` +
      `and stops only when the model returns a final answer.`,
  };
}

function runLoop(task: string): string {
  const session: Session = { task, notes: [] };
  console.log(`task: ${task}`);

  for (let turn = 1; turn <= 8; turn += 1) {
    console.log(`\n--- turn ${turn} ---`);
    console.log("loop reads the session, then asks the model for the next step");

    const step = mockModel(session);

    if (step.kind === "continue") {
      session.notes.push(step.note);
      console.log(`model decided: continue`);
      console.log(`note: ${step.note}`);
      continue;
    }

    console.log(`model decided: stop`);
    console.log(`final answer: ${step.answer}`);
    return step.answer;
  }

  throw new Error("loop stopped: too many turns without a final answer");
}

const task =
  process.argv.slice(2).join(" ").trim() ||
  "Explain what an agent loop does";

runLoop(task);
