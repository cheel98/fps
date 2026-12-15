import { controls, ready, dt } from "../shared/motion";
import {
  duration,
  guns,
  solo,
  type Match,
  type Player,
  type Shot,
} from "../shared/match";
import { create } from "zustand";
import { isMapId, type MapId } from "../shared/maps";
export const input = controls();
export const ui = create(() => ({
  page: "home",
  locked: false,
  ready: false,
  range: false,
  map: "town" as MapId,
  revision: 0,
}));
export let match: Match, me: Player;
export const feedback = {
  hurt: -99,
  hit: -99,
  kill: -99,
  shot: -99,
  spawn: -99,
  damage: 0,
  victim: "",
  feed: [] as { tick: number; by: Player; victim: Player }[],
};
export const effects: (Pick<Shot, "id" | "from" | "to"> & {
  tick: number;
  flash: boolean;
})[] = [];
export const bulletMarks: {
  from: number[];
  position: number[];
  normal: number[];
  tick: number;
}[] = [];
export const maxBulletMarks = 256;
export const bulletMarkLifetime = 60 * 30;
let acc = 0,
  audio: AudioContext | undefined,
  pressed = false;
const held = new Set<string>();
ready.then(() => ui.setState({ ready: true }));
function tone(freq: number, end: number, time: number, gain: number) {
  if (!audio || audio.state !== "running") return;
  const osc = audio.createOscillator(),
    volume = audio.createGain(),
    t = audio.currentTime;
  osc.type = "triangle";
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(end, t + time);
  volume.gain.setValueAtTime(
    Math.max(0.0001, gain * lobby.getState().volume),
    t,
  );
  volume.gain.exponentialRampToValueAtTime(0.0001, t + time);
  osc.connect(volume).connect(audio.destination);
  osc.start();
  osc.stop(t + time);
}
export function lock() {
  document
    .querySelector("canvas")
    ?.requestPointerLock()
    ?.catch(() => ui.setState({ locked: false }));
  audio ??= new AudioContext();
  void audio.resume();
}
function reset() {
  held.clear();
  pressed = false;
  Object.assign(input, controls(), {
    yaw: input.yaw,
    pitch: input.pitch,
    slot: input.slot,
  });
}
export function start(range = false) {
  if (pending) return;
  leave();
  match?.arena.world.free();
  match = solo(range, lobby.getState().map);
  me = match.players[0];
  me.name = lobby.getState().name;
  match.keys.set(me.id, input);
  reset();
  Object.assign(input, controls());
  acc = 0;
  clearFeedback();
  ui.setState({ page: "play", range, map: match.map });
  lock();
}
function clearFeedback() {
  effects.length = 0;
  bulletMarks.length = 0;
  feedback.feed = [];
  Object.assign(feedback, {
    hurt: -99,
    hit: -99,
    kill: -99,
    shot: -99,
    spawn: -99,
  });
}
export function home() {
  leave();
  document.exitPointerLock();
  ui.setState({ page: "home" });
}
export const scoped = () =>
  input.zoom && me.slot === 2 && !me.dead && !me.reload;
