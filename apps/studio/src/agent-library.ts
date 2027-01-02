import { useState } from "react";
import { defaultAgent, validateAgent, type AgentConfig } from "../../../src/agent-config.ts";

const key = "visual-harness-studio.agents.v1";
type Library = { agents: AgentConfig[]; active: string | null };

function loadLibrary(): Library & { snapshot: string | null; warning?: string } {
  const empty: Library = { agents: [], active: null };
  try {
    const data = localStorage.getItem(key);
    if (data === null) return { ...empty, snapshot: null };
    const parsed = JSON.parse(data);
    const agents: AgentConfig[] = parsed.agents.map((value: unknown) => validateAgent(value));
    if (new Set(agents.map(agent => agent.name)).size !== agents.length) throw new Error();
    const active = agents.some(agent => agent.name === parsed.active) ? parsed.active : null;
    return { agents, active, snapshot: data };
  } catch {
    return { ...empty, snapshot: null, warning: "本地配置无法读取。已使用默认值，可先导出新配置以免丢失。" };
  }
}

export function useAgentLibrary() {
  const [library, setLibrary] = useState(loadLibrary);
  const saved = library.agents.find(agent => agent.name === library.active);
  const [agent, setAgent] = useState(() => saved ?? defaultAgent());
  const dirty = JSON.stringify(agent) !== JSON.stringify(saved ?? defaultAgent());

  function persist(next: Library) {
    const snapshot = JSON.stringify(next);
    let changed: boolean;
    try {
      changed = localStorage.getItem(key) !== library.snapshot;
      if (!changed) localStorage.setItem(key, snapshot);
    } catch {
      throw new Error("浏览器无法保存配置，请检查存储权限和剩余空间，或导出配置文件。");
    }
    if (changed) throw new Error("本地配置已变更或无法读取。请先导出当前配置，再刷新页面。");
    setLibrary({ ...next, snapshot });
  }

  // A name from an imported file never identifies a record to overwrite.
  function save(value: AgentConfig, original: string | null) {
    const clean = validateAgent(value);
    const agents = [...library.agents];
    if (agents.some(item => item.name === clean.name && item.name !== original)) {
      throw new Error("已有同名 Agent，请更换名称。");
    }
    const index = agents.findIndex(item => item.name === original);
    if (index < 0) agents.push(clean);
    else agents[index] = clean;
    persist({ agents, active: clean.name });
    setAgent(clean);
  }

  function remove(name: string) {
    const agents = library.agents.filter(item => item.name !== name);
    const current = name === library.active;
    persist({ agents, active: current ? null : library.active });
    if (current) setAgent(defaultAgent());
  }

  return { ...library, agent, setAgent, dirty, save, remove };
}

export type AgentLibrary = ReturnType<typeof useAgentLibrary>;
