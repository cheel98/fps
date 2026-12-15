import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
fs.mkdirSync(".test-artifacts", { recursive: true });
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(process.env.BASE || "http://127.0.0.1:5173");
  await p.waitForSelector(".go:enabled", { timeout: 60000 });
  await p.getByRole("button", { name: "运输船" }).click();
  await p.screenshot({ path: ".test-artifacts/ship-lobby.png" });
  await p.reload();
  await p.waitForSelector(".go:enabled", { timeout: 60000 });
  assert.equal(
    await p
      .getByRole("button", { name: "运输船" })
      .getAttribute("aria-pressed"),
    "true",
  );
  await p.getByText("单机训练").click();
  await p.locator(".range").click();
  await p.waitForSelector(".hud");
  assert.match(await p.locator(".map").innerText(), /运输船/);
  await p.mouse.down();
  await p.waitForSelector(".kill");
  await p.mouse.up();
  await p.keyboard.press("Escape");
  await p.getByText("返回大厅").click();
  await p.getByText("单机训练").click();
  await p.locator(".go").click();
  await p.waitForSelector(".hud");
  await p.waitForFunction(() => window.pose?.[2] > 39);
  await p.waitForTimeout(500);
  await p.screenshot({ path: ".test-artifacts/ship-play.png" });
  await p.keyboard.down("w");
  await p.waitForFunction(() => window.pose[2] < 38);
  await p.keyboard.up("w");
  await p.keyboard.press("Escape");
  await p.getByText("返回大厅").click();
  await p.getByRole("button", { name: "糖果小镇" }).click();
  await p.getByText("单机训练").click();
  await p.locator(".go").click();
  await p.waitForSelector(".hud");
  assert.match(await p.locator(".map").innerText(), /糖果小镇/);
  await p.waitForFunction(() => window.pose[2] < 15);
  assert.deepEqual(errors, []);
  console.log(
    "PASS: map selection persistence, ship target kills, movement, radar, and switching back to town",
  );
} finally {
  await browser.close();
}
