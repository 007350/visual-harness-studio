import { useState, type CSSProperties } from "react";
import {
  BadgeCheck,
  Check,
  Flag,
  Layers,
  ListChecks,
  Search,
  Wrench,
  Workflow,
  X,
  type LucideIcon,
} from "lucide-react";
import type { ContextTurn } from "../../../src/loop.ts";
import type { Phase, PhaseId } from "../../../src/orchestration.ts";
import type { SessionEvent } from "../../../src/session.ts";

export type TracedTurn = ContextTurn & { phase: PhaseId };

const phaseTitle: Record<PhaseId, string> = {
  plan: "计划",
  inspect: "只读检查",
  execute: "主循环",
  verify: "回读确认",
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
      <p className="trace-hint">
        每一轮模型都从会话里重新读记录。选择下方轮次，对照会话里存了什么、这一轮模型实际看到了什么。
      </p>
      <div className="context-rounds" aria-label="模型轮次">
        {turns.map((entry, number) => (
          <button type="button" key={number} data-testid="context-round" data-phase={entry.phase}
            aria-pressed={number === index} onClick={() => setReview(number === index ? null : number)}>
            {phases.length ? `${phaseTitle[entry.phase]} · ` : ""}第 {entry.turn} 轮
          </button>
        ))}
      </div>
      {turn.budget && (
        <div className="budget-track" data-testid="budget-track">
          <span>任务步数</span>
          <progress max={turn.budget.limit} value={turn.budget.used} aria-label="已用步数" />
          <strong>{turn.budget.used} / {turn.budget.limit}</strong>
        </div>
      )}
      {turn.policy === "sliding-window" && (
        <p className="trace-hint" data-testid="window-trace">
          滑动窗口保留任务与交接信息。本轮有 {turn.hidden.length} 条记录留在会话中，未传给模型。
        </p>
      )}
      {turn.skill && (
        <details className="extension-detail" data-testid="context-skill" key={turn.skill.name}>
          <summary>技能指令 · {turn.skill.name}</summary>
          <pre>{turn.skill.instructions}</pre>
        </details>
      )}
      {turn.mcpTools.map(tool => (
        <details key={tool.name} className="extension-detail" data-testid="context-mcp">
          <summary>MCP 工具 · {tool.name}</summary>
          <pre>{tool.description}{"\n"}{JSON.stringify(tool.inputSchema, null, 2)}</pre>
        </details>
      ))}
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
      {turn.policy === "hide-first-read" && turn.hidden.length > 0 && turn.step.kind === "tool_call" && turn.step.name === "read_file" && (
        <p>首次读取仍保存在会话中。本轮看不到首次读取结果，因此再次读取。</p>
      )}
    </section>
  );
}

type PhaseLook = {
  who: string;
  what: string;
  Icon: LucideIcon;
  color: string;
};

const phaseLook: Record<PhaseId, PhaseLook> = {
  plan: {
    who: "只排步骤",
    what: "先把任务拆成几步：先看现状，再动手改，最后回头确认。这一步只列计划，不碰文件。",
    Icon: ListChecks,
    color: "#6a5bd8",
  },
  inspect: {
    who: "只读小助手",
    what: "另起一个小助手，只让它看、不让它改：先把文件读出来，原样交给主循环。",
    Icon: Search,
    color: "#1f8fd6",
  },
  execute: {
    who: "主循环",
    what: "主循环拿着小助手带回来的内容决定怎么改，再请工具把新内容写进文件。写不写由权限说了算。",
    Icon: Wrench,
    color: "#cf7410",
  },
  verify: {
    who: "只读小助手",
    what: "改完不算完：再派一个只读小助手重读一遍，看看文件和改之前是不是真的不一样了。",
    Icon: BadgeCheck,
    color: "#0d9276",
  },
  summary: {
    who: "交付结果",
    what: "把主循环的回答和复查结论合在一起，作为这次任务的最终结果。",
    Icon: Flag,
    color: "#1b7a4c",
  },
};

type Tone = "ok" | "bad" | "info";

type Fact = {
  tone: Tone;
  text: string;
  code?: string;
  change?: [string, string];
  pending?: boolean;
};

type ToolChip = { name: string; state: "ok" | "bad" | "pending" };

