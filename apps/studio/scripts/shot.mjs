// Screenshot the studio with Playwright. Usage:
//   node scripts/shot.mjs [out.png] [--width 1600] [--height 900] [--wait 2500]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";

const args = process.argv.slice(2);
const out = resolve(args.find((a) => !a.startsWith("--")) ?? "shots/studio.png");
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
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
await page.goto(url, { waitUntil: "load" });
await page.waitForSelector("canvas", { timeout: 30000 });
await page.waitForFunction(() => performance.getEntriesByType("resource").every((r) => r.responseEnd > 0), { timeout: 30000 }).catch(() => {});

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
  await page.locator(`[data-module="${click}"]`).click({ force: true });
  await page.waitForTimeout(2500);
}
if (args.includes("--explode")) {
  await page.getByRole("button", { name: "拆解" }).click();
  await page.waitForTimeout(2500);
}
if (args.includes("--run")) {
  await page.getByRole("button", { name: /开始一次运行/ }).click();
  await page.waitForTimeout(num("--run-wait", 4000));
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
if (errors.length) console.log("errors:\n" + errors.join("\n"));
await browser.close();
