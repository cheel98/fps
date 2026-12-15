import WebSocket from "ws";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const sourceSpawns = JSON.parse(
  readFileSync(new URL("../shared/transport-ship.json", import.meta.url)),
).spawns;
const sockets = [];
async function connect(request) {
  const ws = new WebSocket(process.env.WS_URL || "ws://127.0.0.1:8790/socket");
  sockets.push(ws);
  const client = { ws, welcome: null, frame: null };
  await new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(Error("Timed out waiting for map snapshot")),
      8000,
    );
    ws.on("error", reject);
    ws.on("open", () =>
      ws.send(JSON.stringify({ type: "enter", name: "Map QA", ...request })),
    );
    ws.on("message", (raw) => {
      const message = JSON.parse(raw);
      if (message.type === "welcome") client.welcome = message;
      if (message.type === "error") {
        clearTimeout(timer);
        reject(Error(message.message));
      }
      if (message.type === "frame") {
        client.frame = message;
        clearTimeout(timer);
        resolve();
      }
    });
  });
  return client;
}
try {
  const ship = await connect({ mode: "quick", map: "ship" });
  const town = await connect({ mode: "quick", map: "town" });
  assert.notEqual(ship.welcome.code, town.welcome.code);
  assert.equal(ship.frame.map, "ship");
  assert.equal(town.frame.map, "town");
  const teammate = await connect({ mode: "quick", map: "ship" });
  assert.equal(teammate.welcome.code, ship.welcome.code);
  const joined = await connect({
    mode: "join",
    map: "town",
    code: ship.welcome.code,
  });
  assert.equal(joined.frame.map, "ship", "joining adopts the room's map");
  const local = joined.frame.changes[joined.welcome.id];
  assert.ok(Math.abs(local.z - sourceSpawns[local.team][local.index].z) < 0.1);
  joined.ws.terminate();
  await new Promise((resolve) => setTimeout(resolve, 250));
  const resumed = await connect({
    mode: "resume",
    code: joined.welcome.code,
    token: joined.welcome.token,
  });
  assert.equal(resumed.frame.map, "ship");
  assert.equal(resumed.welcome.id, joined.welcome.id);
  const privateRoom = await connect({ mode: "create", map: "ship" });
  assert.equal(privateRoom.frame.map, "ship");
  assert.equal(privateRoom.frame.waiting, true);
  console.log(
    "PASS: map matchmaking isolation, room map adoption, ship spawns, resume and private rooms",
  );
} finally {
  for (const ws of sockets) ws.close();
}
