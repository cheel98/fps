import { chromium } from "playwright-core";
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(process.env.BASE || "http://127.0.0.1:5173");
  await p.waitForSelector(".go:enabled", { timeout: 60000 });
  await p.getByText("单机训练").click();
  await p.locator(".go").click();
  await p.waitForSelector(".hud");
  await p.waitForTimeout(900);
  console.log(
    await p.evaluate(async () => {
      const gl = document.querySelector("canvas").getContext("webgl2"),
        ext = gl.getExtension("WEBGL_debug_renderer_info"),
        t = performance.now();
      let n = 0;
      while (performance.now() - t < 5000) {
        await new Promise(requestAnimationFrame);
        n++;
      }
      return {
        fps: (n * 1000) / (performance.now() - t),
        renderer: ext
          ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
          : "unknown",
      };
    }),
  );
} finally {
  await browser.close();
}