function receive(event: Shot) {
  const { tick, players } = match,
    by = players.find((q) => q.id === event.id)!;
  if (!by) return;
  const { id, from } = event;
  effects.push({ id, from, to: event.to, tick, flash: true });
  for (const impact of event.surfaceImpacts ?? [])
    bulletMarks.push({ ...impact, from, tick });
  if (bulletMarks.length > maxBulletMarks)
    bulletMarks.splice(0, bulletMarks.length - maxBulletMarks);
  for (const to of event.extraImpacts ?? [])
    effects.push({ id, from, to, tick, flash: false });
  if (by === me) feedback.shot = tick;
  tone(
    [560, 260, 920][event.slot],
    54,
    [0.11, 0.22, 0.34][event.slot],
    by === me ? 0.22 : 0.038,
  );
  for (const [id, amount, dead] of event.hits) {
    const victim = players.find((q) => q.id === id)!;
    if (!victim) continue;
    if (victim === me) {
      feedback.hurt = tick;
      tone(180, 55, 0.18, 0.22);
    }
    if (by === me) {
      feedback.hit = tick;
      feedback.damage = amount;
      tone(860, dead ? 1850 : 1240, 0.15, 0.15);
      if (dead) {
        feedback.kill = tick;
        feedback.victim = victim.name;
      }
    }
    if (dead) {
      feedback.feed.unshift({ tick, by, victim });
      feedback.feed.length = Math.min(4, feedback.feed.length);
    }
  }
}
function advance() {
  const dead = me.dead,
    reload = me.reload,
    heldFire = input.fire;
  input.fire ||= pressed;
  pressed = false;
  match.step();
  input.fire = heldFire;
  input.load = false;
  if (!dead && me.dead) reset();
  if (dead && !me.dead) {
    feedback.spawn = match.tick;
    input.yaw = input.pitch = 0;
    tone(330, 1250, 0.42, 0.15);
  }
  if (reload !== me.reload) tone(me.reload ? 270 : 720, 480, 0.12, 0.12);
  for (const e of match.events) receive(e);
  match.events.length = 0;
  while (effects.length && effects[0].tick < match.tick - 10) effects.shift();
}
export function update(delta: number) {
  if (token) {
    predict(delta);
    return;
  }
  if (!ui.getState().locked) return;
  acc += Math.min(0.25, delta);
  while (acc >= dt && match.tick < duration) {
    advance();
    acc -= dt;
  }
  ui.setState({ revision: match.tick });
  if (match.tick >= duration) {
    ui.setState({ page: "end" });
    document.exitPointerLock();
  }
}
document.addEventListener("pointerlockchange", () => {
  ui.setState({ locked: !!document.pointerLockElement });
  if (!document.pointerLockElement) reset();
});
function key(e: KeyboardEvent) {
  if (!ui.getState().locked || !me) return;
  if (e.code === "Escape") {
    document.exitPointerLock();
    return;
  }
  if (e.ctrlKey || e.key === "Control") e.preventDefault();
  if (e.type === "keydown") {
    held.add(e.code);
    if (!e.repeat && e.code === "KeyR") input.load = true;
    if (/^Digit[123]$/.test(e.code)) input.slot = Number(e.code.slice(-1)) - 1;
  } else held.delete(e.code);
  input.x = +held.has("KeyD") - +held.has("KeyA");
  input.z = +held.has("KeyS") - +held.has("KeyW");
  input.crouch = held.has("ControlLeft") || held.has("ControlRight");
  input.jump = held.has("Space");
  input.sprint = held.has("ShiftLeft") || held.has("ShiftRight");
}
window.addEventListener("keydown", key);
window.addEventListener("keyup", key);
window.addEventListener("blur", () => {
  if (document.pointerLockElement) document.exitPointerLock();
  reset();
});
window.addEventListener("contextmenu", (e) => e.preventDefault());
window.addEventListener("mousedown", (e) => {
  if (!ui.getState().locked || !me || me.dead || ui.getState().page !== "play")
    return;
  if (e.button === 0) pressed = input.fire = true;
  if (e.button === 2) input.zoom = true;
});
window.addEventListener("mouseup", (e) => {
  if (e.button === 0) input.fire = false;
  if (e.button === 2) input.zoom = false;
});
window.addEventListener("mousemove", (e) => {
  if (ui.getState().locked && me && !me.dead) {
    const scale = (scoped() ? 0.00065 : 0.002) * lobby.getState().sensitivity;
    input.yaw -= e.movementX * scale;
    input.pitch = Math.min(
      1.48,
      Math.max(-1.48, input.pitch - e.movementY * scale),
    );
  }
});
import type { Rank, RequestMode, Snapshot } from "../shared/net";
import { Match as LiveMatch } from "../shared/match";
export const lobby = create(() => ({
  code: "",
  online: -1,
  board: [] as Rank[],
  waiting: false,
  status: "",
  name: localStorage.nickname || "麻薯",
  sensitivity: Number(localStorage.sensitivity || 1),
  volume: Number(localStorage.volume ?? 0.6),
  map: (isMapId(localStorage.map) ? localStorage.map : "town") as MapId,
}));
let socket: WebSocket,
  myId = "",
  token = "",
  round = 0,
  retry = 0,
  pending = false;
