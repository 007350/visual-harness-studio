import { useState } from "react";
import { ENGINE_ROWS, MODULES, PRESETS, type ModuleId } from "./modules.ts";
import { StudioScene } from "./StudioScene.tsx";

export function App() {
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [presetId, setPresetId] = useState<(typeof PRESETS)[number]["id"]>("default");
  const [selected, setSelected] = useState<ModuleId | null>(null);
  const [hovered, setHovered] = useState<ModuleId | null>(null);
  const [task, setTask] = useState("Fix the failing add() test");

  const preset = PRESETS.find((item) => item.id === presetId) ?? PRESETS[0];
  const selectedModule = MODULES.find((module) => module.id === selected) ?? null;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">▣</span>
          Harness Studio
        </div>
        <div className="tabs">
          <span className="tab active">Canvas</span>
          <span className="tab">Runs</span>
        </div>
        <div className="top-actions">
          <button className="ghost" type="button" disabled>
            Export
          </button>
          <button className="stop" type="button" disabled>
            Stop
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
            onClick={() => setLeftOpen((open) => !open)}
          >
            {leftOpen ? "收起" : "展开"}
          </button>
          {leftOpen ? (
            <>
              <h3>Presets</h3>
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
              <h3>Engines</h3>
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
            onHover={setHovered}
            onSelect={setSelected}
          />
          <div className="hint">拖动旋转 · 滚轮缩放 · 右键平移 · 点击模块查看说明</div>
          {selectedModule ? (
            <section className="explain" data-testid="module-explain">
              <div className="kicker">{selectedModule.title}</div>
              <h2>它是干什么的</h2>
              <p>{selectedModule.explain.role}</p>
              <h2>没有它会怎样</h2>
              <p>{selectedModule.explain.without}</p>
              <h2>这一次它收到了什么、交出了什么</h2>
              <p>运行还没接入。点开模块，先看它负责什么。</p>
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
            onClick={() => setRightOpen((open) => !open)}
          >
            {rightOpen ? "收起" : "展开"}
          </button>
          {rightOpen ? (
            <>
              <h3>Task</h3>
              <textarea
                className="task"
                value={task}
                onChange={(event) => setTask(event.target.value)}
              />
              <h3>Activity</h3>
              <pre className="activity">
                {hovered
                  ? `悬停：${hovered}`
                  : selected
                    ? `已选中：${selected}`
                    : "等待操作。旋转、悬停或点击一个模块。"}
              </pre>
              <h3>Tools</h3>
              <div className="tool-select">typed-tools</div>
              <p className="muted">Latest output</p>
              <div className="latest">运行还没接入</div>
            </>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
