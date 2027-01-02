import { useState } from "react";
import { Layers, Workflow } from "lucide-react";
import type { ContextTurn } from "../../../src/loop.ts";
import type { Phase, PhaseId } from "../../../src/orchestration.ts";
import type { SessionEvent } from "../../../src/session.ts";

export type TracedTurn = ContextTurn & { phase: PhaseId };

const phaseTitle: Record<PhaseId, string> = {
  plan: "计划",
  inspect: "检查子任务",
  execute: "主循环",
  verify: "验证子任务",
  summary: "汇总",
};

export function ContextTrace({ turns, events, phases }: {
  turns: TracedTurn[];
  events: SessionEvent[];
  phases: Phase[];
}) {
  const [review, setReview] = useState<number | null>(null);
  const index = review ?? turns.length - 1;
  const turn = turns[index];
  const history = phases.find(({ id }) => id === turn.phase)?.events ?? events;
  const count = turn.visible.length + turn.hidden.length;
  return (
    <section className="run-trace" data-testid="context-trace">
      <h3><Layers size={16} /> 模型上下文</h3>
      <div className="context-rounds" aria-label="模型轮次">
        {turns.map((entry, number) => (
          <button type="button" key={number} data-testid="context-round" data-phase={entry.phase}
            aria-pressed={number === index} onClick={() => setReview(number === index ? null : number)}>
            {phases.length ? `${phaseTitle[entry.phase]} · ` : ""}第 {entry.turn} 轮
          </button>
        ))}
      </div>
      <div className="context-compare">
        <div>
          <h4>会话记录（{count}）</h4>
          <ol data-testid="context-history">
            {history.slice(0, count).map((event, record) => (
              <li key={record} value={record + 1} data-hidden={turn.hidden.includes(record + 1)}>
                {eventLabel(event)}
                {turn.hidden.includes(record + 1) && <small>本轮隐藏</small>}
              </li>
            ))}
          </ol>
        </div>
        <div>
          <h4>模型可见（{turn.visible.length}）</h4>
          <ol data-testid="context-visible">
            {turn.visible.map(({ number, event }) => (
              <li key={number} value={number}>
                <details>
                  <summary>{eventLabel(event)}</summary>
                  <pre>{eventDetail(event)}</pre>
                </details>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <p data-testid="context-next-step">{turn.step.kind === "tool_call" ? `模型接下来请求 ${turn.step.name}。` : "模型接下来给出最终回答。"}</p>
      {turn.hidden.length > 0 && turn.step.kind === "tool_call" && turn.step.name === "read_file" && (
        <p>首次读取仍保存在会话中。这一轮模型只看到了任务，因此再次读取。</p>
      )}
    </section>
  );
}

export function OrchestrationTrace({ phases }: { phases: Phase[] }) {
  return (
    <section className="run-trace" data-testid="orchestration-trace">
      <h3><Workflow size={16} /> 编排记录</h3>
      <ol className="phase-list">
        {phases.map((phase) => (
          <li key={phase.id} data-testid="orchestration-phase" data-phase={phase.id}>
            <strong>{phaseTitle[phase.id]}</strong>
            <p>{phase.detail}</p>
            {phase.events && (
              <details>
                <summary>{phase.events.length} 条会话记录</summary>
                <ol>
                  {phase.events.map((event, index) => (
                    <li key={index}>
                      {eventLabel(event)}
                      {(event.type === "tool_result" || event.type === "handoff") && <pre>{event.output}</pre>}
                    </li>
                  ))}
                </ol>
              </details>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

function eventLabel(event: SessionEvent) {
  switch (event.type) {
    case "task": return "任务";
    case "handoff": return "检查结果交接";
    case "tool_call": return `请求 ${event.name}`;
    case "tool_result": return `${event.name} ${event.ok ? "成功" : "失败"}`;
    case "final": return "最终回答";
  }
}

function eventDetail(event: SessionEvent) {
  switch (event.type) {
    case "task": return event.text;
    case "tool_call": return JSON.stringify(event.args, null, 2);
    case "handoff":
    case "tool_result": return event.output;
    case "final": return event.answer;
  }
}
