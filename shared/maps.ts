import town from "./map.json";

// Physics, radar and the procedural ship renderer share these dimensions.
export type Block = [
  x: number,
  z: number,
  width: number,
  depth: number,
  height: number,
  base: number,
];
export type MapId = "town" | "ship";
export type Cargo = { block: Block; color: string; label: string };
export const cargo: Cargo[] = [];
for (const sign of [-1, 1]) {
  for (const x of [-8, 8])
    cargo.push({
      block: [x * sign, 12 * sign, 5, 8, 2.8, 0],
      color: x < 0 ? "#bd6245" : "#41858b",
      label: "OCEAN / 24",
    });
  cargo.push({
    block: [8 * sign, 12 * sign, 5, 8, 2.6, 2.8],
    color: "#cfaa58",
    label: "TS SHIPPING",
  });
  cargo.push({
    block: [7 * sign, 0, 5, 7, 2.8, 0],
    color: "#527895",
    label: "CARGO / 08",
  });
  cargo.push({
    block: [14 * sign, 0, 4, 12, 2.6, 0],
    color: "#657965",
    label: "DECK / 02",
  });
}
export const shipBlocks: Block[] = [
  [-19.5, 0, 1, 56, 2.4, 0],
  [19.5, 0, 1, 56, 2.4, 0],
  [0, -27.5, 40, 1, 5, 0],
  [0, 27.5, 40, 1, 5, 0],
  // End bulkheads protect both spawn bays from the long outer lanes.
  [-13, -19, 12, 1, 3.4, 0],
  [13, 19, 12, 1, 3.4, 0],
  [-13, 19, 12, 1, 3.4, 0],
  [13, -19, 12, 1, 3.4, 0],
  ...cargo.map((c) => c.block),
  [0, 0, 2.4, 3.2, 1.05, 0],
  [-3, -18, 1.6, 1.6, 1.1, 0],
  [3, 18, 1.6, 1.6, 1.1, 0],
];
for (const sign of [-1, 1])
  for (let i = 0; i < 13; i++)
    shipBlocks.push([
      14 * sign,
      (11 - i * 0.4) * sign,
      2.6,
      0.4,
      (i + 1) * 0.2,
      0,
    ]);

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
    name: "远洋货轮",
    description: "集装箱甲板 · 三路交火 · 侧翼高台",
    blocks: shipBlocks,
    floor: [0, 0, 40, 56, 1, -1] as Block,
    radar: "-21 -29 42 58",
    spawnZ: 23,
  },
};
export const isMapId = (value: unknown): value is MapId =>
  value === "town" || value === "ship";
export const spawnPoint = (map: MapId, team: number, index: number) => ({
  x: [0, 4, -4, 12, -12][index],
  z: (team ? -1 : 1) * maps[map].spawnZ,
});
