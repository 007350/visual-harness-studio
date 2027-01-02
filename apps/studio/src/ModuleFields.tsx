import { Cpu, Infinity as LoopIcon, Layers, ScrollText, ShieldCheck, Terminal, Workflow, Wrench } from "lucide-react";
import { selectModule, type AgentConfig } from "../../../src/agent-config.ts";
import { registry } from "../../../src/builtin-modules.ts";
import { moduleKinds } from "../../../src/registry.ts";

const icons = {
  loop: LoopIcon, model: Cpu, tools: Wrench, session: ScrollText, context: Layers,
  permission: ShieldCheck, orchestration: Workflow, host: Terminal,
};

type Props = {
  agent: AgentConfig;
  change: (next: AgentConfig) => void;
  disabled: boolean;
  editor?: boolean;
};

export function ModuleFields({ agent, change, disabled, editor }: Props) {
  return moduleKinds.map(kind => {
    const choices = registry.list(kind);
    const selected = registry.resolve(kind, agent.modules[kind]);
    const p = selected.parameter;
    if (choices.length === 1 && !p) return null;
    const Icon = icons[kind];
    const label = kind[0].toUpperCase() + kind.slice(1);
    return (
      <div className="module-field" key={kind}>
        <label title={selected.description}>
          {!editor && <Icon size={15} />}{label}
          <select aria-label={label} disabled={disabled} value={selected.id}
            data-testid={editor ? "agent-" + kind : kind + "-policy"}
            onChange={e => change(selectModule(agent, kind, e.target.value))}>
            {choices.map(entry => <option key={entry.id} value={entry.id}>{entry.title}</option>)}
          </select>
        </label>
        {p && <>
          <label className="module-parameter">
            {p.label}
            <select aria-label={p.label} disabled={disabled} data-testid={(editor ? "agent-" : "") + p.key}
              value={agent.options?.[p.key] ?? p.initial}
              onChange={e => change({ ...agent, options: { ...agent.options, [p.key]: Number(e.target.value) } })}>
              {Array.from({ length: p.max - p.min + 1 }, (_, i) => <option key={i}>{p.min + i}</option>)}
            </select>
          </label>
          <p className="module-description">{selected.description}</p>
        </>}
      </div>
    );
  });
}

export function CurrentEngines({ agent }: { agent: AgentConfig }) {
  return (
    <details className="builtin-engines">
      <summary>当前引擎</summary>
      {[...moduleKinds, "host" as const].map(kind => {
        const Icon = icons[kind];
        return (
          <div className="engine-row" key={kind}>
            <span className="engine-mark"><Icon size={16} /></span>
            {kind === "host" ? "studio-host" : agent.modules[kind]}
          </div>
        );
      })}
    </details>
  );
}
