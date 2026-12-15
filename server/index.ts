import { createServer } from "node:http";
import { randomBytes, randomUUID } from "node:crypto";
import { WebSocket, WebSocketServer } from "ws";
import { Match, fresh, duration, type Player } from "../shared/match";
import { controls, ready, type Keys } from "../shared/motion";
import type { Snapshot, Rank } from "../shared/net";
import { isMapId, type MapId } from "../shared/maps";
await ready;
const rooms = new Map<string, Room>(),
  board: Rank[] = [];
const send = (ws: WebSocket, data: unknown) => {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
};
const humans = (m: Match) => m.players.filter((p) => !p.bot);
type Peer = {
  ws: WebSocket;
  id: string;
  room: Room;
  last: number;
  tap: boolean;
  reload: boolean;
  token: string;
  previous: Map<string, Player>;
};
const peers = new Map<WebSocket, Peer>();
class Room {
  m: Match;
  round = 1;
  empty = 0;
  ended = false;
  saved = new Map<string, { player: Player; until: number }>();
  constructor(
    public code: string,
    public quick: boolean,
    public map: MapId = "town",
  ) {
    this.m = new Match(map);
  }
  seats() {
    return [
      ...humans(this.m),
      ...Array.from(this.saved.values(), (s) => s.player),
    ];
  }
  balance() {
    if (!this.quick) return;
    for (const team of [0, 1]) {
      const occupied = this.seats()
        .filter((p) => p.team === team)
        .map((p) => p.index);
      for (const b of this.m.players.filter((p) => p.team === team && p.bot))
        if (occupied.includes(b.index) || b.index >= 3) this.m.remove(b.id);
      for (let i = 0; i < 3; i++)
        if (
          !this.m.players.some((p) => p.index === i && p.team === team) &&
          !occupied.includes(i)
        )
          this.m.add(
            fresh(
              "bot" + team + i,
              ["泡泡", "布丁", "薄荷", "蜜桃", "糖霜", "可可"][team * 3 + i],
              team,
              i,
              true,
              this.map,
            ),
          );
    }
  }
  spawn(name: string) {
    const seats = this.seats(),
      blue = seats.filter((p) => !p.team).length,
      team = blue > seats.length - blue ? 1 : 0;
    const index = [0, 1, 2, 3, 4].find(
      (i) => !seats.some((p) => p.team === team && p.index === i),
    )!;
    return fresh(randomUUID().slice(0, 12), name, team, index, false, this.map);
  }
  restart() {
    if (!this.ended) return;
    const old = this.m;
    this.m = new Match(this.map);
    this.round++;
    this.ended = false;
    this.saved.clear();
    for (const p of humans(old))
      this.m.add(fresh(p.id, p.name, p.team, p.index, false, this.map));
    old.arena.world.free();
    this.balance();
    for (const c of peers.values()) if (c.room === this) c.previous.clear();
  }
  get waiting() {
    return !this.quick && humans(this.m).length < 2 && !this.ended;
  }
  step(now: number) {
    for (const [id, s] of this.saved)
      if (s.until < now) {
        this.saved.delete(id);
        this.balance();
      }
    if (!humans(this.m).length) {
      if (!this.empty) this.empty = now;
      if (now - this.empty > 20000) {
        rooms.delete(this.code);
        this.m.arena.world.free();
      }
      return;
    }
    this.empty = 0;
    if (this.waiting || this.ended) return;
    for (const c of peers.values())
      if (c.room === this) {
        const k = this.m.keys.get(c.id)!;
        if (now - c.last > 450)
          Object.assign(k, controls(), {
            yaw: k.yaw,
            pitch: k.pitch,
            slot: k.slot,
          });
        k.fire ||= c.tap;
        k.load = c.reload;
        c.tap = c.reload = false;
      }
    this.m.step();
    if (this.m.tick >= duration) {
      this.ended = true;
      for (const { name, k, d, a } of humans(this.m))
        board.push({ name, k, d, a });
      board.sort((a, b) => b.k - a.k || a.d - b.d);
      board.length = Math.min(10, board.length);
    }
  }
  broadcast() {
    const { m } = this;
    const players = m.players.map(
      (p) =>
        JSON.parse(
          JSON.stringify(p, (_, v) =>
            typeof v === "number" ? Math.round(v * 1000) / 1000 : v,
          ),
        ) as Player,
    );
    for (const c of peers.values())
      if (c.room === this) {
        if (c.ws.bufferedAmount > 256000) {
          c.ws.terminate();
          continue;
        }
        const changes: Snapshot["changes"] = {},
          removed = [...c.previous.keys()].filter(
            (id) => !players.some((p) => p.id === id),
          );
        for (const id of removed) c.previous.delete(id);
        for (const p of players) {
          const prev = c.previous.get(p.id);
          const delta = prev
            ? Object.fromEntries(
                Object.entries(p).filter(([key, value]) => {
                  const old = prev[key as keyof Player];
                  return Array.isArray(value)
                    ? String(old) !== String(value)
                    : value !== old;
                }),
              )
            : p;
          if (Object.keys(delta).length) changes[p.id] = delta;
          c.previous.set(p.id, p);
        }
        send(c.ws, {
          type: "frame",
          map: this.map,
          tick: m.tick,
          round: this.round,
          waiting: this.waiting,
          scores: m.scores,
          events: m.events,
          changes,
          removed,
        } satisfies Snapshot);
      }
    m.events.length = 0;
  }
}
function parseInput(k: Keys): Keys | undefined {
  if (
    !k ||
    ![k.x, k.z, k.yaw, k.pitch, k.slot].every(Number.isFinite) ||
    ![0, 1, 2].includes(k.slot)
  )
    return;
  const clamp = (x: number, n = 1) => Math.max(-n, Math.min(n, x));
  return {
    x: clamp(k.x),
    z: clamp(k.z),
    yaw: k.yaw % (Math.PI * 2),
    pitch: clamp(k.pitch, 1.48),
    slot: k.slot,
    jump: k.jump === true,
    crouch: k.crouch === true,
    sprint: k.sprint === true,
    load: k.load === true,
    fire: k.fire === true,
    zoom: k.zoom === true,
  };
}
const http = createServer((req, res) => {
  res.setHeader("Content-Type", "application/json");
  res.end(
    JSON.stringify({ online: wss.clients.size, rooms: rooms.size, board }),
  );
});
const wss = new WebSocketServer({
  server: http,
  path: "/socket",
  maxPayload: 2048,
});
wss.on("connection", (ws) => {
  let alive = true,
    ping = Date.now(),
    count = 0,
    since = ping;
  ws.on("error", () => ws.terminate());
  ws.on("pong", () => {
    alive = true;
    const c = peers.get(ws);
    if (c)
      c.room.m.lag.set(
        c.id,
        Math.min(10, Math.round((Date.now() - ping) * 0.03) + 2),
      );
  });
  const timer = setInterval(() => {
    if (!alive) return ws.terminate();
    alive = false;
    ping = Date.now();
    ws.ping();
  }, 5000);
  ws.on("close", () => {
    clearInterval(timer);
    const c = peers.get(ws);
    if (!c) return;
    const p = c.room.m.players.find((p) => p.id === c.id);
    if (p && c.token)
      c.room.saved.set(c.token, { player: p, until: Date.now() + 12000 });
    c.room.m.remove(c.id);
    peers.delete(ws);
    c.room.balance();
  });
  ws.on("message", (raw) => {
    const now = Date.now();
    if (now - since >= 1000) {
      since = now;
      count = 0;
    }
    if (++count > 120) return ws.close(1008);
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }
    if (!msg || typeof msg !== "object") return;
    const c = peers.get(ws);
    if (c) {
      if (msg.type === "leave") {
        c.token = "";
        ws.close();
        return;
      }
      if (msg.type === "restart") {
        c.room.restart();
        return;
      }
      if (msg.type === "input") {
        const k = parseInput(msg.keys);
        if (!k) return;
        c.tap ||= k.fire;
        c.reload ||= k.load;
        c.last = now;
        c.room.m.keys.set(c.id, k);
      }
      return;
    }
    if (msg.type !== "enter") return;
    const fail = (message: string) => send(ws, { type: "error", message });
    let r: Room | undefined;
    if (msg.mode === "join" || msg.mode === "resume") r = rooms.get(msg.code);
    else if (msg.mode === "quick" || msg.mode === "create") {
      if (msg.map !== undefined && !isMapId(msg.map)) return fail("未知地图");
      const map: MapId = msg.map ?? "town";
      if (msg.mode === "quick")
        r = [...rooms.values()].find(
          (r) => r.quick && r.map === map && !r.ended && r.seats().length < 10,
        );
      if (!r) {
        if (rooms.size >= 64) return fail("房间已满");
        let code;
        do {
          code = randomBytes(3).toString("hex").toUpperCase();
        } while (rooms.has(code));
        r = new Room(code, msg.mode === "quick", map);
        rooms.set(code, r);
      }
    }
    if (!r) return fail("找不到房间，请核对六位房间码");
    let p: Player;
    if (msg.mode === "resume") {
      const saved = r.saved.get(msg.token);
      if (!saved || saved.until < now) return fail("重连已过期，请重新加入");
      p = saved.player;
      r.saved.delete(msg.token);
    } else {
      if (r.ended || r.seats().length >= 10)
        return fail("房间已满或本局已结束");
      p = r.spawn(
        String(msg.name || "")
          .trim()
          .slice(0, 12) || "玩家",
      );
    }
    r.m.add(p);
    r.balance();
    const token = randomUUID();
    peers.set(ws, {
      id: p.id,
      ws,
      room: r,
      token,
      last: now,
      tap: false,
      reload: false,
      previous: new Map(),
    });
    send(ws, { type: "welcome", code: r.code, id: p.id, token });
  });
});
let last = performance.now(),
  step = 0;
setInterval(() => {
  const now = performance.now();
  last = Math.max(last, now - 250);
  while (now - last >= 1000 / 60) {
    last += 1000 / 60;
    step++;
    for (const r of rooms.values()) {
      r.step(Date.now());
      if (step % 3 === 0) r.broadcast();
    }
  }
}, 8);
setInterval(() => {
  for (const ws of wss.clients)
    if (!peers.has(ws))
      send(ws, { type: "lobby", online: wss.clients.size, board });
}, 1500);
http.listen(
  Number(process.env.PORT || 8787),
  process.env.HOST || "127.0.0.1",
  () => console.log("ToonStrike ready", http.address()),
);
