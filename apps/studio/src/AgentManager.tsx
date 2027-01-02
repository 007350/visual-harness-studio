import { useEffect, useRef, useState } from "react";
import { Bot, CheckCircle2, Download, FileUp, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { compatibilityNote, defaultAgent, engines, MAX_CONFIG_BYTES, type AgentConfig } from "../../../src/agent-config.ts";
import type { AgentLibrary } from "./agent-library.ts";
import "./agent-manager.css";

const titles = {
  "full-history": "完整历史", "hide-first-read": "第 2 轮隐藏首次读取",
  allow: "允许读写", "read-only": "只读", "ask-before-write": "写入前询问",
  none: "单循环", "plan-then-act": "先计划再执行",
  "review-add": "只读审查", "fix-and-verify": "修复并复核", "add-check": "add-check · 静态检查",
};

function uniqueName(name: string, agents: AgentConfig[]) {
  let result = name;
  for (let n = 2; agents.some(item => item.name === result); n++) {
    result = name.slice(0, 50) + " (" + n + ")";
  }
  return result;
}

export function AgentManager({ library, close }: { library: AgentLibrary; close: (changed: boolean) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState(library.agent);
  const [original, setOriginal] = useState(library.active);
  const [error, setError] = useState("");
  const [imported, setImported] = useState(false);
  const [busy, setBusy] = useState(false);
  const [format, setFormat] = useState<"yaml" | "json">("yaml");
  const { modules, extensions } = draft;
  const note = compatibilityNote(draft);
  const switching = original !== library.active || (original === null && (imported || draft.name !== library.agent.name));
  const sameRuntime = draft.view === library.agent.view
    && JSON.stringify(draft.modules) === JSON.stringify(library.agent.modules)
    && JSON.stringify(draft.extensions) === JSON.stringify(library.agent.extensions);

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  function preview(agent: AgentConfig, source: string | null, fromFile = false) {
    setError("");
    setDraft(agent);
    setOriginal(source);
    setImported(fromFile);
  }

  async function attempt(action: () => void | Promise<void>) {
    setError("");
    setBusy(true);
    try { await action(); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  }

  async function readFile(input: File) {
    if (input.size > MAX_CONFIG_BYTES) throw new Error("配置文件不能超过 64 KiB。");
    const { parseAgentFile } = await import("../../../src/config-file.ts");
    const value = parseAgentFile(await input.text());
    value.name = uniqueName(value.name, library.agents);
    preview(value, null, true);
  }

  async function download() {
    const { serializeAgent } = await import("../../../src/config-file.ts");
    const content = serializeAgent(draft, format);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([content], { type: format === "yaml" ? "application/yaml" : "application/json" }));
    link.download = draft.name.trim().replace(/[^\p{L}\p{N} _-]/gu, "_") + ".agent." + format;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  return (
    <dialog className="agent-manager" ref={dialog} aria-labelledby="agent-title" onCancel={e => { e.preventDefault(); close(false); }}>
      <header>
        <h2 id="agent-title"><Bot size={22} /> Agent 配置</h2>
        <button aria-label="关闭配置" onClick={() => close(false)}><X size={18} /></button>
      </header>
      <div className="agent-layout">
        <aside>
          <button disabled={busy} onClick={() => preview(defaultAgent(uniqueName("新 Agent", library.agents)), null)}>
            <Plus size={16} />新建 Agent
          </button>
          <button disabled={busy} onClick={() => file.current?.click()}><FileUp size={16} />导入配置</button>
          <input hidden ref={file} data-testid="agent-file" type="file" accept=".yml,.yaml,.json" onChange={event => {
            const input = event.target.files?.[0];
            event.target.value = "";
            if (input) void attempt(() => readFile(input));
          }} />
          <h3>本机保存 · {library.agents.length}</h3>
          <div className="agent-saved">
            {library.agents.map(agent => (
              <button key={agent.name} disabled={busy} aria-pressed={original === agent.name}
                onClick={() => preview(agent, agent.name)} title={agent.name}>
                <Bot size={16} /><span>{agent.name}</span>
              </button>
            ))}
            {!library.agents.length && <p>保存后可在这个浏览器中切换 Agent。</p>}
          </div>
        </aside>
        <section className="agent-preview">
          <div className="agent-title-row">
            <label htmlFor="agent-name">{imported ? "导入预览" : "Agent 名称"}</label>
            <button disabled={busy} onClick={() => preview(defaultAgent(draft.name), original, imported)}>
              <RotateCcw size={14} />恢复默认
            </button>
          </div>
          <input id="agent-name" aria-label="Agent 名称" maxLength={60} value={draft.name}
            onChange={event => setDraft({ ...draft, name: event.target.value })} />
          <h3>运行架构 <small>v1</small></h3>
          <div className="agent-fixed">
            {(["loop", "model", "tools", "session"] as const).map(id => (
              <div key={id}><span>{id}</span><code>{modules[id]}</code></div>
            ))}
            <div><span>Host</span><code>浏览器教学</code></div>
          </div>
          <div className="agent-fields">
            {(["context", "permission", "orchestration"] as const).map(id => (
              <label key={id}>{id}
                <select value={modules[id]} data-testid={"agent-" + id} onChange={event => {
                  const value = event.target.value;
                  setDraft({ ...draft, modules: { ...modules, [id]: value },
                    view: value === "plan-then-act" ? "full" : draft.view });
                }}>
                  {engines[id].map(value => <option key={value} value={value}>{titles[value]}</option>)}
                </select>
              </label>
            ))}
            <label>工作台视图
              <select value={draft.view} data-testid="agent-view" onChange={event => setDraft({ ...draft, view: event.target.value as AgentConfig["view"] })}>
                <option value="full">完整视图</option>
                <option value="minimal" disabled={modules.orchestration !== "none"}>最小组合</option>
              </select>
            </label>
            {(["skills", "mcp"] as const).map(id => (
              <label key={id}>{id === "mcp" ? "MCP" : "Skills"}
                <select value={extensions[id][0] ?? ""} data-testid={"agent-" + id} onChange={event => {
                  const value = event.target.value;
                  setDraft({ ...draft, extensions: { ...extensions, [id]: value ? [value] : [] } });
                }}>
                  <option value="">{id === "skills" ? "不加载技能" : "不连接"}</option>
                  {engines[id].map(value => <option key={value} value={value}>{titles[value]}</option>)}
                </select>
              </label>
            ))}
          </div>
          {note && <p className="agent-note">{note}</p>}
          {imported && <p className="agent-note">仅预览。应用后启用选中的教学扩展，不会自动运行任务。</p>}
          {switching && library.dirty && !sameRuntime && <p className="agent-note">切换后将丢弃工作台上尚未保存的调整。</p>}
          {library.warning && <p className="agent-note">{library.warning}</p>}
        </section>
      </div>
      {error && <p role="alert" className="agent-error">{error}</p>}
      <footer>
        {original && <button aria-label="删除配置" title="删除配置" className="agent-delete" disabled={busy}
          onClick={() => {
            if (window.confirm("删除本机保存的「" + original + "」？")) void attempt(() => {
              library.remove(original);
              close(original === library.active);
            });
          }}><Trash2 size={16} /></button>}
        <select aria-label="导出格式" value={format} onChange={e => setFormat(e.target.value === "json" ? "json" : "yaml")}>
          <option value="yaml">YAML</option>
          <option value="json">JSON</option>
        </select>
        <button disabled={busy} onClick={() => void attempt(download)}><Download size={16} />导出</button>
        <button disabled={busy} className="agent-save" onClick={() => void attempt(() => {
          library.save(draft, original);
          close(!sameRuntime || original !== library.active);
        })}><CheckCircle2 size={16} />保存并使用</button>
      </footer>
    </dialog>
  );
}
