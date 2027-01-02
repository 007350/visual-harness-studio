import { Fragment, Suspense, useState, useEffect } from "react";
import {
  Bot,
  Orbit,
  Pause,
  StepForward,
  StepBack,
  RotateCcw,
  Layers3,
  PanelLeft,
  PanelRight,
  Scan,
  Tags,
  Play,
  Cpu,
  Infinity as LoopIcon,
  Wrench,
  Layers,
  ShieldCheck,
  Workflow,
  Terminal,
  ScrollText,
  Activity,
  Box,
  Crosshair,
  X,
  Mouse,
} from "lucide-react";
import type { LoopActivity } from "../../../src/loop.ts";
import type { ContextPolicy } from "../../../src/context.ts";
import { runAgent, type HostBindings } from "../../../src/run-agent.ts";
import { AgentManager } from "./AgentManager.tsx";
import { useAgentLibrary } from "./agent-library.ts";
import type { OrchestrationPolicy, Phase, PhaseId } from "../../../src/orchestration.ts";
import type { PermissionPolicy, ToolCall } from "../../../src/permission.ts";
import { SessionLog, type SessionEvent } from "../../../src/session.ts";
import { ENGINE_ROWS, MODULES, PRESETS, type ModuleId } from "./modules.ts";
import { ExtensionControls, useStudioExtensions } from "./Extensions.tsx";
import { lessons, notes, type Demo } from "./mechanisms.ts";
import { StudioScene } from "./StudioScene.tsx";
import { ContextTrace, OrchestrationTrace, type TracedTurn } from "./RunTrace.tsx";

type RunState = "idle" | "running" | "stopped" | "error";

const icons = {
  "react-loop": LoopIcon,
  "mock-model": Cpu,
  "typed-tools": Wrench,
  "studio-host": Terminal,
};

