import type { Player, Shot } from "./match";
import type { MapId } from "./maps";
export type Snapshot = {
  type: "frame";
  map: MapId;
  tick: number;
  scores: number[];
  events: Shot[];
  changes: Record<string, Partial<Player>>;
  removed: string[];
  waiting: boolean;
  round: number;
};
export type RequestMode = "create" | "join" | "quick";
export type Rank = { name: string; k: number; d: number; a: number };
