import { Fragment, useState, useEffect } from "react";
import {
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
import { runLoop } from "../../../src/loop.ts";
import { mockModel } from "../../../src/model.ts";
import { SessionLog, type SessionEvent } from "../../../src/session.ts";
import { ENGINE_ROWS, MODULES, PRESETS, type ModuleId } from "./modules.ts";
import { createMockWorkspace } from "./mockWorkspace.ts";
import { lessons, notes, type Demo } from "./mechanisms.ts";
import { StudioScene } from "./StudioScene.tsx";

type RunState = "idle" | "running" | "stopped" | "error";

const icons = {
  "react-loop": LoopIcon,
  "mock-model": Cpu,
  "typed-tools": Wrench,
  "prune-context": Layers,
  "allow-ask-deny": ShieldCheck,
  none: Workflow,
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
      if (e.key === "Escape") home();
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const [leftOpen, setLeftOpen] = useState(() => window.innerWidth >= 1150);
  const [rightOpen, setRightOpen] = useState(() => window.innerWidth > 850);
  const [presetId, setPresetId] =
    useState<(typeof PRESETS)[number]["id"]>("default");
  const [selected, setSelected] = useState<ModuleId | null>(null);
  const [hovered, setHovered] = useState<ModuleId | null>(null);
  const [task, setTask] = useState("修好失败的 add() 测试");
  const [running, setRunning] = useState(false);
  const [runState, setRunState] = useState<RunState>("idle");
  const [runStatus, setRunStatus] = useState("还没运行。");
  const [events, setEvents] = useState<SessionEvent[]>([]);

  const preset = PRESETS.find((item) => item.id === presetId) ?? PRESETS[0];
  const selectedModule =
    MODULES.find((module) => module.id === selected) ?? null;

  const latest = events.at(-1);
  const activity = running
    ? latest?.type === "tool_call"
      ? `模型请求执行 ${latest.name}`
      : latest?.type === "tool_result"
        ? `${latest.name} 的结果已写入会话`
        : "Loop 正在读取任务"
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
          : runSummary(selectedModule.id, events, runStatus)}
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
    if (running) return;
    const session = new SessionLog();
    const workspace = createMockWorkspace();
    setDemo(null);
    setRunning(true);
    setEvents([]);
    setRunState("running");
    setRunStatus("Loop 正在运行。");
    try {
      const answer = await runLoop(
        session,
        task.trim() || "修好失败的 add() 测试",
        {
          askModel: mockModel,
          executeTool: workspace.executeTool,
          pauseMs: 1100,
          onUpdate(nextEvents, status) {
            setEvents([...nextEvents]);
            setRunState(status === "running" ? "running" : "stopped");
            setRunStatus(
              status === "running" ? "Loop 正在运行。" : "Loop 已停止。",
            );
          },
        },
      );
      setRunState("stopped");
      setRunStatus(`Loop 已停止。最终回答：${answer}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setRunState("error");
      setRunStatus(`运行失败：${message}`);
    } finally {
      setRunning(false);
    }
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
          <Box size={16} /> 3D 工作室 <span>/</span> {preset.title}
        </div>
        <div className="top-actions">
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
                  onClick={() => {
                    if (window.innerWidth <= 850) setLeftOpen(false);
                    setPresetId(item.id);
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
            </>
          ) : null}
        </aside>

        <main className="canvas-wrap">
          <StudioScene
            visible={[...preset.modules]}
            selected={selected}
            hovered={hovered}
            motion={{ events, running, demo, separated }}
            labels={labels}
            reset={reset}
            onHover={setHovered}
            onSelect={choose}
          />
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
              <textarea
                className="task"
                aria-label="任务内容"
                value={task}
                onChange={(event) => setTask(event.target.value)}
              />
              <button
                className="run"
                type="button"
                data-testid="start-run"
                disabled={running}
                onClick={() => {
                  void startRun();
                }}
              >
                <Play size={15} fill="currentColor" />{" "}
                {running ? "Loop 运行中" : "开始一次运行"}
              </button>
              <p
                className="run-status"
                data-testid="run-status"
                data-state={runState}
              >
                {runStatus}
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
              <h3>
                <Activity size={16} /> 活动
              </h3>
              <pre className="activity">{activity}</pre>
            </>
          ) : null}
        </aside>
      </div>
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
    detail = `${event.name} ok=${event.ok}`;
  } else {
    label = "final";
    detail = event.answer;
  }
  return (
    <div className={`log-line log-${event.type}`}>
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
): string {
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
  if (id === "context")
    return "玻片表示最近的会话记录。模拟模型读取完整日志，未执行压缩。";
  return "本次任务未调用此模块，可通过机构演示查看工作原理。";
}
