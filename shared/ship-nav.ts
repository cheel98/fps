import nav from "./transport-nav.json";
export function nearestShipCell(x: number, z: number) {
  const ix = Math.round((x - nav.minX) / nav.step),
    iz = Math.round((z - nav.minZ) / nav.step);
  let best = -1,
    distance = Infinity;
  for (let dz = -5; dz <= 5; dz++)
    for (let dx = -5; dx <= 5; dx++) {
      const xx = ix + dx,
        zz = iz + dz,
        i = zz * nav.width + xx;
      if (
        xx < 0 ||
        xx >= nav.width ||
        zz < 0 ||
        zz >= nav.depth ||
        nav.heights[i] === null ||
        !nav.links[i].length
      )
        continue;
      const d =
        (nav.minX + xx * nav.step - x) ** 2 +
        (nav.minZ + zz * nav.step - z) ** 2;
      if (d < distance) {
        best = i;
        distance = d;
      }
    }
  return best;
}
export function shipPath(x: number, z: number, tx: number, tz: number) {
  const start = nearestShipCell(x, z),
    end = nearestShipCell(tx, tz);
  if (start < 0 || end < 0) return [];
  const parent = new Int32Array(nav.heights.length).fill(-1),
    queue = [start];
  parent[start] = start;
  for (let i = 0; i < queue.length && parent[end] < 0; i++)
    for (const n of nav.links[queue[i]]) {
      if (parent[n] >= 0) continue;
      parent[n] = queue[i];
      queue.push(n);
    }
  if (parent[end] < 0) return [];
  const result: { x: number; z: number }[] = [];
  for (let i = end; i !== start; i = parent[i])
    result.push({
      x: nav.minX + (i % nav.width) * nav.step,
      z: nav.minZ + Math.floor(i / nav.width) * nav.step,
    });
  return result.reverse();
}
