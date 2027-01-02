// Node resolves only local, bundled capabilities. A file cannot supply a command or a path.
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { createInterface } from "node:readline/promises";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { defaultAgent, validateAgent, MAX_CONFIG_BYTES, compatibilityNote } from "../src/agent-config.ts";
import { parseAgentFile, serializeAgent } from "../src/config-file.ts";
import { buildAgent } from "../src/run-agent.ts";
import { connectMcpTransport } from "../src/mcp.ts";
import { BudgetExceeded } from "../src/budget-loop.ts";
import { parseSkill } from "../src/skills.ts";
import { BUGGY_SOURCE } from "../src/tools.ts";

const { values } = parseArgs({
  options: {
    config: { type: "string" },
    check: { type: "boolean" },
    skill: { type: "string" },
    "read-only": { type: "boolean" },
  },
});

function loadConfig() {
  if (values.config !== undefined) {
    if (values.skill !== undefined) throw new Error("--config 和 --skill 不能同时使用。");
    const info = statSync(values.config);
    if (!info.isFile() || info.size > MAX_CONFIG_BYTES) throw new Error("请提供不超过 64 KiB 的配置文件。");
    return parseAgentFile(readFileSync(values.config, "utf8"));
  }
  const config = defaultAgent("Node 示例");
  config.extensions = { skills: [values.skill ?? "fix-and-verify"], mcp: ["add-check"] };
  return validateAgent(config);
}

async function askPermission(call) {
  if (!process.stdin.isTTY) {
    console.error("当前没有交互终端，已拒绝写入。");
    return false;
  }
  const prompt = createInterface({ input: process.stdin, output: process.stderr });
  try {
    const response = await prompt.question(`允许 ${call.name} ${JSON.stringify(call.args)}？[y/N] `);
    return response.trim().toLowerCase() === "y";
  } finally {
    prompt.close();
  }
}

async function execute(config) {
  const name = config.extensions.skills[0];
  const skill = name ? parseSkill(readFileSync(new URL(`../skills/${name}/SKILL.md`, import.meta.url), "utf8")) : undefined;
  const cwd = mkdtempSync(join(tmpdir(), "studio-add-"));
  const path = join(cwd, "add.js");
  let mcp;
  try {
    writeFileSync(path, BUGGY_SOURCE);
    if (config.extensions.mcp.length) {
      mcp = await connectMcpTransport(new StdioClientTransport({
        command: process.execPath,
        args: ["--experimental-strip-types", fileURLToPath(new URL("./add-server.mjs", import.meta.url))],
        cwd,
      }), { bundledChecker: true });
      console.log(`[stdio] ${mcp.serverInfo.name} · ${mcp.tools.map(tool => tool.name).join(", ")}`);
    }
    if (skill) console.log(`[skill] ${skill.name}`);
    const agent = buildAgent(config, {
      skill, mcp, askPermission,
      executeTool({ name, args }) {
        if (args.path === "add.js") {
          if (name === "read_file") return { name, ok: true, output: readFileSync(path, "utf8") };
          if (name === "write_file" && typeof args.content === "string") {
            writeFileSync(path, args.content);
            return { name, ok: true, output: "wrote add.js" };
          }
        }
        return { name, ok: false, output: "Only the sample file add.js is supported." };
      },
      onUpdate(events) { console.log(JSON.stringify(events.at(-1))); },
      onTurn({ budget, policy, hidden }) {
        if (budget) console.log(`[budget] ${budget.used}/${budget.limit}`);
        if (policy === "sliding-window") console.log("[window] hidden", JSON.stringify(hidden));
      },
    });
    try {
      const answer = await agent.run("检查 add.js 的加法实现", phase => console.log(`[phase] ${phase.id} · ${phase.detail}`));
      console.log("[answer]", answer);
    } catch (error) {
      if (!(error instanceof BudgetExceeded)) throw error;
      console.log("[stopped]", error.message);
      process.exitCode = 2;
    }
    console.log("[add.js]", readFileSync(path, "utf8").trim());
  } finally {
    try { await mcp?.close(); }
    finally { rmSync(cwd, { recursive: true, force: true }); }
  }
}

try {
  const config = loadConfig();
  if (values["read-only"]) config.modules.permission = "read-only";
  console.log(`[agent] ${config.name}`);
  const note = compatibilityNote(config);
  if (note) console.log(note);
  if (values.check) console.log(serializeAgent(config));
  else await execute(config);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
