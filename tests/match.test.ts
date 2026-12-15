import test from "node:test";
import assert from "node:assert/strict";
import { Match, fresh, duration, guns } from "../shared/match";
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
test("遮挡、弹药、换弹、击杀、三秒复活与结算", () => {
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
test("近距离多弹丸、远程单发", () => {
  for (const slot of [1, 2]) {
    const { k, q, step } = setup();
    q.z = 12;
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
    for (const { from, to, extraImpacts } of m.events) {
      const points = [to, ...(extraImpacts ?? [])];
      assert.equal(new Set(points.map((p) => p.join())).size, gun.count);
      for (const [x, y, z] of points) {
        const offset = Math.hypot(x - from[0], y - from[1]);
        assert.ok(offset <= (from[2] - z) * gun.spread + 1e-6);
      }
    }
  }
});
