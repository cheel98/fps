import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
fs.mkdirSync(".test-artifacts", { recursive: true });
const errors = [],
  browsers = [];
async function open(channel) {
  const browser = await chromium.launch({
    channel,
    args: ["--enable-unsafe-swiftshader"],
  });
  browsers.push(browser);
  const p = await browser.newPage({
    viewport: { width: 1024, height: 640 },
    ignoreHTTPSErrors: true,
  });
  p.on("pageerror", (e) => {
    console.error(e);
    errors.push(e.message);
  });
  await p.goto(process.env.BASE || "http://127.0.0.1:5173");
  await p.waitForSelector(".go:enabled", { timeout: 60000 });
  await p.waitForSelector('.profile small:text("人在线")');
  await p.getByLabel("昵称").fill(channel);
  return p;
}
try {
  const [a, b] = await Promise.all([open("chrome"), open("msedge")]);
  await a.getByLabel("设置").click();
  await a.getByLabel("音量").fill("0.45");
  await a.getByLabel("关闭").click();
  await a.getByLabel("排行榜").click();
  await a.getByLabel("关闭").click();
  await a.getByText("创建房间").click();
  await a.waitForSelector(".roomcode b");
  const code = await a.locator(".roomcode b").innerText();
  console.log("created", code);
  await b.getByText("加入房间").click();
  await b.getByLabel("房间码").fill(code);
  await b.getByText("进入对战").click();
  await b.waitForSelector(".roomcode");
  await a.waitForSelector("text=2 人在线");
  assert.equal(await b.locator(".roomcode b").innerText(), code);
  await a.keyboard.down("d");
  await a.waitForTimeout(310);
  await a.keyboard.up("d");
  await a.waitForTimeout(500);
  console.log("radar", await b.locator(".radar circle").getAttribute("cx"));
  assert.ok(Number(await b.locator(".radar circle").getAttribute("cx")) > 0.25);
  await b.mouse.down();
  await b.waitForTimeout(290);
  await b.mouse.up();
  await b.waitForTimeout(400);
  assert.ok(parseInt(await b.locator(".ammo b").innerText()) < 30);
  await b.screenshot({ path: ".test-artifacts/edge.jpg" });
  await a.screenshot({ path: ".test-artifacts/chrome.jpg" });
  await b.close();
  await a.waitForSelector("text=等待另一位玩家加入");
  assert.deepEqual(errors, []);
  console.log("PASS Chrome + Edge");
} finally {
  await Promise.all(browsers.map((b) => b.close()));
}
