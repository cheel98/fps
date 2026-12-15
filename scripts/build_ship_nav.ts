import { writeFileSync } from "node:fs";
import R from "@dimforge/rapier3d-compat";
import { Arena, ready } from "../shared/motion";
await ready;
const arena = new Arena("ship"),
  step = 0.65,
  minX = -17,
  minZ = -48,
  width = 54,
  depth = 149;
const heights: (number | null)[] = [],
  flags = R.QueryFilterFlags.EXCLUDE_SENSORS;
const rotation = { x: 0, y: 0, z: 0, w: 1 },
  shape = new R.Capsule(0.52, 0.35);
for (let iz = 0; iz < depth; iz++)
  for (let ix = 0; ix < width; ix++) {
    const x = minX + ix * step,
      z = minZ + iz * step;
    const hit = arena.world.castRay(
      new R.Ray({ x, y: 0.65, z }, { x: 0, y: -1, z: 0 }),
      1.2,
      true,
      flags,
    );
    let height: number | null = null;
    if (hit && hit.timeOfImpact > 0) {
      let y = 0.65 - hit.timeOfImpact;
      let blocked = false;
      for (const [dx, dz] of [
        [0.3, 0],
        [-0.3, 0],
        [0, 0.3],
        [0, -0.3],
      ]) {
        const support = arena.world.castRay(
          new R.Ray({ x: x + dx, y: 0.65, z: z + dz }, { x: 0, y: -1, z: 0 }),
          1.2,
          true,
          flags,
        );
        if (
          support &&
          support.timeOfImpact > 0 &&
          0.65 - support.timeOfImpact - y < 0.24
        )
          y = Math.max(y, 0.65 - support.timeOfImpact);
      }
      arena.world.intersectionsWithShape(
        { x, y: y + 0.89, z },
        rotation,
        shape,
        () => {
          blocked = true;
          return false;
        },
        flags,
      );
      if (!blocked) height = Math.round(y * 1000) / 1000;
    }
    heights.push(height);
  }
const links: number[][] = heights.map(() => []);
for (let i = 0; i < heights.length; i++) {
  if (heights[i] === null) continue;
  const ix = i % width,
    iz = Math.floor(i / width),
    x = minX + ix * step,
    z = minZ + iz * step;
  for (const [dx, dz] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const nx = ix + dx,
      nz = iz + dz,
      n = nz * width + nx;
    if (
      nx < 0 ||
      nx >= width ||
      nz < 0 ||
      nz >= depth ||
      heights[n] === null ||
      Math.abs(heights[n]! - heights[i]!) > 0.24
    )
      continue;
    const hit = arena.world.castShape(
      { x, y: Math.max(heights[i]!, heights[n]!) + 0.89, z },
      rotation,
      { x: dx * step, y: 0, z: dz * step },
      shape,
      0.01,
      1,
      true,
      flags,
    );
    if (!hit) links[i].push(n);
  }
}
writeFileSync(
  "shared/transport-nav.json",
  JSON.stringify({ step, minX, minZ, width, depth, heights, links }),
);
console.log("Walkable cells", heights.filter((h) => h !== null).length);
arena.world.free();
