import type { ContextEngine } from "./context.ts";
import type { LoopEngine, LoopRuntime } from "./loop.ts";
import type { Phase } from "./orchestration.ts";
import type { PermissionEngine } from "./permission.ts";
import type { Session } from "./session.ts";

export type Runtime = LoopRuntime & { loop: LoopEngine; createSession: () => Session };
export interface ModuleImplementations {
  loop: LoopEngine;
  model: LoopRuntime["askModel"];
  context: ContextEngine;
  tools: (execute: LoopRuntime["executeTool"]) => LoopRuntime["executeTool"];
  permission: PermissionEngine;
  session: Session;
  orchestration: (session: Session, task: string, runtime: Runtime, phase?: (phase: Phase) => void) => Promise<string>;
}
export type ModuleKind = keyof ModuleImplementations;
export const moduleKinds = ["loop", "context", "permission", "orchestration", "model", "tools", "session"] as const;
export type Selection = Record<ModuleKind, string>;
export type Parameter = {
  key: string;
  label: string;
  min: number;
  max: number;
  initial: number;
};

export type Definition<K extends ModuleKind> = {
  id: string;
  title: string;
  description: string;
  parameter?: Parameter;
  // check is a pure compatibility check. No host or factory is needed for --check.
  check?: (modules: Readonly<Selection>) => string | undefined;
  create: (value: number) => ModuleImplementations[K];
};

export class ModuleRegistry {
  private readonly entries: { [K in ModuleKind]: Map<string, Definition<K>> } = {
    loop: new Map(), context: new Map(), permission: new Map(), orchestration: new Map(),
    model: new Map(), tools: new Map(), session: new Map(),
  };

  register<K extends ModuleKind>(kind: K, definition: Definition<K>) {
    const { id, parameter } = definition;
    if (!/^[a-z][a-z0-9-]*$/.test(id) || typeof definition.create !== "function") {
      throw new Error(`无效模块 ${kind}.${id}`);
    }
    if (this.entries[kind].has(id)) throw new Error(`重复注册 ${kind}.${id}`);
    if (parameter) {
      const { key, min, max, initial } = parameter;
      if (!/^[a-z][a-zA-Z0-9]*$/.test(key) || ![min, max, initial].every(Number.isSafeInteger)
          || min > initial || initial > max || max - min > 100) throw new Error(`参数范围无效 ${key}`);
      for (const other of moduleKinds) {
        if (other !== kind && this.list(other).some(d => d.parameter?.key === key)) {
          throw new Error(`跨模块参数重名 ${key}`);
        }
      }
    }
    const entry = { ...definition, parameter: parameter && Object.freeze({ ...parameter }) };
    this.entries[kind].set(id, Object.freeze(entry));
    return this;
  }

  list<K extends ModuleKind>(kind: K): Definition<K>[] {
    return [...this.entries[kind].values()];
  }

  resolve<K extends ModuleKind>(kind: K, id: string): Definition<K> {
    const entry = this.entries[kind].get(id);
    if (!entry) throw new Error(`modules.${kind} 未注册模块 ${id}。`);
    return entry;
  }
}
