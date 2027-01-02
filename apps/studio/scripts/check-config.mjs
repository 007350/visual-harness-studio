// Run against the Studio dev server. This test isolates the configuration UI from WebGL.
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { parseAgentFile } from "../../../src/config-file.ts";
import { readFileSync } from "node:fs";

const sample = fileURLToPath(new URL("../../../examples/agent.yaml", import.meta.url));
const expected = parseAgentFile(readFileSync(sample, "utf8"));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage({ viewport: { width: 1320, height: 840 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/StudioScene.tsx*", route => route.fulfill({
    contentType: "application/javascript", body: "export function StudioScene() { return null; }",
  }));
  await page.goto(process.env.STUDIO_URL ?? "http://localhost:5173");
  const byId = id => page.getByTestId(id);
  const open = () => byId("agent-config").click();
  const dialog = page.getByRole("dialog");
  const save = () => dialog.getByRole("button", { name: "保存并使用" }).click();
  const name = dialog.getByLabel("Agent 名称");
  await open();
  await dialog.getByText("新建 Agent").click();
  await name.fill("审批示例");
  await byId("agent-permission").selectOption("ask-before-write");
  await save();
  await page.reload();
  assert.equal(await byId("permission-policy").inputValue(), "ask-before-write");

  await open();
  await byId("agent-file").setInputFiles({ name: "bad.yaml", mimeType: "application/yaml", buffer: Buffer.from("version: 2") });
  await dialog.getByRole("alert").waitFor();
  assert.equal(await name.inputValue(), "审批示例");
  await byId("agent-file").setInputFiles(sample);
  await dialog.getByText("导入预览").waitFor();
  assert.equal(await byId("permission-policy").inputValue(), "ask-before-write");
  assert.equal(await byId("mcp-toggle").getAttribute("aria-checked"), "false");
  await save();
  await page.locator('[data-connected="true"]').waitFor();
  assert.equal(await byId("permission-policy").inputValue(), "read-only");
  assert.equal(await byId("run-status").getAttribute("data-state"), "idle");

  await open();
  for (const format of ["yaml", "json"]) {
    await dialog.getByLabel("导出格式").selectOption(format);
    const download = page.waitForEvent("download");
    await dialog.getByRole("button", { name: "导出", exact: true }).click();
    const path = await (await download).path();
    assert.deepEqual(parseAgentFile(readFileSync(path, "utf8")), expected);
  }
  await byId("agent-file").setInputFiles(sample);
  await dialog.getByText("导入预览").waitFor();
  assert.equal(await name.inputValue(), expected.name + " (2)");
  await dialog.getByText("审批示例").click();
  await save();
  assert.equal(await byId("mcp-toggle").getAttribute("aria-checked"), "false");
  await byId("preset-minimal").click();
  await open();
  assert.equal(await byId("agent-view").inputValue(), "minimal");
  await dialog.getByText("恢复默认").click();
  assert.equal(await byId("agent-view").inputValue(), "full");
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  assert.equal(await byId("permission-policy").inputValue(), "ask-before-write");

  // A stale tab must not overwrite another tab's library.
  await page.evaluate(() => localStorage.removeItem("visual-harness-studio.agents.v1"));
  await open();
  await save();
  await dialog.getByRole("alert").waitFor();
  await page.setViewportSize({ width: 360, height: 800 });
  assert.ok(await dialog.evaluate(node => node.scrollWidth <= node.clientWidth));
  assert.deepEqual(errors, []);
  console.log("Agent configuration UI checks passed.");
} finally {
  await browser.close();
}
