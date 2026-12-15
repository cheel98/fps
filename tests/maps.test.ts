import test from "node:test";
import assert from "node:assert/strict";
import { Arena, body, controls, ready } from "../shared/motion";
import { maps, spawnPoint } from "../shared/maps";
import { fresh, solo } from "../shared/match";
import R from "@dimforge/rapier3d-compat";
await ready;

test("ship: all ten spawn points are clear and stay on the deck", () => {
  const arena = new Arena("ship");
  try {
    for (const team of [0, 1])
      for (let i = 0; i < 5; i++) {
        const p = fresh("p", "player", team, i, false, "ship");
        const spawn = spawnPoint("ship", team, i);
        for (let t = 0; t < 15; t++) arena.move(p, controls());
        assert.ok(p.ground && Math.abs(p.y) < 0.05);
        assert.ok(
          Math.abs(p.x - spawn.x) < 0.05 && Math.abs(p.z - spawn.z) < 0.05,
        );
      }
  } finally {
    arena.world.free();
  }
});

test("ship: both stairways reach the raised container route without jumping", () => {
  const arena = new Arena("ship");
  try {
    for (const sign of [-1, 1]) {
      const p = body(14 * sign, 12 * sign),
        k = controls();
      k.z = -sign;
      for (let t = 0; t < 110; t++) arena.move(p, k);
      assert.ok(p.y > 2.55 && p.y < 2.65, JSON.stringify(p));
      assert.ok(Math.abs(p.z) < 6, JSON.stringify(p));
    }
  } finally {
    arena.world.free();
  }
});

test("ship: containers block bullets and outer walls contain players", () => {
  const arena = new Arena("ship");
  try {
    const hit = arena.world.castRay(
      new R.Ray({ x: 8, y: 1.5, z: 18 }, { x: 0, y: 0, z: -1 }),
      40,
      true,
      R.QueryFilterFlags.EXCLUDE_SENSORS,
    );
    assert.ok(hit && Math.abs(hit.timeOfImpact - 2) < 0.01);
    const p = body(17, 10),
      k = controls();
    k.x = 1;
    for (let t = 0; t < 100; t++) arena.move(p, k);
    assert.ok(p.x < 19 && p.x > 18 && p.ground);
    assert.notDeepEqual(maps.ship.blocks, maps.town.blocks);
  } finally {
    arena.world.free();
  }
});

test("ship: a full bot match scores and respawns on the selected map", () => {
  const m = solo(false, "ship");
  try {
    for (let t = 0; t < 18000; t++) {
      m.step();
      m.events.length = 0;
    }
    assert.ok(
      m.scores.every((score) => score > 0),
      JSON.stringify(m.scores),
    );
    assert.equal(
      m.players.reduce((sum, p) => sum + p.d, 0),
      m.scores[0] + m.scores[1],
    );
    for (const p of m.players)
      assert.ok(Math.abs(p.x) < 19 && Math.abs(p.z) < 27 && p.y >= -0.05);
    assert.equal(m.map, "ship");
  } finally {
    m.arena.world.free();
  }
});