export function App() {
  const [labels, setLabels] = useState(true);
  const [reset, setReset] = useState(0);
  const [demo, setDemo] = useState<Demo | null>(null);
  const [separated, setSeparated] = useState(false);
  function choose(id: ModuleId | null) {
    setSelected(id);
    setHovered(null);
    setSeparated(false);
    setDemo(
      id && id !== "loop" && !running && !events.length
        ? {
            id,
            stage: 0,
            playing: !window.matchMedia("(prefers-reduced-motion: reduce)")
              .matches,
          }
        : null,
    );
  }
  useEffect(() => {
    if (!demo?.playing) return;
    const timer = window.setTimeout(() => {
      setDemo((current) =>
        current === demo
          ? {
              ...demo,
              stage: Math.min(2, demo.stage + 1),
              playing: demo.stage < 2,
            }
          : current,
      );
    }, 2100);
    return () => window.clearTimeout(timer);
  }, [demo]);
  function home() {
    setSelected(null);
    setDemo(null);
    setSeparated(false);
    setHovered(null);
    setReset((n) => n + 1);
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) home();
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const [leftOpen, setLeftOpen] = useState(() => window.innerWidth >= 1150);
  const [rightOpen, setRightOpen] = useState(() => window.innerWidth > 850);
  const [managerOpen, setManagerOpen] = useState(false);
  const library = useAgentLibrary();
  const { agent, setAgent } = library;
  const { context: contextPolicy, permission: permissionPolicy, orchestration: orchestrationPolicy } = agent.modules;
  const presetId = agent.view === "minimal" ? "minimal"
    : orchestrationPolicy === "plan-then-act" ? "plan-then-act" : "default";
  const [selected, setSelected] = useState<ModuleId | null>(null);
  const [hovered, setHovered] = useState<ModuleId | null>(null);
  const dock = useStudioExtensions(agent.extensions, extensions => setAgent({ ...agent, extensions }));
  const extensionsReady = !dock.enabled || !!dock.client;
  const [task, setTask] = useState("修好失败的 add() 测试");
  const [running, setRunning] = useState(false);
  const [runState, setRunState] = useState<RunState>("idle");
  const [runStatus, setRunStatus] = useState("还没运行。");
  const [events, setEvents] = useState<SessionEvent[]>([]);
  const [turns, setTurns] = useState<TracedTurn[]>([]);
  const [runSkill, setRunSkill] = useState<string>();
  const [phases, setPhases] = useState<Phase[]>([]);
  const [runNumber, setRunNumber] = useState(0);
  const [runActivity, setRunActivity] = useState<LoopActivity | null>(null);
  const [permission, setPermission] = useState<Extract<LoopActivity, { kind: "permission" }> | null>(null);
  const [writePermission, setWritePermission] = useState<Extract<LoopActivity, { kind: "permission" }> | null>(null);
  const [approval, setApproval] = useState<{ call: ToolCall; decide: (allowed: boolean) => void } | null>(null);

  const preset = PRESETS.find((item) => item.id === presetId) ?? PRESETS[0];
  const selectedModule =
    MODULES.find((module) => module.id === selected) ?? null;

  const phase = phases.at(-1)?.id;
  const gateState = running ? permission : writePermission ?? permission;
  const activity = running
    ? activityText(runActivity)
    : hovered
      ? `悬停：${hovered}`
      : selected
        ? `已选中：${selected}`
        : "点击模型或标签，查看模块说明。";

  const explanation = selectedModule ? (
    <section
      className={rightOpen ? "explain-panel" : "explain"}
      data-testid="module-explain"
    >
      <div className="kicker">{selectedModule.title}</div>
      <h2>它是干什么的</h2>
      <p>{selectedModule.explain.role}</p>
      <h2>没有它会怎样</h2>
      <p>{selectedModule.explain.without}</p>
      <h2>{demo ? lessons[demo.id][demo.stage] : "这次运行"}</h2>
      <p>
        {demo
          ? notes[demo.id][demo.stage]
          : runSummary(selectedModule.id, events, runStatus, turns, writePermission ?? permission, phases)}
      </p>
      <h2>你可以把它换成什么</h2>
      <p>{selectedModule.explain.swap}</p>
    </section>
  ) : null;

  useEffect(() => {
    const narrow = window.matchMedia("(max-width: 850px)");
    function collapsePanels() {
      if (narrow.matches) {
        setLeftOpen(false);
        setRightOpen(false);
      }
    }
    narrow.addEventListener("change", collapsePanels);
    return () => narrow.removeEventListener("change", collapsePanels);
  }, []);

  async function startRun() {
    if (running || !extensionsReady) return;
    const session = new SessionLog();
    dock.workspace.reset();
    setDemo(null);
    setRunning(true);
    setEvents([]);
    setTurns([]);
    setPhases([]);
    setRunSkill(dock.skill?.name);
    setRunNumber((number) => number + 1);
    setRunActivity(null);
    setPermission(null);
    setWritePermission(null);
    setRunState("running");
    setRunStatus("Loop 正在运行。");
    let activePhase: PhaseId = "execute";
    const runtime: HostBindings = {
      executeTool: dock.workspace.executeTool,
      skill: dock.skill,
      mcp: dock.client,
      pauseMs: 1150,
      askPermission(call) {
        return new Promise((decide) => setApproval({ call, decide }));
      },
      onTurn(turn) {
        const traced = { ...turn, phase: activePhase };
        setTurns((previous) => [...previous, traced]);
      },
      onActivity(next) {
        setRunActivity(next);
        if (next.kind === "permission") {
          setPermission(next);
          if (next.call.name === "write_file") setWritePermission(next);
        }
      },
      onUpdate(nextEvents) {
        setEvents([...nextEvents]);
      },
    };
    try {
      const goal = task.trim() || "修好失败的 add() 测试";
      const answer = await runAgent(agent, session, goal, runtime, (next) => {
        if (next.id !== activePhase) setRunActivity(null);
        activePhase = next.id;
        setPhases((previous) => [
          ...previous.filter((entry) => entry.id !== next.id),
          next,
        ]);
      });
      setRunState("stopped");
      setRunStatus(`Loop 已停止。最终回答：${answer}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setRunState("error");
      setRunStatus(`运行失败：${message}`);
    } finally {
      setRunning(false);
      setApproval(null);
    }
  }

  function decidePermission(allowed: boolean) {
    approval?.decide(allowed);
    setApproval(null);
  }

  function changeOrchestration(policy: OrchestrationPolicy) {
    setAgent({
      ...agent,
      view: policy === "plan-then-act" ? "full" : agent.view,
      modules: { ...agent.modules, orchestration: policy },
    });
  }

  function closeManager(changed: boolean) {
    setManagerOpen(false);
    if (!changed) return;
    home();
    setEvents([]);
    setTurns([]);
    setPhases([]);
    setRunSkill(undefined);
    setRunActivity(null);
    setPermission(null);
    setWritePermission(null);
    setRunState("idle");
    setRunStatus("还没运行。");
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">
            <Orbit size={22} />
          </span>
          Harness Studio
        </div>
        <div className="view-title">
          <Box size={16} /> 云端教学 <span>/</span> {preset.title}
        </div>
        <div className="top-actions">
          <button className="config-trigger" aria-label="Agent 配置" aria-haspopup="dialog"
            title={agent.name + (library.dirty ? " · 未保存" : " · Agent 配置")}
            data-testid="agent-config" data-dirty={library.dirty} disabled={running}
            onClick={() => setManagerOpen(true)}>
            <Bot size={17} /><span>{library.active ?? "Agent 配置"}</span>
          </button>
          <button
            aria-label="显示模块标签"
            aria-pressed={labels}
            title="显示模块标签"
            onClick={() => {
              setHovered(null);
              setLabels(!labels);
            }}
          >
            <Tags size={16} />
            <span>标签</span>
          </button>
          <button aria-label="重置视角" title="重置视角 (Esc)" onClick={home}>
            <Scan size={16} />
            <span>重置视角</span>
          </button>
        </div>
      </header>

      <div className="studio">
        <aside
          className={`panel left${leftOpen ? "" : " collapsed"}`}
          data-testid="panel-left"
        >
          <button
            className="collapse"
            data-testid="collapse-left"
            aria-label={leftOpen ? "收起左侧面板" : "展开左侧面板"}
            onClick={() => {
              if (window.innerWidth <= 850) setRightOpen(false);
              setLeftOpen((open) => !open);
            }}
          >
            <PanelLeft size={17} />
          </button>
          {leftOpen ? (
            <>
              <h3>
                <Layers size={16} /> 预设
              </h3>
              {PRESETS.map((item) => (
                <button
                  key={item.id}
                  className={`preset${item.id === presetId ? " active" : ""}`}
                  data-testid={`preset-${item.id}`}
                  disabled={running}
                  onClick={() => {
                    if (window.innerWidth <= 850) setLeftOpen(false);
                    setAgent({
                      ...agent,
                      view: item.id === "minimal" ? "minimal" : "full",
                      modules: { ...agent.modules, orchestration: item.id === "plan-then-act" ? "plan-then-act" : "none" },
                    });
                    home();
                  }}
                >
                  <span
                    className={`radio${item.id === presetId ? " on" : ""}`}
                  />
                  {item.title}
                </button>
              ))}
              <h3>
                <Cpu size={16} /> 引擎
              </h3>
              <div className="run-policies">
                <label>
                  <Layers size={15} /> Context
                  <select data-testid="context-policy" disabled={running} value={contextPolicy}
                    onChange={(event) => setAgent({ ...agent, modules: { ...agent.modules, context: event.target.value as ContextPolicy } })}>
                    <option value="full-history">完整历史</option>
                    <option value="hide-first-read">第 2 轮隐藏首次读取</option>
                  </select>
                </label>
                <label>
                  <ShieldCheck size={15} /> Permission
                  <select data-testid="permission-policy" disabled={running} value={permissionPolicy}
                    onChange={(event) => setAgent({ ...agent, modules: { ...agent.modules, permission: event.target.value as PermissionPolicy } })}>
                    <option value="allow">允许读写</option>
                    <option value="read-only">只读</option>
                    <option value="ask-before-write">写入前询问</option>
                  </select>
                </label>
                <label>
                  <Workflow size={15} /> Orchestration
                  <select data-testid="orchestration-policy" disabled={running} value={orchestrationPolicy}
                    onChange={(event) => changeOrchestration(event.target.value as OrchestrationPolicy)}>
                    <option value="none">单循环</option>
                    <option value="plan-then-act">先计划再执行</option>
                  </select>
                </label>
              </div>
              <ExtensionControls dock={dock} running={running} />
              <details className="builtin-engines">
                <summary>内置引擎</summary>
                {ENGINE_ROWS.map((engine) => {
                  const Icon = icons[engine.id];
                  return (
                    <div key={engine.id} className="engine-row">
                      <span className="engine-mark">
                        <Icon size={16} />
                      </span>
                      {engine.id}
                    </div>
                  );
                })}
              </details>
            </>
          ) : null}
        </aside>

        <main className="canvas-wrap" data-active-tool={running && runActivity?.kind === "tool" ? runActivity.call.name : undefined} data-permission-state={gateState?.state}>
          <Suspense fallback={<p className="activity" role="status">正在加载 3D 场景…</p>}>
            <StudioScene
              visible={[...preset.modules]}
              selected={selected}
              hovered={hovered}
              motion={{ events: phases.at(-1)?.events ?? events, running, demo, separated, activity: runActivity, permission: gateState, phase, context: turns.at(-1) }}
              extensions={{
                skill: dock.skill?.name, connected: !!dock.client,
                onSkill: dock.cycleSkill, onPlug: dock.toggleMcp,
              }}
              labels={labels}
              reset={reset}
              onHover={setHovered}
              onSelect={choose}
            />
          </Suspense>
          {selectedModule ? (
            <button className="back" onClick={home}>
              <X size={15} /> 返回全景
            </button>
          ) : (
            <div className="hint">
              <Mouse size={15} /> 拖动旋转 · 滚轮缩放 · 右键平移
            </div>
          )}
          {selected && (
            <button
              className="split-control"
              aria-pressed={separated}
              onClick={() => setSeparated(!separated)}
            >
              <Layers3 size={16} />
              {separated ? "合拢" : "拆解"}
            </button>
          )}
          {selected && selected !== "loop" && !running && (
            <div className="lesson" data-testid="lesson">
              {demo ? (
                <>
                  <div className="lesson-copy">
                    <small>
                      {demo.id} · 机构演示 {demo.stage + 1}/3
                    </small>
                    <strong aria-live="polite">
                      {lessons[demo.id][demo.stage]}
                    </strong>
                  </div>
                  <div className="lesson-controls">
                    <button
                      title="上一步"
                      disabled={!demo.stage}
                      onClick={() =>
                        setDemo({
                          ...demo,
                          playing: false,
                          stage: demo.stage - 1,
                        })
                      }
                    >
                      <StepBack size={15} />
                    </button>
                    <button
                      className="play-demo"
                      title={
                        demo.playing
                          ? "暂停"
                          : demo.stage === 2
                            ? "重播"
                            : "播放"
                      }
                      onClick={() =>
                        setDemo({
                          ...demo,
                          playing: !demo.playing,
                          stage:
                            !demo.playing && demo.stage === 2 ? 0 : demo.stage,
                        })
                      }
                    >
                      {demo.playing ? (
                        <Pause size={16} />
                      ) : demo.stage === 2 ? (
                        <RotateCcw size={16} />
                      ) : (
                        <Play size={16} />
                      )}
                    </button>
                    <button
                      title="下一步"
                      disabled={demo.stage === 2}
                      onClick={() =>
                        setDemo({
                          ...demo,
                          playing: false,
                          stage: demo.stage + 1,
                        })
                      }
                    >
                      <StepForward size={15} />
                    </button>
                    <button title="退出演示" onClick={() => setDemo(null)}>
                      <X size={15} />
                    </button>
                  </div>
                </>
              ) : (
                <button
                  onClick={() =>
                    setDemo({ id: selected, stage: 0, playing: true })
                  }
                >
                  <Play size={15} /> 演示工作原理
                </button>
              )}
            </div>
          )}
          {selectedModule && !rightOpen ? explanation : null}
        </main>

        <aside
          className={`panel right${rightOpen ? "" : " collapsed"}`}
          data-testid="panel-right"
        >
          <button
            className="collapse"
            data-testid="collapse-right"
            aria-label={rightOpen ? "收起右侧面板" : "展开右侧面板"}
            onClick={() => {
              if (window.innerWidth <= 850) setLeftOpen(false);
              setRightOpen((open) => !open);
            }}
          >
            <PanelRight size={17} />
          </button>
          {rightOpen ? (
            <>
              <h3>
                <Crosshair size={16} /> 任务
              </h3>
              <p className="workspace-note">教学沙盒 · 每次重置 add.js</p>
              <textarea
                className="task"
                aria-label="任务内容"
                disabled={running}
                value={task}
                onChange={(event) => setTask(event.target.value)}
              />
              <button
                className="run"
                type="button"
                data-testid="start-run"
                disabled={running || !extensionsReady}
                onClick={() => {
                  void startRun();
                }}
              >
                <Play size={15} fill="currentColor" />{" "}
                {running ? "Loop 运行中" : extensionsReady ? "开始一次运行" : dock.error ? "请先断开故障服务" : "等待 MCP 连接"}
              </button>
              <p
                className="run-status"
                data-testid="run-status"
                data-state={approval ? "waiting" : runState}
                data-outcome={runState === "stopped" && writePermission?.state === "denied" ? "denied" : undefined}
              >
                {approval ? `等待授权写入 ${approval.call.args.path}` : runStatus}
              </p>
              {explanation}
              <h3>
                <ScrollText size={16} /> 会话日志
              </h3>
              <div className="session-log" data-testid="session-log">
                {events.length === 0 ? (
                  <span className="log-empty">还没有记录。</span>
                ) : (
                  events.map((event, index) => (
                    <Fragment key={index}>
                      <LogLine event={event} index={index} />
                      {"\n"}
                    </Fragment>
                  ))
                )}
              </div>
              {turns.length > 0 && <ContextTrace key={runNumber} turns={turns} events={events} phases={phases} />}
              {phases.length > 0 && <OrchestrationTrace phases={phases} running={running} review={runSkill === "review-add"} />}
              <h3>
                <Activity size={16} /> 活动
              </h3>
              <pre className="activity">{activity}</pre>
            </>
          ) : null}
        </aside>
      </div>
      {managerOpen && <AgentManager library={library} close={closeManager} />}
      {approval && (
        <section className="permission-prompt" aria-labelledby="approval-heading" data-testid="permission-prompt">
          <h2 id="approval-heading"><ShieldCheck size={18} /> 是否允许写入 {approval.call.args.path}？</h2>
          <pre>{approval.call.args.content}</pre>
          <div>
            <button type="button" data-testid="permission-deny" onClick={() => decidePermission(false)}>拒绝</button>
            <button type="button" data-testid="permission-allow" onClick={() => decidePermission(true)}>允许这次写入</button>
          </div>
        </section>
      )}
    </div>
  );
}

function LogLine({ event, index }: { event: SessionEvent; index: number }) {
  let label: string;
  let detail: string;
  if (event.type === "task") {
    label = "task";
    detail = event.text;
  } else if (event.type === "tool_call") {
    label = "tool_call";
    detail = `${event.name} ${JSON.stringify(event.args)}`;
  } else if (event.type === "tool_result") {
    label = "tool_result";
    detail = `${event.name} ok=${event.ok}\n${event.output}`;
  } else if (event.type === "handoff") {
    label = "handoff";
    detail = `只读检查交接 ${event.name} ok=${event.ok}\n${event.output}`;
  } else {
    label = "final";
    detail = event.answer;
  }
  return (
    <div className={`log-line log-${event.type}`} data-ok={event.type === "tool_result" ? event.ok : undefined}>
      <span className="log-index">{index + 1}.</span>{" "}
      <span className="log-type">{label}:</span>{" "}
      <span className="log-text">{detail}</span>
    </div>
  );
}

function runSummary(
  id: ModuleId,
  events: SessionEvent[],
  status: string,
  turns: TracedTurn[],
  permission: Extract<LoopActivity, { kind: "permission" }> | null,
  phases: Phase[],
): string {
  if (id === "context" && turns.length) {
    const turn = turns.at(-1)!;
    return `第 ${turn.turn} 轮模型看到了 ${turn.visible.length} 条记录。${turn.skill ? "已加载 " + turn.skill.name + "。" : ""}${turn.hidden.length ? `隐藏的第 ${turn.hidden.join("、")} 条记录仍保存在会话中。` : "本轮传入完整历史。"}`;
  }
  if (id === "permission" && permission) return activityText(permission);
  if (id === "orchestration" && phases.length) return phases.at(-1)!.detail;
  if (events.length === 0) {
    return "还没运行。点任务面板的“开始一次运行”，先看 Loop 怎样读会话并停在最终回答。";
  }
  if (id === "loop") {
    return `${status} 这一次日志里有 ${events.length} 条记录。`;
  }
  if (id === "session") return `会话已记录 ${events.length} 条事件。`;
  if (id === "tools")
    return `已返回 ${events.filter((e) => e.type === "tool_result").length} 次工具结果。`;
  if (id === "model")
    return `模拟模型已提出 ${events.filter((e) => e.type === "tool_call").length} 次工具调用。`;
  if (id === "host") return "终端同步显示这次模拟任务的工具调用和执行结果。";
  return "本次运行的记录会显示在任务面板。";
}

function activityText(activity: LoopActivity | null): string {
  if (!activity) return "Loop 正在接收任务。";
  if (activity.kind === "context") return `Context 第 ${activity.input.turn} 轮传入 ${activity.input.visible.length} 条记录。`;
  if (activity.kind === "tool") return `Tools 正在执行 ${activity.call.name}。`;
  if (activity.kind === "result") return activity.executed ? "工具结果已写入会话。" : "权限拒绝已写入会话。";
  const states = { pending: "等待批准", allowed: "已允许", denied: "已拒绝" };
  return `Permission ${states[activity.state]} ${activity.call.name}。`;
}
