import { useState } from "react";
import { ENGINE_ROWS, MODULES, PRESETS, type ModuleId } from "./modules.ts";
import { StudioScene } from "./StudioScene.tsx";

export function App() {
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [presetId, setPresetId] = useState<(typeof PRESETS)[number]["id"]>("default");
  const [selected, setSelected] = useState<ModuleId | null>(null);
  const [hovered, setHovered] = useState<ModuleId | null>(null);
  const [task, setTask] = useState("修好失败的 add() 测试");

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
                  <p>运行还没接入。点开模块，先看它负责什么。</p>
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
