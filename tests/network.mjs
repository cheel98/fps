import WebSocket from "ws";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";
const sockets = [];
async function wait(check) {
  for (let i = 0; i < 160; i++) {
    if (check()) return;
    await delay(40);
  }
  throw Error(String(check));
}
async function client(mode, code, token) {
  const ws = new WebSocket(process.env.WS_URL || "ws://127.0.0.1:8787/socket");
  sockets.push(ws);
  const c = {
    ws,
    players: {},
    send: (data) => ws.send(JSON.stringify(data)),
    keys: (x = 0, fire = false, yaw = 0) =>
      c.send({
        type: "input",
        keys: { x, z: 0, yaw, pitch: 0, slot: 2, fire },
      }),
  };
  ws.on("open", () => c.send({ type: "enter", mode, code, token, name: mode }));
  ws.on("message", (raw) => {
    const m = JSON.parse(raw);
    if (m.type === "frame") {
      for (const id of m.removed) delete c.players[id];
      for (const [id, delta] of Object.entries(m.changes))
        c.players[id] = { ...c.players[id], ...delta };
      c.f = m;
    } else Object.assign(c, m);
  });
  await wait(() => c.f || c.message);
  return c;
}
try {
  const a = await client("create");
  assert(a.f.waiting);
  const b = await client("join", a.code);
  await wait(() => a.players[b.id]);
  assert.equal(b.players[a.id].team, 0);
  assert.equal(a.players[b.id].team, 1);
  a.keys(1);
  await wait(() => b.players[a.id].x > 1);
  a.keys();
  await delay(300);
  const x = b.players[a.id].x;
  // Choose an unobstructed line through the plaza, outside the fountain.
  b.keys(1);
  await wait(() => a.players[b.id].x > 1);
  b.keys();
  await delay(350);
  const yaw = Math.atan2(x - b.players[b.id].x, 28);
  a.keys(0, true, yaw);
  await delay(80);
  a.keys(0, false, yaw);
  console.log("shots", a.f.scores, b.f.scores, x, b.players[b.id].x);
  await wait(() => b.f.scores[0] === 1);
  assert.equal(a.players[b.id].hp, 0);
  await wait(() => a.players[b.id].hp === 100);
  assert.equal(b.players[b.id].d, 1);
  b.ws.terminate();
  await wait(() => a.f.waiting && !a.players[b.id]);
  const resumed = await client("resume", a.code, b.token);
  assert.equal(resumed.id, b.id);
  assert.equal(resumed.players[b.id].d, 1);
  await wait(() => !a.f.waiting);
  const quick = await client("quick");
  assert.equal(Object.values(quick.players).filter((p) => p.bot).length, 5);
  for (let i = 0; i < 8; i++) await client("join", a.code);
  await wait(() => Object.keys(a.players).length === 10);
  for (const team of [0, 1])
    assert.equal(
      Object.values(a.players).filter((p) => p.team === team).length,
      5,
    );
  const extra = await client("join", a.code);
  assert.match(extra.message, /已满/);
  console.log("5v5 capacity verified");
  console.log(
    "PASS",
    a.code,
    a.f.scores,
    "reconnected",
    resumed.id,
    "quick",
    quick.code,
  );
} finally {
  for (const ws of sockets) ws.close();
}
