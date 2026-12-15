import test from "node:test";
import assert from "node:assert/strict";
import { Match, fresh, guns, m4CloseRange } from "../shared/match";
import { ready } from "../shared/motion";
await ready;

test("AK and M4 bloom grows during bursts, penalizes movement, and recovers", (t) => {
  t.mock.method(Math, "random", () => 0.25);
  const cones: number[][] = [];
  for (const slot of [0, 1]) {
    const m = new Match();
    try {
      const p = m.add(fresh("p", "One", 0));
      Object.assign(p, { y: 100, slot });
      function fire() {
        m.shoot(p);
        const { from, to } = m.events.at(-1)!;
        // A fixed disk sample has half the cone radius, and points upward.
        return (
          (2 * Math.hypot(to[0] - from[0], to[1] - from[1])) / (from[2] - to[2])
        );
      }
      const first = fire();
      const sequence = [first];
      for (let i = 0; i < 10; i++) {
        m.tick += guns[slot].interval;
        sequence.push(fire());
      }
      assert.ok(sequence[1] > first);
      assert.ok(sequence[7] > sequence[1]);
      assert.ok(Math.abs(sequence[8] - sequence[10]) < 1e-9);
      p.vx = 7;
      m.tick += guns[slot].interval;
      const moving = fire();
      assert.ok(moving > sequence[10]);
      p.vx = 0;
      m.tick += 60;
      assert.ok(Math.abs(fire() - first) < 1e-9);
      p.vx = 7;
      m.tick += 60;
      const walkingFirst = fire();
      assert.ok(walkingFirst > first);
      cones.push([...sequence, moving, walkingFirst]);
    } finally {
      m.arena.world.free();
    }
  }
  cones[0].forEach((ak, i) => assert.ok(ak > cones[1][i]));
});

test("AK headshots kill through full armor; M4 kills within 10m and deals exactly 80 beyond", (t) => {
  t.mock.method(Math, "random", () => 0);
  for (const slot of [0, 1]) {
    for (const distance of [2, m4CloseRange, m4CloseRange + 0.01, 35]) {
      for (const [height, x, region] of [
        [1.49, 0, "head"],
        [0.91, 0, "torso"],
        [0.16, 0.16, "limb"],
      ] as const) {
        const m = new Match();
        try {
          const p = m.add(fresh("p", "One", 0));
          const q = m.add(fresh("q", "Two", 1));
          const z = Math.sqrt(distance * distance - x * x);
          Object.assign(p, { x, y: 100, z, slot });
          Object.assign(q, { x: 0, y: 100, z: 0 });
          p.pitch = Math.atan2(height - 1.47, z);
          const expected =
            slot === 1
              ? distance <= m4CloseRange
                ? 120
                : 80
              : region === "head"
                ? 120
                : region === "torso"
                  ? 22
                  : 15;
          m.shoot(p);
          assert.equal(
            m.events[0].hits[0]?.[1],
            expected,
            `${guns[slot].id} ${distance}m ${region}`,
          );
          assert.equal(q.armor, Math.max(0, 20 - expected));
          assert.equal(q.hp + q.armor, 120 - expected);
          assert.equal(q.d, expected === 120 ? 1 : 0);
          assert.equal(m.scores[0], q.d);
          assert.equal(m.events[0].extraImpacts, undefined);
        } finally {
          m.arena.world.free();
        }
      }
    }
  }
});
