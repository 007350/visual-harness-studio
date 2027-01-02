import { runTurns, TurnLimitExceeded, type LoopEngine } from "./loop.ts";

export class BudgetExceeded extends Error {
  constructor(limit: number) {
    super(`已用完 ${limit} 步模型调用预算，任务提前停止。已执行的操作仍然保留。`);
    this.name = "BudgetExceeded";
  }
}

// One instance per task. Each phase may only spend the remaining model calls.
export function budgetLoop(limit: number): LoopEngine {
  if (!Number.isSafeInteger(limit) || limit < 1) throw new Error("步数预算必须为正整数。");
  let used = 0;
  return async (session, task, runtime) => {
    if (used >= limit) throw new BudgetExceeded(limit);
    try {
      return await runTurns(session, task, {
        ...runtime,
        onTurn(turn) {
          used++;
          runtime.onTurn?.({ ...turn, budget: { used, limit } });
        },
      }, limit - used);
    } catch (error) {
      if (error instanceof TurnLimitExceeded) throw new BudgetExceeded(limit);
      throw error;
    }
  };
}
