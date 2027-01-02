// A small Node host for the same loop and skills used in the browser.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { runLoop } from "../src/loop.ts";
import { connectMcpTransport } from "../src/mcp.ts";
import { mockModel } from "../src/model.ts";
import { SessionLog } from "../src/session.ts";
import { parseSkill } from "../src/skills.ts";
import { BUGGY_SOURCE } from "../src/tools.ts";

const { values } = parseArgs({
  options: {
    skill: { type: "string", default: "fix-and-verify" },
    "read-only": { type: "boolean", default: false },
  },
});
if (!["fix-and-verify", "review-add"].includes(values.skill)) {
  throw new Error("Choose --skill fix-and-verify or --skill review-add");
}
const skillUrl = new URL(`../skills/${values.skill}/SKILL.md`, import.meta.url);
const skill = parseSkill(readFileSync(skillUrl, "utf8"));
const cwd = mkdtempSync(join(tmpdir(), "studio-add-"));
const path = join(cwd, "add.js");
const session = new SessionLog();
let mcp;
try {
  writeFileSync(path, BUGGY_SOURCE);
  mcp = await connectMcpTransport(new StdioClientTransport({
    command: process.execPath,
    args: ["--experimental-strip-types", fileURLToPath(new URL("./add-server.mjs", import.meta.url))],
    cwd,
  }), { bundledChecker: true });
  console.log(`[stdio] ${mcp.serverInfo.name} · ${mcp.tools.map(tool => tool.name).join(", ")}`);
  console.log(`[skill] ${skill.name}`);
  await runLoop(session, "检查 add.js 的加法实现", {
    skill, mcp, askModel: mockModel,
    permissionPolicy: values["read-only"] ? "read-only" : "allow",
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
  });
  console.log("[add.js]", readFileSync(path, "utf8").trim());
} finally {
  try { await mcp?.close(); }
  finally { rmSync(cwd, { recursive: true, force: true }); }
}
