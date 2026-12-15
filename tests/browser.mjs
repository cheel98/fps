import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
fs.mkdirSync(".test-artifacts", { recursive: true });
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1100, height: 680 } }),
    errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e);
  });
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 500));
  });
  await p.goto("http://127.0.0.1:5173");
  await p.waitForSelector(".go:enabled", { timeout: 60000 });
  await p.waitForTimeout(350);
  const snap = (n) =>
      p.screenshot({
        path: `.test-artifacts/${n}.jpg`,
        quality: 90,
        timeout: 30000,
      }),
    lock = () => p.waitForFunction(() => document.pointerLockElement);
  await snap("home");
  await p.getByText("单机训练").click();
  await p.locator(".range").click();
  await lock();
  await p.waitForSelector(".hud");
  await snap("range");
  await p.mouse.down();
  await p.waitForSelector(".kill");
  await p.mouse.up();
  await snap("kill");
  console.log("range score", await p.locator(".score").innerText());
  await p.keyboard.press("r");
  await p.waitForSelector(".reload");
  await p.waitForFunction(() =>
    document.querySelector(".ammo b")?.innerText.startsWith("30"),
  );
  await p.keyboard.press("3");
  await p.mouse.down({ button: "right" });
  await p.waitForSelector(".scope");
  await snap("scope");
  await p.mouse.up({ button: "right" });
  await p.waitForTimeout(300);
  await snap("awm");
  await p.keyboard.press("2");
  await p.waitForSelector("text=M416");
  await p.waitForTimeout(300);
  await snap("m416");
  await p.mouse.click(550, 340);
  await p.waitForFunction(() =>
    document.querySelector(".ammo b")?.innerText.startsWith("29"),
  );
  await p.keyboard.press("Escape");
  await p.waitForSelector("article");
  const before = await p.evaluate(() => window.tick);
  await p.waitForTimeout(500);
  assert.equal(await p.evaluate(() => window.tick), before);
  await p.getByText("返回大厅").click();
  await p.getByText("单机训练").click();
  await p.locator(".go").click();
  await lock();
  await p.keyboard.down("w");
  await p.waitForFunction(() => window.pose[2] < 11.5);
  await p.keyboard.up("w");
  await snap("play");
  await p.mouse.move(580, 343);
  await p.waitForFunction(() => window.pose[3] !== 0);
  console.log("position", await p.evaluate(() => window.pose));
  // Use the exact module URL (including Vite's HMR timestamp) loaded by this page.
  await p.evaluate(async () => {
    const url = performance
      .getEntriesByType("resource")
      .find((r) => new URL(r.name).pathname === "/src/game.ts").name;
    const game = await import(url);
    if (game.match.tick !== window.tick)
      throw Error("Expected the active match");
    for (
      let batch = 0;
      batch < 15 && game.ui.getState().page === "play";
      batch++
    ) {
      for (let i = 0; i < 100 && game.ui.getState().page === "play"; i++)
        game.update(0.25);
      await new Promise((r) => requestAnimationFrame(r));
    }
  });
  await p.waitForSelector("table");
  assert.equal(await p.locator("tbody tr").count(), 6);
  await snap("end");
  console.log(await p.locator("article").innerText());
  await p.getByText("再来一局").click();
  await lock();
  await p.waitForSelector(".hud");
  assert.deepEqual(await p.locator(".score strong").allInnerTexts(), [
    "0",
    "0",
  ]);
  assert.deepEqual(errors, []);
  console.log("PASS");
} finally {
  await browser.close();
}
