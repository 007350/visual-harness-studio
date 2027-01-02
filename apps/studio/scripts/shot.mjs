// Screenshot the studio with Playwright. Usage:
//   node apps/studio/scripts/shot.mjs [out.png] [--width 1600] [--height 900] [--wait 2500]
// --run waits for completion. Pass --run-wait <ms> to sample during a run.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";

const args = process.argv.slice(2);
const out = resolve(args[0] && !args[0].startsWith("--") ? args[0] : "shots/studio.png");
const num = (flag, fallback) => {
  const i = args.indexOf(flag);
  return i === -1 ? fallback : Number(args[i + 1]);
};
const width = num("--width", 1600);
const height = num("--height", 900);
const wait = num("--wait", 2500);
const url = process.env.STUDIO_URL ?? "http://localhost:5173";
const wheel = num("--wheel", 0);
const word = (flag) => {
  const i = args.indexOf(flag);
  return i === -1 ? undefined : args[i + 1];
};
const click = args.find((a) => a.startsWith("--click="))?.slice(8) ?? word("--click");
const hide = args.find((a) => a.startsWith("--hide="))?.slice(7) ?? word("--hide");

mkdirSync(dirname(out), { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(90000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(url, { waitUntil: "load" });
  // Label coordinates are first set by the scene's useFrame callback.
  await page.waitForSelector(".module-label[style*='translate3d']", { timeout: 60000 });
  await page.waitForTimeout(wait);
  if (hide) {
    await page.evaluate(async (names) => {
      const fiberUrl = performance.getEntriesByType("resource").map((r) => r.name).find((n) => n.includes("@react-three_fiber"));
      const fiber = await import(fiberUrl);
      const scene = fiber._roots.get(document.querySelector("canvas")).store.getState().scene;
      const list = names.split(",");
      scene.traverse((o) => {
        const color = o.material?.color?.getHexString?.();
        if (list.includes(o.name) || (color && list.includes("color:" + color))) o.visible = false;
      });
    }, hide);
  }
  if (wheel) {
    await page.mouse.move(width / 2, height / 2);
    await page.mouse.wheel(0, -wheel);
    await page.waitForTimeout(1500);
  }
  if (click) {
    await page.locator(`[data-module="${click}"]`).dispatchEvent("click");
    await page.waitForTimeout(2500);
  }
  if (args.includes("--explode")) {
    await page.getByRole("button", { name: "拆解" }).dispatchEvent("click");
    await page.waitForTimeout(2500);
  }
  if (args.includes("--run")) {
    const start = page.getByTestId("start-run");
    if (!(await start.isVisible())) await page.getByTestId("collapse-right").dispatchEvent("click");
    await start.dispatchEvent("click");
    if (args.includes("--run-wait")) {
      await page.waitForTimeout(num("--run-wait", 0));
    } else {
      const status = page.getByTestId("run-status");
      await page.waitForSelector('[data-testid="run-status"]:is([data-state="stopped"], [data-state="error"])', {
        state: "attached",
        timeout: 60000,
      });
      if (await status.getAttribute("data-state") === "error") throw new Error(await status.innerText());
    }
  }
  const fps = await page.evaluate(
    () =>
      new Promise((done) => {
        let frames = 0;
        const start = performance.now();
        const tick = () => {
          frames++;
          if (performance.now() - start < 2000) requestAnimationFrame(tick);
          else done((frames / (performance.now() - start)) * 1000);
        };
        requestAnimationFrame(tick);
      }),
  );
  await page.screenshot({ path: out });
  console.log(`saved ${out} (${width}x${height}) fps=${fps.toFixed(1)}`);
  if (errors.length) {
    console.error("errors:\n" + errors.join("\n"));
    process.exitCode = 1;
  }
} finally {
  await browser.close();
}
