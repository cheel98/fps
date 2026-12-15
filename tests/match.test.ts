import test from "node:test";
import assert from "node:assert/strict";
import { Match, fresh, duration, guns, m4CloseRange } from "../shared/match";
import { ready } from "../shared/motion";
await ready;
function setup() {
  const m = new Match(),
    p = m.add(fresh("p", "One", 0)),
    q = m.add(fresh("q", "Two", 1)),
    k = m.keys.get("p")!;
  return {
    m,
    p,
    q,
    k,
    step: (n: number) => {
      for (let i = 0; i < n; i++) m.step();
    },
  };
}
test("遮挡、弹药、换弹、击杀、三秒复活与结算", (t) => {
  t.mock.method(Math, "random", () => 0);
  const { m, p, q, k, step } = setup();
  k.fire = true;
  step(10);
  assert.equal(q.hp, 100);
  assert.equal(p.ammo[0], 28);
  k.load = true;
  k.fire = false;
  step(85);
  assert.equal(p.ammo[0], 30);
  assert.equal(p.reserve[0], 148);
  k.load = false;
  q.z = 8;
  k.fire = true;
  step(31);
  assert.equal(q.d, 1);
  assert.equal(m.scores[0], 1);
  k.fire = false;
  step(180);
  assert.equal(q.hp, 100);
  m.tick = duration - 1;
  step(30);
  assert.equal(m.tick, duration);
});
test("下蹲时减速并保持脚底着地，松开恢复站姿", () => {
  const { p, q, k, step } = setup();
  step(5);
  const floor = p.y;
  k.crouch = k.sprint = true;
  k.x = 1;
  step(1);
  assert.ok(p.stance < 1 && p.stance > 0.68);
  step(20);
  assert.equal(p.stance, 0.68);
  assert.equal(q.stance, 1);
  assert.ok(p.ground && Math.abs(p.y - floor) < 0.01 && p.vx < 3);
  k.crouch = false;
  step(10);
  assert.equal(p.stance, 1);
  assert.ok(p.ground && p.vx > 7);
});
test("跳跃、落地、墙壁与冲刺", () => {
  const { p, step, k } = setup();
  k.jump = true;
  step(15);
  assert.ok(p.y > 1);
  k.jump = false;
  k.sprint = true;
  k.z = 1;
  step(130);
  assert.ok(p.z < 18.3 && p.z > 18 && p.ground);
});
test("M4 与 AWM 近距离单发击杀", (t) => {
  t.mock.method(Math, "random", () => 0);
  for (const slot of [1, 2]) {
    const { k, q, step } = setup();
    q.z = 12;
    k.pitch = Math.atan2(1.49 - 1.47, 2);
    k.slot = slot;
    k.fire = true;
    step(1);
    assert.equal(q.d, 1);
  }
});
import { solo } from "../shared/match";
test("整局 3v3，包括 Bot 交火和比分守恒", () => {
  const m = solo();
  for (let i = 0; i < duration; i++) {
    m.step();
    m.events.length = 0;
  }
  console.log(
    m.scores,
    m.players.map((p) => [p.name, p.k, p.d, Math.round(p.x), Math.round(p.z)]),
  );
  assert.ok(m.scores.every((n) => n > 0));
  assert.equal(
    m.players.reduce((s, p) => s + p.d, 0),
    m.scores[0] + m.scores[1],
  );
});

test("spread varies impacts within each configured cone", () => {
  for (const [slot, gun] of guns.entries()) {
    const { m, k, step } = setup();
    k.slot = slot;
    k.fire = true;
    step(gun.interval + 1);
    assert.equal(m.events.length, 2);
    assert.notDeepEqual(m.events[0].to, m.events[1].to);
    for (const [shot, { from, to, extraImpacts }] of m.events.entries()) {
      const points = [to, ...(extraImpacts ?? [])];
      assert.equal(new Set(points.map((p) => p.join())).size, gun.count);
      for (const [x, y, z] of points) {
        const offset = Math.hypot(x - from[0], y - from[1]);
        assert.ok(
          offset <= (from[2] - z) * (gun.spread + shot * gun.bloom) + 1e-6,
        );
      }
    }
  }
});

test("regional damage follows the nearest body part and facing", (t) => {
  t.mock.method(Math, "random", () => 0);
  for (const [x, height, yaw, damage] of [
    [0, 1.49, 0, 120],
    [0, 0.91, 0, 22],
    [0.28, 1.04, 0, 15],
    [0.16, 0.16, 0, 15],
    [-0.47, 1.12, Math.PI / 2, 15],
    [0, 1.75, 0, 0],
  ]) {
    const { m, p, q } = setup();
    q.z = 8;
    q.yaw = yaw;
    p.x = x;
    p.pitch = Math.atan2(height - 1.47, p.z - q.z);
    m.shoot(p);
    assert.equal(
      m.events[0].hits[0]?.[1] ?? 0,
      damage,
      `x=${x}, y=${height}, yaw=${yaw}`,
    );
    assert.equal(q.hp + q.armor, 120 - damage);
  }
});

test("surface marks distinguish walls, players, misses and every pellet", (t) => {
  t.mock.method(Math, "random", () => 0);
  const { m, p, q } = setup();
  m.shoot(p);
  const wall = m.events.at(-1)!;
  assert.equal(wall.surfaceImpacts?.length, 1);
  assert.deepEqual(wall.surfaceImpacts[0].position, wall.to);
  assert.ok(Math.abs(Math.hypot(...wall.surfaceImpacts[0].normal) - 1) < 1e-6);
  q.z = 12;
  m.shoot(p);
  assert.equal(m.events.at(-1)!.hits.length, 1);
  assert.equal(m.events.at(-1)!.surfaceImpacts, undefined);
  p.pitch = Math.PI / 2;
  m.shoot(p);
  assert.equal(m.events.at(-1)!.surfaceImpacts, undefined);
  p.pitch = -Math.PI / 4;
  p.slot = 1;
  m.shoot(p);
  assert.equal(m.events.at(-1)!.surfaceImpacts?.length, guns[1].count);
  m.arena.world.free();
});
