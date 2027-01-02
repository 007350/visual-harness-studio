import type { ModuleRegistry } from "./registry.ts";
import { parseDocument, stringify } from "yaml";
import { MAX_CONFIG_BYTES, validateAgent, type AgentConfig } from "./agent-config.ts";

export function parseAgentFile(text: string, catalog?: ModuleRegistry): AgentConfig {
  if (new TextEncoder().encode(text).length > MAX_CONFIG_BYTES) throw new Error("配置文件不能超过 64 KiB。");
  const doc = parseDocument(text, { schema: "core", stringKeys: true, prettyErrors: false });
  if (doc.errors.length || doc.warnings.length) {
    throw new Error("请检查 YAML 或 JSON 语法，确保字段不重复且没有自定义标签。");
  }
  let value: unknown;
  try {
    value = doc.toJS({ maxAliasCount: 0 });
  } catch {
    throw new Error("配置不支持 YAML 别名或循环引用。");
  }
  return validateAgent(value, catalog);
}

export function serializeAgent(config: AgentConfig, format: "yaml" | "json" = "yaml", catalog?: ModuleRegistry) {
  const clean = validateAgent(config, catalog);
  return format === "json" ? JSON.stringify(clean, null, 2) + "\n" : stringify(clean);
}
