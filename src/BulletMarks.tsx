import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import {
  bulletMarks,
  bulletMarkLifetime,
  maxBulletMarks,
  match,
  ui,
} from "./game";

function impactTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const halo = ctx.createRadialGradient(64, 64, 9, 64, 64, 61);
  halo.addColorStop(0, "rgba(29, 22, 28, 0.9)");
  halo.addColorStop(0.4, "rgba(54, 38, 40, 0.65)");
  halo.addColorStop(1, "rgba(54, 38, 40, 0)");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 128, 128);
  // Uneven chipped rim and short cracks keep the mark readable on toon walls.
  ctx.beginPath();
  for (let i = 0; i < 18; i++) {
    const angle = (i / 18) * Math.PI * 2;
    const radius = 25 + Math.sin(i * 7.3) * 6;
    const x = 64 + Math.cos(angle) * radius;
    const y = 64 + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = "#89756b";
  ctx.fill();
  ctx.strokeStyle = "rgba(35, 25, 30, 0.8)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4;
    ctx.beginPath();
    ctx.moveTo(64 + Math.cos(a) * 18, 64 + Math.sin(a) * 18);
    ctx.lineTo(64 + Math.cos(a + 0.12) * 33, 64 + Math.sin(a + 0.12) * 33);
    ctx.lineTo(64 + Math.cos(a) * 46, 64 + Math.sin(a) * 46);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.ellipse(64, 63, 17, 19, -0.3, 0, Math.PI * 2);
  ctx.fillStyle = "#201b22";
  ctx.fill();
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

export function BulletMarks({ world }: { world: T.Object3D }) {
  const state = useMemo(() => {
    const texture = impactTexture();
    const geometry = new T.PlaneGeometry(0.19, 0.19);
    const material = new T.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const mesh = new T.InstancedMesh(geometry, material, maxBulletMarks);
    mesh.name = "bullet-marks";
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    return {
      mesh,
      texture,
      geometry,
      material,
      placements: new WeakMap<(typeof bulletMarks)[number], T.Matrix4 | null>(),
      ray: new T.Raycaster(),
      origin: new T.Vector3(),
      direction: new T.Vector3(),
      normal: new T.Vector3(),
      instance: new T.Matrix4(),
      normalMatrix: new T.Matrix3(),
      stamp: new T.Object3D(),
      axis: new T.Vector3(0, 0, 1),
      matrix: new T.Matrix4(),
      scale: new T.Matrix4(),
    };
  }, []);
  useEffect(
    () => () => {
      state.mesh.dispose();
      state.geometry.dispose();
      state.material.dispose();
      state.texture.dispose();
    },
    [state],
  );
  useFrame(() => {
    const { mesh, ray, origin, direction, normal, stamp, placements } = state;
    mesh.visible = ui.getState().page === "play";
    if (!mesh.visible) return;
    while (
      bulletMarks.length &&
      match.tick - bulletMarks[0].tick >= bulletMarkLifetime
    )
      bulletMarks.shift();
    let count = 0;
    for (const mark of bulletMarks) {
      let placement = placements.get(mark);
      if (placement === null) continue;
      if (!placement) {
        origin.fromArray(mark.from);
        direction.fromArray(mark.position).sub(origin);
        const distance = direction.length();
        ray.set(origin, direction.normalize());
        // Physics uses simplified boxes. Snap to the visible map surface so
        // marks follow bevels and props instead of floating above the wall.
        ray.far = distance + 0.75;
        const hit = ray.intersectObject(world, true)[0];
        if (!hit?.face) {
          placements.set(mark, null);
          continue;
        }
        normal.copy(hit.face.normal);
        state.instance.copy(hit.object.matrixWorld);
        if (
          hit.object instanceof T.InstancedMesh &&
          hit.instanceId !== undefined
        ) {
          hit.object.getMatrixAt(hit.instanceId, state.matrix);
          state.instance.multiply(state.matrix);
        }
        normal.applyNormalMatrix(
          state.normalMatrix.getNormalMatrix(state.instance),
        );
        if (normal.dot(direction) > 0) normal.negate();
        stamp.position.copy(hit.point).addScaledVector(normal, 0.003);
        stamp.quaternion.setFromUnitVectors(state.axis, normal);
        stamp.rotateZ(Math.random() * Math.PI * 2);
        stamp.scale.setScalar(0.85 + Math.random() * 0.3);
        stamp.updateMatrix();
        placement = stamp.matrix.clone();
        placements.set(mark, placement);
      }
      const remaining = bulletMarkLifetime - (match.tick - mark.tick);
      const size = Math.min(1, remaining / 120);
      state.matrix
        .copy(placement)
        .multiply(state.scale.makeScale(size, size, size));
      mesh.setMatrixAt(count++, state.matrix);
    }
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
  });
  return <primitive object={state.mesh} dispose={null} />;
}
