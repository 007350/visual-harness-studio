import { Fragment, useState } from "react";
import { runLoop } from "../../../src/loop.ts";
import { mockModel } from "../../../src/model.ts";
import { SessionLog, type SessionEvent } from "../../../src/session.ts";
import { ENGINE_ROWS, MODULES, PRESETS, type ModuleId } from "./modules.ts";
import { createMockWorkspace } from "./mockWorkspace.ts";
import { StudioScene } from "./StudioScene.tsx";

type RunState = "idle" | "running" | "stopped" | "error";

export function App() {
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [presetId, setPresetId] = useState<(typeof PRESETS)[number]["id"]>("default");
  const [selected, setSelected] = useState<ModuleId | null>(null);
  const [hovered, setHovered] = useState<ModuleId | null>(null);
  const [task, setTask] = useState("修好失败的 add() 测试");
  const [running, setRunning] = useState(false);
  const [runState, setRunState] = useState<RunState>("idle");
  const [runStatus, setRunStatus] = useState("还没运行。");
  const [events, setEvents] = useState<SessionEvent[]>([]);

  const preset = PRESETS.find((item) => item.id === presetId) ?? PRESETS[0];
  const selectedModule = MODULES.find((module) => module.id === selected) ?? null;

  async function startRun() {
    if (running) return;
    const session = new SessionLog();
    const workspace = createMockWorkspace();
    setRunning(true);
    setEvents([]);
    setRunState("running");
    setRunStatus("Loop 正在运行。");
    try {
      const answer = await runLoop(session, task.trim() || "修好失败的 add() 测试", {
        askModel: mockModel,
        executeTool: workspace.executeTool,
        pauseMs: 550,
        onUpdate(nextEvents, status) {
          setEvents([...nextEvents]);
          setRunState(status === "running" ? "running" : "stopped");
          setRunStatus(status === "running" ? "Loop 正在运行。" : "Loop 已停止。");
        },
      });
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
          <span className="brand-mark">▣</span>
          Harness Studio
        </div>
        <div className="tabs">
          <span className="tab active">画布</span>
          <span className="tab">运行</span>
        </div>
        <div className="top-actions">
          <button className="ghost" type="button" disabled>
            导出
          </button>
          <button className="stop" type="button" disabled>
            停止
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
            onClick={() => setLeftOpen((open) => !open)}
          >
            {leftOpen ? "‹" : "›"}
          </button>
          {leftOpen ? (
            <>
              <h3>预设</h3>
              {PRESETS.map((item) => (
                <button
                  key={item.id}
                  className={`preset${item.id === presetId ? " active" : ""}`}
                  onClick={() => {
                    setPresetId(item.id);
                    setSelected(null);
                  }}
                >
                  <span className={`radio${item.id === presetId ? " on" : ""}`} />
                  {item.title}
                </button>
              ))}
              <h3>引擎</h3>
              {ENGINE_ROWS.map((engine) => (
                <div key={engine.id} className="engine-row">
                  <span className="engine-mark">{engine.mark}</span>
                  {engine.id}
                </div>
              ))}
            </>
          ) : null}
        </aside>

        <main className="canvas-wrap">
          <StudioScene
            visible={[...preset.modules]}
            selected={selected}
            hovered={hovered}
            loopActive={running}
            onHover={setHovered}
            onSelect={setSelected}
          />
          <div className="hint">拖动旋转 · 滚轮缩放 · 右键平移 · 点击模块查看说明</div>
          {selectedModule && !rightOpen ? (
            <section className="explain" data-testid="module-explain">
              <div className="kicker">{selectedModule.title}</div>
              <h2>它是干什么的</h2>
              <p>{selectedModule.explain.role}</p>
              <h2>没有它会怎样</h2>
              <p>{selectedModule.explain.without}</p>
              <h2>这一次它收到了什么、交出了什么</h2>
              <p>{runSummary(selectedModule.id, events, runStatus)}</p>
              <h2>你可以把它换成什么</h2>
              <p>{selectedModule.explain.swap}</p>
            </section>
          ) : null}
        </main>

        <aside
          className={`panel right${rightOpen ? "" : " collapsed"}`}
          data-testid="panel-right"
        >
          <button
            className="collapse"
            data-testid="collapse-right"
            aria-label={rightOpen ? "收起右侧面板" : "展开右侧面板"}
            onClick={() => setRightOpen((open) => !open)}
          >
            {rightOpen ? "›" : "‹"}
          </button>
          {rightOpen ? (
            <>
              <h3>任务</h3>
              <textarea
                className="task"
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
                {running ? "Loop 运行中" : "开始一次运行"}
              </button>
              <p
                className="run-status"
                data-testid="run-status"
                data-state={runState}
              >
                {runStatus}
              </p>
              <h3>会话日志</h3>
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
              <h3>活动</h3>
              <pre className="activity">
                {hovered
                  ? `悬停：${hovered}`
                  : selected
                    ? `已选中：${selected}`
                    : "等待操作。旋转、悬停或点击一个模块。"}
              </pre>
              {selectedModule ? (
                <section className="explain-panel" data-testid="module-explain">
                  <div className="kicker">{selectedModule.title}</div>
                  <h2>它是干什么的</h2>
                  <p>{selectedModule.explain.role}</p>
                  <h2>没有它会怎样</h2>
                  <p>{selectedModule.explain.without}</p>
                  <h2>这一次它收到了什么、交出了什么</h2>
                  <p>{runSummary(selectedModule.id, events, runStatus)}</p>
                  <h2>你可以把它换成什么</h2>
                  <p>{selectedModule.explain.swap}</p>
                </section>
              ) : null}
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
    return "还没运行。点右侧“开始一次运行”，先看 Loop 怎样读会话并停在最终回答。";
  }
  if (id === "loop") {
    return `${status} 这一次日志里有 ${events.length} 条记录。`;
  }
  return "这一次先只让 Loop 跑完。其他模块还没接入运行。";
}
