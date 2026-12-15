// Run one participant on the host and the other in a separate Linux network namespace.
import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";
const url = process.argv[2] || "ws://host.docker.internal:8095/socket",
  code = process.argv[3];
const socket = new WebSocket(
  code ? url : process.env.WS_URL || "ws://127.0.0.1:8095/socket",
);
const send = (data) => socket.send(JSON.stringify(data));
let welcome, frame, problem, child;
const roster = {};
socket.onopen = () =>
  send({
    type: "enter",
    mode: code ? "join" : "create",
    code,
    name: process.platform,
  });
socket.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.type === "welcome") welcome = m;
  if (m.type === "error") problem = m.message;
  if (m.type === "frame") {
    frame = m;
    for (const [id, d] of Object.entries(m.changes))
      Object.assign((roster[id] ??= {}), d);
  }
};
socket.onerror = () => (problem = "Connection failed");
async function wait(fn, seconds = 20) {
  const until = Date.now() + seconds * 1000;
  while (!fn()) {
    if (problem || Date.now() > until) throw Error(problem || String(fn));
    await delay(20);
  }
}
const keys = (x = 0, fire = false, yaw = 0) =>
  send({ type: "input", keys: { x, z: 0, yaw, pitch: 0, slot: 2, fire } });
try {
  await wait(() => welcome && frame);
  if (!code) {
    child = spawn(
      "docker",
      [
        "run",
        "--rm",
        "--mount",
        `type=bind,source=${resolve("tests")},target=/tests,readonly`,
        "node:24-alpine",
        "node",
        "/tests/cross.mjs",
        url,
        welcome.code,
      ],
      { stdio: "inherit" },
    );
    child.on("exit", (n) => {
      if (n) problem = `Linux exit ${n}`;
    });
  }
  await wait(() => Object.keys(roster).length === 2 && !frame.waiting);
  const me = roster[welcome.id],
    other = Object.values(roster).find((p) => p !== me);
  keys(1);
  await wait(() => me.x >= 1.2);
  keys();
  await wait(
    () => other.x > 1 && Math.abs(other.vx) < 0.01 && Math.abs(me.vx) < 0.01,
  );
  await delay(300);
  if (!code) {
    const yaw = Math.atan2(me.x - other.x, 28);
    keys(0, true, yaw);
    await delay(90);
    keys(0, false, yaw);
  }
  await wait(() => frame.scores[0] === 1);
  const red = code ? me : other;
  assert(red.dead > 0);
  await wait(() => red.hp === 100);
  console.log(
    process.platform,
    "score",
    frame.scores,
    "deaths",
    red.d,
    "respawn",
    red.hp,
  );
  await wait(() => frame.tick === 18000, 320);
  console.log(process.platform, "end", frame.tick, frame.scores);
  assert.deepEqual(frame.scores, [1, 0]);
  await delay(300);
  if (!code) send({ type: "restart" });
  await wait(() => frame.round === 2);
  assert.deepEqual(frame.scores, [0, 0]);
  console.log(process.platform, "rematch PASS");
  await delay(350);
} finally {
  socket.close();
}
