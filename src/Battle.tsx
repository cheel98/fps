import { createPortal, useFrame } from "@react-three/fiber";
import { useMemo, useRef, useEffect } from "react";
import * as T from "three";
import { useModel, useCourier } from "./models";
import {
  input,
  match,
  me,
  ui,
  update,
  feedback,
  effects,
  scoped,
} from "./game";
import { eyeHeight } from "../shared/motion";
import { guns } from "../shared/match";
import { BulletMarks } from "./BulletMarks";

function Actor({ index }: { index: number }) {
  const courier = useCourier(),
    weapons = [useModel("ak47"), useModel("m416"), useModel("awm")];
  const botLabel = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 48;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#211953";
    ctx.fillRect(0, 0, 128, 48);
    ctx.fillStyle = "white";
    ctx.font = "900 37px Arial";
    ctx.textAlign = "center";
    ctx.fillText("BOT", 64, 38);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    return map;
  }, []);
  useEffect(
    () => () => {
      botLabel.dispose();
      courier.model.traverse((o) => {
        if (o instanceof T.Mesh) o.material.dispose();
      });
    },
    [courier, botLabel],
  );
  const root = useRef<T.Group>(null!),
    badge = useRef<T.Group>(null!);
  useFrame(({ camera }, delta) => {
    const p = match?.players[index],
      group = root.current;
    group.visible = !!p && ui.getState().page === "play";
    if (!group.visible) return;
    const age = p.dead ? 180 - p.dead + match.tick : 0,
      fall = Math.min(1, Math.max(0, (age - 46) / 14));
    group.position.set(p.x, p.y, p.z);
    group.rotation.set(0, Math.PI + p.yaw, 0);
    group.scale.setScalar(1 - fall * 0.999);
    group.scale.y *= p.stance;
    badge.current.scale.y = 1 / p.stance;
    const moving = Math.hypot(p.vx, p.vz),
      shoot = p.next - match.tick > guns[p.slot].interval - 5;
    const clip = p.dead
      ? "Death"
      : p.reload
        ? "Reload"
        : shoot
          ? "Shoot"
          : !p.ground
            ? "Jump"
            : moving > 6
              ? "Run"
              : moving > 0.5
                ? "Walk"
                : "Idle";
    courier.animate(
      clip,
      ui.getState().locked || match.keys.size === 0 ? delta : 0,
      p.team,
    );
    weapons.forEach((gun, i) => {
      gun.visible = i === p.slot && !p.target && !p.dead;
    });
    badge.current.visible = !p.dead;
    badge.current.children[2].visible = p.bot && !p.target;
    badge.current.quaternion
      .copy(group.quaternion)
      .invert()
      .multiply(camera.quaternion);
    badge.current.children[1].scale.x = (p.hp + p.armor) / 120;
    (
      badge.current.children[1] as T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
    ).material.color.set(p.team ? "#ff305b" : "#00ccff");
  });
  return (
    <group ref={root} dispose={null}>
      <primitive object={courier.model} />
      {createPortal(
        weapons.map((w) => (
          <primitive
            key={w.uuid}
            object={w}
            position={[-0.045, 0.325, 0.31]}
            rotation={[0, -2.29, 0]}
          />
        )),
        courier.mount,
      )}
      <group ref={badge} position-y={2.19}>
        <mesh>
          <planeGeometry args={[1.1, 0.14]} />
          <meshBasicMaterial color="#20173a" />
        </mesh>
        <mesh position-z={0.01}>
          <planeGeometry args={[1, 0.08]} />
          <meshBasicMaterial />
        </mesh>
        <sprite position-y={0.22} scale={[0.66, 0.25, 1]}>
          <spriteMaterial map={botLabel} />
        </sprite>
      </group>
    </group>
  );
}
const endpoint = new T.Vector3(),
  origin = new T.Vector3();