const authoritative = new Map<string, Player>();
function send(data: unknown) {
  if (socket?.readyState === 1) socket.send(JSON.stringify(data));
}
function connect() {
  const ws = (socket = new WebSocket(
    `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/socket`,
  ));
  ws.onopen = () => {
    if (token)
      send({
        type: "enter",
        mode: "resume",
        code: lobby.getState().code,
        token,
      });
  };
  ws.onmessage = (e) => {
    if (ws !== socket) return;
    const m = JSON.parse(e.data);
    switch (m.type) {
      case "lobby":
        lobby.setState({
          online: m.online,
          board: m.board,
          ...(lobby.getState().status === "联机服务离线" ? { status: "" } : {}),
        });
        break;
      case "error":
        pending = false;
        token = "";
        home();
        lobby.setState({ status: m.message });
        break;
      case "welcome":
        myId = m.id;
        token = m.token;
        round = 0;
        authoritative.clear();
        pending = false;
        retry = 0;
        lobby.setState({ code: m.code, status: "" });
        break;
      case "frame":
        if (token) applyFrame(m);
        break;
    }
  };
  ws.onclose = () => {
    if (ws !== socket) return;
    pending = false;
    lobby.setState({
      online: -1,
      status: token ? "正在重连…" : "联机服务离线",
    });
    if (token && ++retry > 8) {
      home();
      lobby.setState({ status: "连接已断开，请重新加入" });
      return;
    }
    setTimeout(() => {
      if (ws === socket) connect();
    }, 1100);
  };
}
connect();
export function enter(mode: RequestMode, code = "") {
  if (pending) return;
  if (socket.readyState !== 1) {
    lobby.setState({ status: "联机服务离线" });
    return;
  }
  pending = true;
  lobby.setState({ status: "连接中…" });
  send({
    type: "enter",
    mode,
    name: lobby.getState().name,
    code: code.trim().toUpperCase(),
    map: lobby.getState().map,
  });
  lock();
}
export function rematch() {
  if (token) {
    send({ type: "restart" });
    lock();
  } else start(ui.getState().range);
}
function leave() {
  pending = false;
  if (token) {
    send({ type: "leave" });
    token = "";
    myId = "";
    lobby.setState({ code: "", waiting: false, status: "" });
    socket.close();
    connect();
  }
}
function applyFrame(f: Snapshot) {
  const first = f.round !== round;
  if (first) authoritative.clear();
  round = f.round;
  for (const id of f.removed) authoritative.delete(id);
  for (const [id, d] of Object.entries(f.changes))
    authoritative.set(id, { ...authoritative.get(id), ...d } as Player);
  const local = authoritative.get(myId);
  if (!local) return;
  if (first) {
    match?.arena.world.free();
    match = new LiveMatch(f.map);
    me = { ...local };
    reset();
    Object.assign(input, controls(), {
      yaw: me.yaw,
      pitch: me.pitch,
      slot: me.slot,
    });
    clearFeedback();
    acc = 0;
    lobby.setState({ map: f.map });
    ui.setState({ page: "play", range: false, map: f.map });
  }
  const wasDead = me.dead;
  match.tick = f.tick;
  match.scores = f.scores;
  const next = [me];
  for (const target of authoritative.values()) {
    const p =
      target.id === myId
        ? me
        : (match.players.find((v) => v.id === target.id) ?? { ...target });
    const { x, y, z, stance } = p,
      dist = Math.hypot(target.x - x, target.y - y, target.z - z);
    Object.assign(p, target);
    if (!first && !p.dead && dist < 1.75 && !f.waiting) {
      const blend = p === me ? 0.32 : 0;
      Object.assign(p, {
        stance: p === me ? stance : target.stance,
        x: x + (target.x - x) * blend,
        y: y + (target.y - y) * blend,
        z: z + (target.z - z) * blend,
      });
    }
    if (p !== me) next.push(p);
  }
  match.players = next;
  if (wasDead && !me.dead) {
    feedback.spawn = f.tick;
    reset();
    input.yaw = me.team ? Math.PI : 0;
    input.pitch = 0;
  }
  if (!wasDead && me.dead) reset();
  for (const event of f.events) receive(event);
  while (effects.length && effects[0].tick < f.tick - 10) effects.shift();
  lobby.setState({ waiting: f.waiting });
  ui.setState({ revision: f.tick });
  if (f.tick >= duration && ui.getState().page !== "end") {
    ui.setState({ page: "end" });
    document.exitPointerLock();
  }
}
function predict(delta: number) {
  const active =
    ui.getState().locked && me && !me.dead && !lobby.getState().waiting;
  if (active) {
    acc += Math.min(0.12, delta);
    while (acc >= dt) {
      match.arena.move(me, input);
      acc -= dt;
    }
  }
  const alpha = 1 - Math.exp(-delta * 22);
  for (const q of match.players) {
    const target = authoritative.get(q.id);
    if (target && (!active || q !== me))
      for (const axis of ["x", "y", "z"] as const)
        q[axis] += (target[axis] - q[axis]) * alpha;
  }
}
setInterval(() => {
  if (!token || !me || ui.getState().page !== "play") return;
  send({ type: "input", keys: { ...input, fire: input.fire || pressed } });
  pressed = input.load = false;
}, 33);