export function OrchestrationTrace({ phases, running, review }: { phases: Phase[]; running: boolean; review: boolean }) {
  const reviewSteps: Partial<Record<PhaseId, string>> = {
    execute: "主循环根据检查结果给出审查意见，只读技能不会请求写入。",
    verify: "小助手再次读取文件，核对审查结论和文件内容。",
  };
  const helpers = phases.filter(({ id }) => id === "inspect" || id === "verify").length;
  const writes = phases.reduce(
    (total, phase) =>
      total + (phase.events ?? []).filter((event) => event.type === "tool_call" && event.name === "write_file").length,
    0,
  );
  const finished = phases.some(({ id }) => id === "summary");
  return (
    <section className="run-trace orch-trace" data-testid="orchestration-trace">
      <header className="orch-head">
        <h3><Workflow size={16} /> 编排记录</h3>
        <span className={`orch-state${running ? " is-live" : ""}`}>
          {running ? "进行中" : finished ? "已完成" : "已停止"}
        </span>
      </header>
      <p className="orch-intro">
        {running ? `目前走到第 ${phases.length} 步` : `一共 ${phases.length} 步`}
        {helpers > 0 ? `，请了 ${helpers} 次只读小助手` : ""}
        {writes > 0 ? `，请求写入 ${writes} 次` : ""}。
      </p>
      <ol className="orch-flow">
        {phases.map((phase, index) => {
          const look = phaseLook[phase.id];
          const Icon = look.Icon;
          const active = running && index === phases.length - 1;
          const fact = factFor(phase, phases, active, review);
          const calls = phase.id === "execute" ? toolCalls(phase.events ?? []) : [];
          const handoff = phase.id === "execute" && (phase.events ?? []).some((event) => event.type === "handoff");
          const planSteps =
            phase.id === "plan" ? phase.detail.replace(/。\s*$/, "").split(/\s*→\s*/) : [];
          return (
            <li
              key={phase.id}
              className="orch-step"
              data-testid="orchestration-phase"
              data-phase={phase.id}
              data-active={active || undefined}
              style={{ "--step": look.color } as CSSProperties}
            >
              <span className="orch-node" aria-hidden="true"><Icon size={14} /></span>
              <div className="orch-card">
                <div className="orch-card-head">
                  <strong>{phaseTitle[phase.id]}</strong>
                  <span className="orch-who">{look.who}</span>
                </div>
                <p className="orch-what">{(review && reviewSteps[phase.id]) || look.what}</p>
                {planSteps.length > 0 && (
                  <ol className="orch-plan">
                    {planSteps.map((step, stepIndex) => (
                      <li key={stepIndex} className="orch-plan-step">
                        <span className="orch-plan-no" aria-hidden="true">{stepIndex + 1}</span>
                        {step}
                      </li>
                    ))}
                  </ol>
                )}
                {phase.id === "execute" && (handoff || calls.length > 0) && (
                  <div className="orch-actions">
                    {handoff && (
                      <span className="orch-action" data-state="ok">
                        <Check size={11} aria-hidden="true" /> 收到检查结果
                      </span>
                    )}
                    {calls.map((call, callIndex) => (
                      <span key={callIndex} className="orch-action" data-state={call.state}>
                        {call.state === "ok" ? (
                          <Check size={11} aria-hidden="true" />
                        ) : call.state === "pending" ? null : (
                          <X size={11} aria-hidden="true" />
                        )}
                        {call.name}
                        {call.state === "pending" ? " 进行中" : call.state === "ok" ? " 成功" : " 失败"}
                      </span>
                    ))}
                  </div>
                )}
                {fact && (
                  <div className="orch-fact" data-tone={fact.tone} data-pending={fact.pending || undefined}>
                    <span className="orch-fact-mark" aria-hidden="true">
                      {fact.tone === "ok" ? (
                        <Check size={12} />
                      ) : fact.tone === "bad" ? (
                        <X size={12} />
                      ) : (
                        <span className="orch-dot" />
                      )}
                    </span>
                    <div className="orch-fact-body">
                      <span className="orch-fact-text">{fact.text}</span>
                      {fact.change ? (
                        <span className="orch-change">
                          <span className="orch-change-row">
                            <i>改前</i>
                            <code>{fact.change[0]}</code>
                          </span>
                          <span className="orch-change-row">
                            <i>改后</i>
                            <code>{fact.change[1]}</code>
                          </span>
                        </span>
                      ) : fact.code ? (
                        <code className="orch-code">{fact.code}</code>
                      ) : null}
                    </div>
                  </div>
                )}
                {phase.id === "summary" && <blockquote className="orch-answer">{phase.detail}</blockquote>}
                {phase.events && (
                  <details className="orch-detail">
                    <summary>{phase.events.length} 条会话记录</summary>
                    <ol className="orch-events">
                      {phase.events.map((event, eventIndex) => (
                        <li
                          key={eventIndex}
                          className="orch-event"
                          data-type={event.type}
                          data-ok={event.type === "tool_result" || event.type === "handoff" ? event.ok : undefined}
                        >
                          <span className="orch-event-no">{eventIndex + 1}</span>
                          <div className="orch-event-body">
                            <span className="orch-event-label">{eventLabel(event)}</span>
                            {(event.type === "tool_result" || event.type === "handoff") && (
                              <pre className="orch-event-pre">{event.output}</pre>
                            )}
                          </div>
                        </li>
                      ))}
                    </ol>
                  </details>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function factFor(phase: Phase, phases: readonly Phase[], active: boolean, review: boolean): Fact | null {
  const events = phase.events ?? [];
  const path = pathOf(events);
  if (phase.id === "inspect") {
    const read = lastResult(events, "read_file");
    if (read && read.ok) {
      return { tone: "info", text: `小助手读到了 ${path} 现在的样子：`, code: gist(read.output) };
    }
    if (read) return { tone: "bad", text: `小助手没能读到 ${path}：`, code: gist(read.output) };
    return active ? { tone: "info", text: `小助手正在读 ${path}…`, pending: true } : null;
  }
  if (phase.id === "execute") {
    const check = lastResult(events, "check_add");
    if (check) return { tone: check.ok ? "info" : "bad", text: "MCP · check_add", code: check.output };
    const write = lastResult(events, "write_file");
    if (write && write.ok) return { tone: "ok", text: `写入成功，新内容已经写进 ${path}。` };
    if (write) return { tone: "bad", text: `${denialText(write.output)}，${path} 保持原样。`, code: gist(write.output) };
    const calls = toolCalls(events);
    const pending = calls.at(-1);
    if (pending?.state === "pending") {
      return { tone: "info", text: `主循环请工具执行 ${pending.name}，正在等结果…`, pending: true };
    }
    if (events.some((event) => event.type === "final")) {
      return { tone: "info", text: `主循环看了看，决定不再改 ${path}。` };
    }
    return active ? { tone: "info", text: "主循环正在读会话、想下一步…", pending: true } : null;
  }
  if (phase.id === "verify") {
    const read = lastResult(events, "read_file");
    const before = lastResult(phases.find(({ id }) => id === "inspect")?.events ?? [], "read_file");
    if (read && read.ok) {
      const afterLine = gist(read.output);
      const beforeLine = before && before.ok ? gist(before.output) : undefined;
      if (beforeLine !== undefined && beforeLine === afterLine) {
        if (review) return { tone: "info", text: "只读审查结束，文件保持原样。", code: afterLine };
        return { tone: "bad", text: "小助手读回来还是原样，这次改动没有生效：", code: afterLine };
      }
      if (beforeLine !== undefined) {
        return {
          tone: "ok",
          text: "小助手读回来的内容已经变了，改动确实写进去了：",
          change: [beforeLine, afterLine],
        };
      }
      return { tone: "info", text: `小助手读回了 ${path} 的内容：`, code: afterLine };
    }
    if (read) return { tone: "bad", text: `回读时没能打开 ${path}：`, code: gist(read.output) };
    return active ? { tone: "info", text: `小助手正在重读 ${path}…`, pending: true } : null;
  }
  return null;
}

function lastResult(events: readonly SessionEvent[], name: string) {
  const results = events.filter(
    (event): event is Extract<SessionEvent, { type: "tool_result" }> =>
      event.type === "tool_result" && event.name === name,
  );
  return results.at(-1);
}

function toolCalls(events: readonly SessionEvent[]): ToolChip[] {
  const calls: ToolChip[] = [];
  for (const event of events) {
    if (event.type === "tool_call") {
      calls.push({ name: event.name, state: "pending" });
      continue;
    }
    if (event.type !== "tool_result") continue;
    for (let index = calls.length - 1; index >= 0; index -= 1) {
      if (calls[index].name === event.name && calls[index].state === "pending") {
        calls[index] = { name: event.name, state: event.ok ? "ok" : "bad" };
        break;
      }
    }
  }
  return calls;
}

function pathOf(events: readonly SessionEvent[]) {
  for (const event of events) {
    if (event.type === "tool_call" && event.args.path) return event.args.path;
  }
  return "文件";
}

function gist(output: string) {
  const lines = output
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  return (
    lines.find((line) => /\breturn\b/.test(line)) ??
    lines.find((line) => /=>|throw |function |class /.test(line)) ??
    lines[0] ??
    output.trim()
  );
}

function denialText(output: string) {
  if (output.includes("read-only")) return "当前权限只允许读取，写入被拦下了";
  if (output.includes("approval")) return "这次写入没有获批，被拦下了";
  return "写入被拦下了";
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