function Bursts() {
  const spark = useModel("spark"),
    bolt = useModel("bolt");
  const pool = useMemo(
    () =>
      Array.from({ length: 90 }, () => {
        const node = new T.Group();
        node.add(spark.clone(), bolt.clone(), spark.clone());
        return node;
      }),
    [spark, bolt],
  );
  useFrame(({ camera }) => {
    pool.forEach((node, i) => {
      const e = effects[i];
      node.visible = !!e && ui.getState().page === "play";
      if (!node.visible) return;
      const age = match.tick - e.tick,
        local = e.id === me.id,
        [flash, trail, impact] = node.children;
      endpoint.fromArray(e.to);
      origin.fromArray(e.from);
      if (local && !scoped())
        origin
          .set(0.125, -0.14, -0.98)
          .applyQuaternion(camera.quaternion)
          .add(camera.position);
      else origin.y -= 0.18;
      flash.position.copy(origin);
      flash.scale.setScalar(local ? 0.56 : 1);
      flash.visible = e.flash && age < 4 && !scoped();
      trail.position.lerpVectors(origin, endpoint, Math.min(1, age / 6));
      trail.lookAt(endpoint);
      trail.scale.set(0.66, 0.66, 3);
      trail.visible = age < 6;
      impact.position.copy(endpoint);
      impact.scale.setScalar(Math.sin((age * Math.PI) / 11));
      impact.rotation.z = age * 0.19;
    });
  });
  return (
    <group dispose={null}>
      {pool.map((n) => (
        <primitive key={n.uuid} object={n} />
      ))}
    </group>
  );
}
export function Battle({ world }: { world: T.Object3D }) {
  const ak47 = useModel("ak47"),
    m416 = useModel("m416"),
    awm = useModel("awm"),
    fp = useRef<T.Group>(null!);
  useMemo(() => {
    for (const gun of [ak47, m416, awm])
      gun.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.renderOrder = 99;
          o.material = o.material.clone();
          o.onBeforeRender = (gl: T.WebGLRenderer) => gl.clearDepth();
          o.castShadow = false;
        }
      });
  }, [ak47, m416, awm]);
  useEffect(
    () => () => {
      for (const gun of [ak47, m416, awm])
        gun.traverse((o) => {
          if (o instanceof T.Mesh) o.material.dispose();
        });
    },
    [ak47, m416, awm],
  );
  useFrame(({ camera, clock }, delta) => {
    const play = ui.getState().page === "play";
    fp.current.visible = play;
    if (!play) return;
    update(delta);
    const cam = camera as T.PerspectiveCamera,
      t = clock.elapsedTime,
      age = match.tick - feedback.shot,
      gun = guns[me.slot],
      kick = gun.kick * Math.exp(-age / 4),
      load = me.reload
        ? Math.sin(((me.reload - match.tick) / gun.reload) * Math.PI)
        : 0;
    const drop = me.dead ? Math.min(1, (match.tick + 180 - me.dead) / 28) : 0;
    camera.position.set(me.x, me.y + eyeHeight(me) - drop, me.z);
    camera.rotation.set(
      input.pitch + kick * 0.14,
      input.yaw,
      drop * 0.42,
      "YXZ",
    );
    cam.fov = scoped() ? 25 : 73;
    cam.updateProjectionMatrix();
    fp.current.visible = !me.dead && !scoped();
    fp.current.position.copy(camera.position);
    fp.current.quaternion.copy(camera.quaternion);
    [ak47, m416, awm].forEach((hand, i) => {
      hand.visible = me.slot === i;
      hand.position.set(
        0.26,
        -0.265 +
          0.004 * Math.sin(t * 3) +
          Math.sin(t * 13) * Math.hypot(me.vx, me.vz) * 0.0016 -
          load * 0.14,
        -0.565 + kick,
      );
      hand.rotation.set(
        0.087 + kick * 1.65 + load * 0.48,
        0.14 + load * 0.5,
        load * -0.78,
      );
    });
    if (import.meta.env.DEV)
      Object.assign(window, {
        pose: [me.x, me.y, me.z, input.yaw],
        tick: match.tick,
      });
  });
  return (
    <>
      <group ref={fp}>
        <primitive object={ak47} />
        <primitive object={m416} />
        <primitive object={awm} />
      </group>
      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
        <Actor key={i} index={i} />
      ))}
      <Bursts />
      <BulletMarks world={world} />
    </>
  );
}
