import { z } from "zod";
import { contextPolicies } from "./context.ts";
import { permissionPolicies } from "./permission.ts";
import { orchestrationPolicies } from "./orchestration.ts";
import { skillNames } from "./skills.ts";

// v1 portable engine IDs. The host and its concrete transports are local bindings.
export const engines = {
  loop: ["react-loop"],
  model: ["mock-model"],
  session: ["event-log"],
  tools: ["typed-tools"],
  context: contextPolicies,
  permission: permissionPolicies,
  orchestration: orchestrationPolicies,
  skills: skillNames,
  mcp: ["add-check"],
} as const;

const moduleSchema = z.strictObject({
  loop: z.enum(engines.loop),
  model: z.enum(engines.model),
  session: z.enum(engines.session),
  tools: z.enum(engines.tools),
  context: z.enum(engines.context),
  permission: z.enum(engines.permission),
  orchestration: z.enum(engines.orchestration),
});
const extensionSchema = z.strictObject({
  skills: z.array(z.enum(engines.skills)).max(1).default([]),
  mcp: z.array(z.enum(engines.mcp)).max(1).default([]),
});
const schema = z.strictObject({
  version: z.literal(1),
  name: z.string().trim().min(1).max(60).regex(/^[^\u0000-\u001f\u007f]+$/),
  modules: moduleSchema,
  extensions: extensionSchema.default({ skills: [], mcp: [] }),
  view: z.enum(["full", "minimal"]).default("full"),
});
export type AgentConfig = z.infer<typeof schema>;

export function defaultAgent(name = "我的 Agent"): AgentConfig {
  return {
    version: 1,
    name,
    view: "full",
    modules: {
      loop: "react-loop", model: "mock-model", session: "event-log", tools: "typed-tools",
      context: "full-history", permission: "allow", orchestration: "none",
    },
    extensions: { skills: [], mcp: [] },
  };
}

export function validateAgent(value: unknown): AgentConfig {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue.path.join(".") || "配置";
    if (issue.code === "unrecognized_keys") throw new Error(`${field} 包含未知字段 ${issue.keys.join("、")}`);
    if (field === "version") throw new Error("配置版本不兼容，请使用 version: 1。");
    if (field === "name") throw new Error("名称需为 1–60 个字符，且不能包含换行或控制字符。");
    if (issue.code === "too_big") throw new Error(`${field} 最多启用一项。`);
    if (issue.code === "invalid_value") throw new Error(`${field} 仅支持 ${issue.values.join("、")}。`);
    throw new Error(`${field} 缺失或格式有误。`);
  }
  const config = parsed.data;
  if (config.view === "minimal" && config.modules.orchestration !== "none") {
    throw new Error("最小组合只支持单循环。请改用完整视图或将 orchestration 设为 none。");
  }
  return config;
}

export function compatibilityNote(config: AgentConfig): string | undefined {
  if (config.modules.permission === "read-only" && !config.extensions.skills.includes("review-add")) {
    return "只读策略会拦截修复写入。可以保留此组合观察拒绝流程，或切换到只读审查。";
  }
  if (config.modules.permission === "ask-before-write") {
    return "每次写入都需在当前环境重新批准。";
  }
}

export const MAX_CONFIG_BYTES = 64 * 1024;
