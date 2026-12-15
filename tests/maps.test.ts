import test from "node:test";
import assert from "node:assert/strict";
import { Arena, body, controls, ready } from "../shared/motion";
import { maps, spawnPoint } from "../shared/maps";
import { fresh, solo } from "../shared/match";
import R from "@dimforge/rapier3d-compat";
import { shipPath } from "../shared/ship-nav";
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

test("ship: all source spawn positions connect through the real doorways", () => {
  const arena = new Arena("ship");
  try {
    for (const team of [0, 1])
      for (let index = 0; index < 5; index++) {
        const p = spawnPoint("ship", team, index),
          q = spawnPoint("ship", 1 - team, 0);
        assert.ok(
          shipPath(p.x, p.z, q.x, q.z).length > 50,
          `team ${team}, spawn ${index}`,
        );
      }
  } finally {
    arena.world.free();
  }
});

test("ship: containers block bullets and outer walls contain players", () => {
  const arena = new Arena("ship");
  try {
    const hit = arena.world.castRay(
      new R.Ray({ x: 6.6363, y: 1.5, z: 40.4637 }, { x: 0, y: 0, z: -1 }),
      40,
      true,
      R.QueryFilterFlags.EXCLUDE_SENSORS,
    );
    assert.ok(
      hit && Math.abs(hit.timeOfImpact - 5.32995) < 0.02,
      String(hit?.timeOfImpact),
    );
    const p = body(9, 0),
      k = controls();
    k.x = 1;
    for (let t = 0; t < 100; t++) arena.move(p, k);
    assert.ok(p.x < 12 && p.x > 9 && p.ground);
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
      assert.ok(Math.abs(p.x) < 17 && Math.abs(p.z) < 48 && p.y >= -3);
    assert.equal(m.map, "ship");
  } finally {
    m.arena.world.free();
  }
});
