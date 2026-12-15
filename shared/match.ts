import { Arena, body, controls, eyeHeight, type Keys } from "./motion";
import R from "@dimforge/rapier3d-compat";
import { spawnPoint, type MapId } from "./maps";
import { shipPath } from "./ship-nav";
const damageScale = { head: 2, torso: 1, limb: 0.7 };
// Local spheres relative to the feet: lateral, height, forward, radius, region.
// Match the courier bind pose; stance scales height and yaw rotates forward.
const hitZones = [
  [0, 1.49, 0, 0.145, "head"],
  [0, 1.135, 0, 0.22, "torso"],
  [0, 0.875, 0, 0.19, "torso"],
  [-0.25, 1.19, 0.04, 0.1, "limb"],
  [0.25, 1.19, 0.04, 0.1, "limb"],
  [-0.28, 1.035, 0.12, 0.09, "limb"],
  [0.28, 1.035, 0.19, 0.09, "limb"],
  [-0.12, 1.08, 0.245, 0.075, "limb"],
  [0.14, 1.12, 0.47, 0.075, "limb"],
  [-0.14, 0.66, 0, 0.13, "limb"],
  [0.14, 0.66, 0.03, 0.13, "limb"],
  [-0.16, 0.43, 0, 0.1, "limb"],
  [0.16, 0.43, 0.08, 0.1, "limb"],
  [-0.18, 0.2, -0.055, 0.105, "limb"],
  [0.18, 0.2, 0.055, 0.105, "limb"],
  [-0.185, 0.08, 0, 0.1, "limb"],
  [0.185, 0.08, 0.1, 0.1, "limb"],
] as const;
export const guns = [
  {
    id: "ak47",
    name: "AK47",
    damage: 22,
    interval: 6,
    cap: 30,
    reload: 84,
    count: 1,
    range: 48,
    spread: 0.018,
    bloom: 0.007,
    moveSpread: 0.045,
    kick: 0.023,
  },
  {
    id: "m416",
    name: "M416",
    damage: 80,
    interval: 5,
    cap: 30,
    reload: 117,
    count: 1,
    range: 48,
    spread: 0.01,
    bloom: 0.003,
    moveSpread: 0.025,
    kick: 0.018,
  },
  {
    id: "awm",
    name: "AWM",
    damage: 128,
    interval: 76,
    cap: 5,
    reload: 140,
    count: 1,
    range: 65,
    spread: 0.002,
    bloom: 0,
    moveSpread: 0,
    kick: 0.11,
  },
];
export const duration = 18000;
export const m4CloseRange = 10;
export function fresh(
  id: string,
  name: string,
  team: number,
  index = 0,
  bot = false,
  map: MapId = "town",
) {
  return {
    ...body([0, 4, -4, 12, -12][index], team ? -14 : 14),
    ...spawnPoint(map, team, index),
    id,
    name,
    team,
    bot,
    index,
    target: false,
    yaw: team ? Math.PI : 0,
    pitch: 0,
    hp: 100,
    armor: 20,
    dead: 0,
    k: 0,
    d: 0,
    a: 0,
    slot: 0,
    ammo: guns.map((g) => g.cap),
    reserve: guns.map((g) => g.cap * 5),
    reload: 0,
    next: 0,
  };
}
export type Player = ReturnType<typeof fresh>;
export type Shot = {
  id: string;
  slot: number;
  from: number[];
  to: number[];
  extraImpacts?: number[][];
  surfaceImpacts?: { position: number[]; normal: number[] }[];
  hits: [string, number, boolean][];
};
export type Frame = {
  tick: number;
  scores: number[];
  players: Player[];
  events: Shot[];
};
export class Match implements Frame {
  arena: Arena;
  constructor(public map: MapId = "town") {
    this.arena = new Arena(map);
  }
  tick = 0;
  scores = [0, 0];
  players: Player[] = [];
  events: Shot[] = [];
  keys = new Map<string, Keys>();
  history = new Map<
    string,
    Pick<Player, "x" | "y" | "z" | "yaw" | "stance">[]
  >();
  assist = new Map<string, Map<string, number>>();
  lag = new Map<string, number>();
  bursts = new Map<string, { slot: number; tick: number; heat: number }>();
  routes = new Map<
    string,
    { until: number; points: { x: number; z: number }[] }
  >();
  add(p: Player) {
    this.players.push(p);
    this.keys.set(p.id, { ...controls(), yaw: p.yaw });
    return p;
  }
  remove(id: string) {
    this.players = this.players.filter((p) => p.id !== id);
    this.keys.delete(id);
    this.history.delete(id);
    this.lag.delete(id);
    this.bursts.delete(id);
    this.routes.delete(id);
    this.assist.delete(id);
    for (const a of this.assist.values()) a.delete(id);
  }
  step() {
    if (this.tick >= duration) return;
    this.tick++;
    for (const p of this.players) {
      const k = this.keys.get(p.id)!;
      if (p.dead) {
        if (this.tick < p.dead) continue;
        Object.assign(p, fresh(p.id, p.name, p.team, p.index, p.bot), {
          k: p.k,
          d: p.d,
          a: p.a,
          target: p.target,
          ...(p.target
            ? { x: p.x, z: p.z }
            : spawnPoint(this.map, p.team, p.index)),
        });
        this.history.delete(p.id);
        this.bursts.delete(p.id);
        this.routes.delete(p.id);
      }
      if (p.bot && !p.target) this.think(p, k);
      this.arena.move(p, k);
      p.yaw = k.yaw;
      p.pitch = k.pitch;
      const log = this.history.get(p.id) || [];
      log.push({ x: p.x, y: p.y, z: p.z, yaw: p.yaw, stance: p.stance });
      if (log.length > 12) log.shift();
      this.history.set(p.id, log);
    }
    // Finish movement for everyone before resolving this tick's shots.
    for (const p of this.players) {
      if (p.dead) continue;
      const k = this.keys.get(p.id)!;
      if (k.slot !== p.slot) {
        this.bursts.delete(p.id);
        p.slot = k.slot;
        p.reload = 0;
      }
      const i = p.slot,
        g = guns[i];
      if (p.reload && this.tick >= p.reload) {
        const n = Math.min(g.cap - p.ammo[i], p.reserve[i]);
        p.ammo[i] += n;
        p.reserve[i] -= n;
        p.reload = 0;
      }
      if (
        (k.load || !p.ammo[i]) &&
        !p.reload &&
        p.ammo[i] < g.cap &&
        p.reserve[i]
      ) {
        p.reload = this.tick + g.reload;
        this.bursts.delete(p.id);
      }
      if (k.fire && p.next <= this.tick && !p.reload && p.ammo[i])
        this.shoot(p);
    }
  }
  think(p: Player, k: Keys) {
    const dist = (q: Player) => Math.hypot(q.x - p.x, q.z - p.z);
    const target = this.players
      .filter((q) => !q.dead && q.team !== p.team)
      .sort((a, b) => dist(a) - dist(b))[0];
    if (!target) {
      k.fire = false;
      return;
    }
    const dx = target.x - p.x,
      dz = target.z - p.z,
      d = dist(target),
      t = this.tick / 60 + p.index;
    const lane = p.index % 2 ? 3.45 : -3.45,
      approach = Math.abs(p.z) > 3 && p.z * target.z < 0;
    k.yaw = Math.atan2(-dx, -dz) + Math.sin(t * 4) * 0.114;
    k.pitch = Math.atan2(
      target.y + 1.21 * target.stance - p.y - eyeHeight(p),
      d,
    );
    k.fire = d < 18 && (this.tick + p.index * 31) % 112 < 26;
    if (this.map === "ship") {
      let route = this.routes.get(p.id);
      if (!route || route.until < this.tick) {
        route = {
          until: this.tick + 90,
          points: shipPath(p.x, p.z, target.x, target.z),
        };
        this.routes.set(p.id, route);
      }
      while (
        route.points.length &&
        Math.hypot(route.points[0].x - p.x, route.points[0].z - p.z) < 0.23
      )
        route.points.shift();
      const point = route.points[0];
      const mx = point ? point.x - p.x : 0,
        mz = point ? point.z - p.z : 0;
      const length = Math.max(0.001, Math.hypot(mx, mz));
      k.x = (mx * Math.cos(k.yaw) - mz * Math.sin(k.yaw)) / length;
      k.z = (mx * Math.sin(k.yaw) + mz * Math.cos(k.yaw)) / length;
      k.jump = false;
      return;
    }
    const x = approach ? lane - p.x : dx,
      z = approach ? -p.z : dz,
      a = Math.atan2(-x, -z) - k.yaw;
    k.x = d < 6 ? Math.sin(t * 2) : -Math.sin(a);
    k.z = d < 6 ? 0 : -Math.cos(a);
    k.jump =
      this.tick % 103 === 0 ||
      (Math.abs(p.z) > 5 && Math.abs(p.z) < 9 && p.x * p.z < 0);
  }
  shoot(p: Player) {
    const g = guns[p.slot];
    const previous = this.bursts.get(p.id);
    // Eight shots reach maximum bloom; pauses recover one step per four ticks.
    const heat =
      previous?.slot === p.slot
        ? Math.max(
            0,
            previous.heat -
              Math.max(0, this.tick - previous.tick - g.interval - 1) / 4,
          )
        : 0;
    const speed = Math.min(1, Math.hypot(p.vx, p.vz) / 7);
    const spread = g.spread + heat * g.bloom + speed * g.moveSpread;
    this.bursts.set(p.id, {
      slot: p.slot,
      tick: this.tick,
      heat: Math.min(8, heat + 1),
    });
    p.ammo[p.slot]--;
    p.next = this.tick + g.interval;
    const o = { x: p.x, y: p.y + eyeHeight(p), z: p.z };
    const hits = new Map<Player, number>();
    const event: Shot = {
      id: p.id,
      slot: p.slot,
      from: [p.x, o.y, p.z],
      to: [],
      hits: [],
    };
    const sy = Math.sin(p.yaw),
      cy = Math.cos(p.yaw),
      sp = Math.sin(p.pitch),
      cp = Math.cos(p.pitch);
    for (let i = 0; i < g.count; i++) {
      // Sample a disk in the view plane. Spread is its radius at unit distance.
      const angle = Math.random() * 2 * Math.PI,
        radius = Math.sqrt(Math.random()) * spread,
        right = radius * Math.cos(angle),
        up = radius * Math.sin(angle),
        forward = cp - up * sp,
        length = Math.sqrt(1 + radius * radius),
        dir = {
          x: (right * cy - sy * forward) / length,
          y: (sp + up * cp) / length,
          z: (-right * sy - cy * forward) / length,
        };
      const ray = new R.Ray(o, dir);
      const surface = this.arena.world.castRayAndGetNormal(
        ray,
        g.range,
        true,
        R.QueryFilterFlags.EXCLUDE_SENSORS,
      );
      let limit = surface?.timeOfImpact ?? g.range;
      let victim: Player | undefined;
      let multiplier = 1;
      for (const q of this.players) {
        if (q.team === p.team || q.dead) continue;
        const lag = this.lag.get(p.id) ?? 0;
        const past = lag ? (this.history.get(q.id)?.at(-1 - lag) ?? q) : q;
        const sin = Math.sin(past.yaw),
          cos = Math.cos(past.yaw),
          // Transform the ray into the unscaled character space.
          dy = dir.y / past.stance,
          lengthSq = 1 + dy * dy - dir.y * dir.y;
        for (const [side, height, front, r, region] of hitZones) {
          const x = past.x + side * cos - front * sin - o.x,
            y = (past.y - o.y) / past.stance + height,
            z = past.z - side * sin - front * cos - o.z,
            t = x * dir.x + y * dy + z * dir.z,
            disc = lengthSq * (r * r - x * x - y * y - z * z) + t * t;
          if (disc < 0 || t <= 0) continue;
          const distance = (t - Math.sqrt(disc)) / lengthSq;
          if (distance < limit) {
            limit = Math.max(0.001, distance);
            victim = q;
            multiplier = damageScale[region];
          }
        }
      }
      const e = ray.pointAt(limit),
        impact = [e.x, e.y, e.z];
      if (i === 0) event.to = impact;
      else (event.extraImpacts ??= []).push(impact);
      if (!victim && surface && surface.timeOfImpact > 0)
        (event.surfaceImpacts ??= []).push({
          position: impact,
          normal: [surface.normal.x, surface.normal.y, surface.normal.z],
        });
      if (victim)
        hits.set(
          victim,
          (hits.get(victim) || 0) +
            (g.id === "m416"
              ? Math.hypot(victim.x - p.x, victim.z - p.z) <= m4CloseRange
                ? 120
                : g.damage
              : g.id === "ak47" && multiplier === damageScale.head
                ? 120
                : Math.round(g.damage * multiplier)),
        );
    }
    for (const [q, dmg] of hits) {
      const soak = Math.min(dmg, q.armor);
      q.armor -= soak;
      q.hp = Math.max(0, q.hp - dmg + soak);
      const contributors = this.assist.get(q.id) || new Map<string, number>();
      contributors.set(p.id, this.tick);
      this.assist.set(q.id, contributors);
      if (!q.hp) {
        q.dead = this.tick + 180;
        q.d++;
        p.k++;
        this.scores[p.team]++;
        for (const u of this.players)
          if (u !== p && this.tick - (contributors.get(u.id) ?? -999) < 300)
            u.a++;
        contributors.clear();
      }
      event.hits.push([q.id, dmg, !q.hp]);
    }
    this.events.push(event);
  }
}

export function solo(range = false, map: MapId = "town") {
  const m = new Match(map);
  m.add(fresh("me", "玩家", 0, 0, false, map));
  if (range) {
    if (map === "ship") Object.assign(m.players[0], { x: -7, y: 0.04, z: 32 });
    for (const [i, x] of [0, -1.68, 2].entries()) {
      const target = m.add(fresh("t" + i, "练习靶 " + (i + 1), 1, i, true));
      Object.assign(target, {
        target: true,
        x,
        z: (map === "ship" ? [17, 19, 14] : [8, 10, 5])[i],
      });
      if (map === "ship")
        Object.assign(target, { x: -7 + x, y: 0.04, z: [27, 25, 24][i] });
    }
  } else {
    for (const [i, name] of [
      "蜜桃",
      "薄荷",
      "星糖",
      "布丁",
      "泡泡",
    ].entries()) {
      const team = i < 2 ? 0 : 1;
      m.add(fresh("b" + i, name, team, team ? i - 2 : i + 1, true, map));
    }
  }
  return m;
}
