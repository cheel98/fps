import town from "./map.json";
import ship from "./transport-ship.json";

export type Block = [
  x: number,
  z: number,
  width: number,
  depth: number,
  height: number,
  base: number,
];
export type MapId = "town" | "ship";
export const shipHulls = ship.hulls;
export const maps = {
  town: {
    name: "糖果小镇",
    description: "缤纷街区 · 广场交火",
    blocks: town as Block[],
    floor: [0, 0, 46, 48, 1, -1] as Block,
    radar: "-23 -24 46 48",
    spawnZ: 14,
  },
  ship: {
    name: "运输船",
    description: "CF 社区移植 · 原始模型与贴图",
    blocks: ship.radar as Block[],
    floor: [0, 0, 40, 100, 1, -1] as Block,
    radar: "-20 -53 40 106",
    spawnZ: 40.4637,
  },
};
export const isMapId = (value: unknown): value is MapId =>
  value === "town" || value === "ship";
export const spawnPoint = (map: MapId, team: number, index: number) =>
  map === "ship"
    ? { ...ship.spawns[team][index] }
    : { x: [0, 4, -4, 12, -12][index], y: 0.02, z: (team ? -1 : 1) * 14 };
