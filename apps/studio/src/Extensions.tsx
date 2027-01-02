import type { AgentConfig } from "../../../src/agent-config.ts";
import { useEffect, useState } from "react";
import { BookOpenText, Cable, PlugZap } from "lucide-react";
import { connectWorkspaceMcp, type WorkspaceMcp } from "../../../src/mcp.ts";
import { parseSkill, type Skill } from "../../../src/skills.ts";
import review from "../../../skills/review-add/SKILL.md?raw";
import repair from "../../../skills/fix-and-verify/SKILL.md?raw";
import { createMockWorkspace } from "./mockWorkspace.ts";

const skills = [parseSkill(review), parseSkill(repair)];
const titles = { "review-add": "只读审查", "fix-and-verify": "修复并复核" };

type ExtensionConfig = AgentConfig["extensions"];

export function useStudioExtensions(extensions: ExtensionConfig, onChange: (value: ExtensionConfig) => void) {
  const [workspace] = useState(createMockWorkspace);
  const skill = skills.find(item => item.name === extensions.skills[0]);
  const enabled = extensions.mcp.length > 0;
  function setSkill(next?: Skill) {
    onChange({ ...extensions, skills: next ? [next.name] : [] });
  }
  const [client, setClient] = useState<WorkspaceMcp>();
  const [error, setError] = useState("");

  // The dock belongs to the studio. Its server always reads the current sample.
  useEffect(() => {
    setClient(undefined);
    setError("");
    if (!enabled) return;
    let disposed = false;
    let connection: WorkspaceMcp | undefined;
    connectWorkspaceMcp(workspace.executeTool).then((opened) => {
      if (disposed) return opened.close();
      connection = opened;
      setClient(opened);
    }).catch((reason) => {
      if (!disposed) setError(String(reason));
    });
    return () => {
      disposed = true;
      void connection?.close().catch(console.error);
    };
  }, [enabled, workspace]);

  function toggleMcp() {
    onChange({ ...extensions, mcp: enabled ? [] : ["add-check"] });
  }

  function cycleSkill() {
    const index = skills.findIndex(item => item.name === skill?.name);
    setSkill(skills[index + 1]);
  }

  return { workspace, skill, setSkill, cycleSkill, client: enabled ? client : undefined, enabled, error: enabled ? error : "", toggleMcp };
}

type Extensions = ReturnType<typeof useStudioExtensions>;

export function ExtensionControls({ dock, running }: { dock: Extensions; running: boolean }) {
  const { skill, enabled, client, error } = dock;
  return (
    <section className="extension-controls" aria-label="教学扩展">
      <h3><PlugZap size={16} /> 扩展</h3>
      <div className="run-policies">
        <label>
          <BookOpenText size={15} /> Skills
          <select data-testid="skill-select" value={skill?.name ?? ""} disabled={running}
            onChange={e => dock.setSkill(skills.find(entry => entry.name === e.target.value))}>
            <option value="">不加载技能</option>
            {skills.map(item => <option key={item.name} value={item.name}>{titles[item.name]}</option>)}
          </select>
        </label>
      </div>
      {skill && (
        <details className="extension-detail" key={skill.name}>
          <summary>查看 SKILL.md</summary>
          <pre>{skill.instructions}</pre>
        </details>
      )}
      <button className="mcp-switch" type="button" role="switch" aria-checked={enabled}
        aria-label="连接 MCP 示例服务" data-testid="mcp-toggle" onClick={dock.toggleMcp} disabled={running}>
        <Cable size={16} /> MCP <span className="switch-track" />
      </button>
      <div className="mcp-state" role="status" data-testid="mcp-status" data-connected={!!client}>
        {error ? <span className="mcp-error">连接失败，请关闭后重试。{error}</span> :
          client ? <>已连接 · {client.tools.length} 个工具</> :
          enabled ? "正在连接示例服务…" : "浏览器内示例服务"}
      </div>
      {client && (
        <details className="extension-detail" data-testid="mcp-discovery">
          <summary>{client.tools.map(tool => tool.name).join(", ")}</summary>
          <p>通过 MCP 在浏览器内检查 add.js，不运行文件中的代码。</p>
          <code>{client.serverInfo.name} v{client.serverInfo.version}</code>
          <pre>{JSON.stringify(client.tools, null, 2)}</pre>
        </details>
      )}
    </section>
  );
}
