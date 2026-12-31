import { useMemo, useState } from "react";
import { MODULES, PRESETS, type ModuleId } from "./modules.ts";
import { StudioScene } from "./StudioScene.tsx";

export function App() {
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [presetId, setPresetId] = useState<(typeof PRESETS)[number]["id"]>("default");
  const [selected, setSelected] = useState<ModuleId | null>(null);
  const [hovered, setHovered] = useState<ModuleId | null>(null);
  const [engineByModule, setEngineByModule] = useState<Record<string, string>>(
    () =>
      Object.fromEntries(MODULES.map((module) => [module.id, module.engines[0]])),
  );
  const [task, setTask] = useState("Fix add.js so add(a, b) returns a + b");

  const preset = PRESETS.find((item) => item.id === presetId) ?? PRESETS[0];
  const visible = preset.modules;
  const selectedModule = MODULES.find((module) => module.id === selected) ?? null;
  const engines = useMemo(() => {
    const focus = selectedModule ?? MODULES.find((module) => module.id === "loop");
    return focus ? { module: focus, list: focus.engines } : null;
  }, [selectedModule]);

  return (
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
          {leftOpen ? "收起左侧" : "展开"}
        </button>
        {leftOpen ? (
          <>
            <h2>预设和引擎</h2>
            <p>这一层先把模块放上画布。运行还没接上。</p>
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
                {item.title}
              </button>
            ))}
            <h3>引擎</h3>
            {engines ? (
              <>
                <p>{engines.module.title} 当前可选引擎</p>
                {engines.list.map((engine) => (
                  <button
                    key={engine}
                    className={`engine${
                      engineByModule[engines.module.id] === engine ? " active" : ""
                    }`}
                    onClick={() =>
                      setEngineByModule((current) => ({
                        ...current,
                        [engines.module.id]: engine,
                      }))
                    }
                  >
                    {engine}
                  </button>
                ))}
              </>
            ) : null}
          </>
        ) : null}
      </aside>

      <main className="canvas-wrap">
        <StudioScene
          visible={[...visible]}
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
          {rightOpen ? "收起右侧" : "展开"}
        </button>
        {rightOpen ? (
          <>
            <h2>任务和活动</h2>
            <p>可以先写下任务。这一层还不会真正跑起来。</p>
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
          </>
        ) : null}
      </aside>
    </div>
  );
}
