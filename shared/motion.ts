import R from "@dimforge/rapier3d-compat";
import { maps, shipHulls, type MapId } from "./maps";
export const ready = R.init();
export const dt = 1 / 60;
export const controls = () => ({
  x: 0,
  z: 0,
  yaw: 0,
  pitch: 0,
  jump: false,
  sprint: false,
  crouch: false,
  fire: false,
  load: false,
  slot: 0,
  zoom: false,
});
export type Keys = ReturnType<typeof controls>;
export const body = (x = 0, z = 13) => ({
  x,
  y: 0.02,
  z,
  vx: 0,
  vy: 0,
  vz: 0,
  ground: true,
  stance: 1,
});
export type Body = ReturnType<typeof body>;
export const eyeHeight = (b: Body) => 1.47 * b.stance;
export class Arena {
  world = new R.World({ x: 0, y: 0, z: 0 });
  walker = this.world.createCharacterController(0.012);
  shape = this.world.createCollider(
    R.ColliderDesc.capsule(0.52, 0.32).setSensor(true),
  );
  constructor(map: MapId = "town") {
    if (map === "ship") {
      for (const points of shipHulls) {
        const hull = R.ColliderDesc.convexHull(new Float32Array(points));
        if (!hull) throw new Error("Invalid transport ship collision hull");
        this.world.createCollider(hull);
      }
    } else
      for (const [x, z, w, d, h, y] of [...maps[map].blocks, maps[map].floor])
        this.world.createCollider(
          R.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(
            x,
            y + h / 2,
            z,
          ),
        );
    this.walker.enableAutostep(0.25, 0.25, false);
    this.walker.enableSnapToGround(0.23);
    this.world.step();
  }
  move(b: Body, k: Keys) {
    const target = k.crouch ? 0.68 : 1;
    b.stance += Math.max(-0.04, Math.min(0.04, target - b.stance));
    const halfHeight = 0.84 * b.stance;
    this.shape.setHalfHeight(halfHeight - 0.32);
    const s = Math.sin(k.yaw),
      c = Math.cos(k.yaw),
      speed =
        (k.crouch ? 2.7 : k.sprint ? 8 : 5.4) /
        Math.max(1, Math.hypot(k.x, k.z)),
      a = b.ground ? 0.26 : 0.08;
    b.vx += ((k.x * c + k.z * s) * speed - b.vx) * a;
    b.vz += ((k.z * c - k.x * s) * speed - b.vz) * a;
    b.vy = k.jump && b.ground ? 7.65 : b.vy - 19 * dt;
    this.shape.setTranslation({ x: b.x, y: b.y + halfHeight, z: b.z });
    this.walker.computeColliderMovement(
      this.shape,
      { x: b.vx * dt, y: b.vy * dt, z: b.vz * dt },
      R.QueryFilterFlags.EXCLUDE_SENSORS,
    );
    const d = this.walker.computedMovement();
    b.x += d.x;
    b.z += d.z;
    b.y += d.y;
    b.ground = this.walker.computedGrounded();
    if (b.ground && b.vy <= 0) b.vy = 0;
  }
}
