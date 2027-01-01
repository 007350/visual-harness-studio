export type ModuleId =
  | "loop"
  | "context"
  | "model"
  | "permission"
  | "tools"
  | "orchestration"
  | "host"
  | "session";

export type StudioModule = {
  id: ModuleId;
  title: string;
  accent: string;
  position: [number, number, number];
  engines: string[];
  explain: {
    role: string;
    without: string;
    swap: string;
  };
};

const RING = 4.06;

function ringPosition(index: number): [number, number, number] {
  const angle = -3 * Math.PI / 4 + ((index + 1) * Math.PI * 2) / 7;
  return [Math.cos(angle) * RING, 0, Math.sin(angle) * RING];
}

export const MODULES: StudioModule[] = [
  {
    id: "loop",
    title: "Loop",
    accent: "#2f7fe0",
    position: [0, 0, 0],
    engines: ["react-loop", "plan-act-loop"],
    explain: {
      role: "循环决定何时继续、何时停止。它反复读会话，再问模型下一步。",
      without: "没有循环，模型只会回答一次，任务不会自己往下走。",
      swap: "以后可以换成 react-loop 或 plan-act-loop。这一层先看位置，还不换引擎。",
    },
  },
  {
    id: "context",
    title: "Context",
    accent: "#10a3c4",
    position: ringPosition(0),
    engines: ["full-history", "prune-then-summarize"],
    explain: {
      role: "上下文决定这一轮模型能看见什么。",
      without: "没有它，模型可能看见全部历史，或什么都对不上。",
      swap: "以后可以在完整历史和先裁剪再摘要之间对照。这一层只讲解。",
    },
  },
  {
    id: "model",
    title: "Model",
    accent: "#7a5cf0",
    position: ringPosition(1),
    engines: ["mock-model"],
    explain: {
      role: "模型根据当前会话提出下一步。它自己不改文件。",
      without: "没有模型，循环不知道下一步该做什么。",
      swap: "现在用 mock-model，不需要密钥。真实模型以后再加。",
    },
  },
  {
    id: "permission",
    title: "Permission",
    accent: "#e9a11b",
    position: ringPosition(2),
    engines: ["allow-ask-deny", "read-only", "allow-all"],
    explain: {
      role: "权限决定工具能不能跑。",
      without: "没有权限，任何工具调用都会直接执行。",
      swap: "以后可以对照允许、询问、拒绝，或只读。这一层不闪权限灯。",
    },
  },
  {
    id: "tools",
    title: "Tools",
    accent: "#14a37a",
    position: ringPosition(3),
    engines: ["typed-tools", "shell-only"],
    explain: {
      role: "工具真正读写文件、搜索、执行命令。模型只能提出调用。",
      without: "没有工具，模型说要改文件，磁盘上什么也不会变。",
      swap: "以后可以换成类型化工具或只有 shell。这一层不拆开 Tools。",
    },
  },
  {
    id: "session",
    title: "Session",
    accent: "#e2578b",
    position: ringPosition(4),
    engines: ["append-only-log"],
    explain: {
      role: "会话是只追加的日志，也是唯一事实源。",
      without: "没有会话，循环只能靠旁边的临时记忆，对不上发生过什么。",
      swap: "现在的引擎是 append-only-log。",
    },
  },
  {
    id: "orchestration",
    title: "Orchestration",
    accent: "#f07a4b",
    position: ringPosition(5),
    engines: ["none", "single-subagent"],
    explain: {
      role: "编排决定要不要派生子任务。",
      without: "没有它，所有工作都挤在同一条循环里。",
      swap: "默认可以是 none，以后再加单子代理。",
    },
  },
  {
    id: "host",
    title: "Host",
    accent: "#5d7d9c",
    position: ringPosition(6),
    engines: ["studio-host"],
    explain: {
      role: "Host 是工作室外壳，承载画布、面板和以后的运行入口。",
      without: "没有 Host，模块没有地方被看见和组装。",
      swap: "这一层 Host 只负责把工作室撑起来，还不跑任务。",
    },
  },
];

export const PIPE_LINKS: Array<[ModuleId, ModuleId]> = [
  ["context", "loop"],
  ["model", "loop"],
  ["permission", "loop"],
  ["tools", "loop"],
  ["session", "loop"],
  ["orchestration", "loop"],
  ["host", "loop"],
];

export const PRESETS = [
  {
    id: "default",
    title: "自主运行",
    modules: MODULES.map((module) => module.id),
  },
  {
    id: "minimal",
    title: "最小组合",
    modules: ["loop", "model", "tools", "session"] as ModuleId[],
  },
  {
    id: "plan-then-act",
    title: "先计划再执行",
    modules: MODULES.map((module) => module.id),
  },
] as const;

export const ENGINE_ROWS = [
  { id: "react-loop", mark: "∞" },
  { id: "mock-model", mark: "▣" },
  { id: "typed-tools", mark: "⚒" },
  { id: "prune-context", mark: "▤" },
  { id: "allow-ask-deny", mark: "⬡" },
  { id: "none", mark: "⋮" },
  { id: "studio-host", mark: ">_" },
] as const;
