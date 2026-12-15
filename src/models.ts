import { headScale } from "../shared/match";
import { useGLTF } from "@react-three/drei";
import { useMemo } from "react";
import * as T from "three";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
const templates = new WeakMap<T.Object3D, T.Group>();
function bake(scene: T.Object3D) {
  const existing = templates.get(scene);
  if (existing) return existing;
  const root = new T.Group(),
    plain: T.BufferGeometry[] = [],
    repeated = new Map<string, T.Mesh[]>();
  scene.updateMatrixWorld(true);
  scene.traverse((m) => {
    if (!(m instanceof T.Mesh)) return;
    const key = m.geometry.uuid + ":" + m.material.uuid;
    if (!repeated.has(key)) repeated.set(key, []);
    repeated.get(key)!.push(m);
  });
  for (const group of repeated.values()) {
    const first = group[0],
      color = (first.material as T.MeshStandardMaterial).color;
    if (group.length >= 12) {
      const mesh = new T.InstancedMesh(
        first.geometry,
        new T.MeshToonMaterial({ color }),
        group.length,
      );
      group.forEach((m, i) => mesh.setMatrixAt(i, m.matrixWorld));
      mesh.castShadow = mesh.receiveShadow = true;
      root.add(mesh);
      continue;
    }
    for (const m of group) {
      const g = m.geometry.clone().applyMatrix4(m.matrixWorld),
        colors = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
      g.setAttribute("color", new T.BufferAttribute(colors, 3));
      plain.push(g);
    }
  }
  if (plain.length) {
    const m = new T.Mesh(
      mergeGeometries(plain),
      new T.MeshToonMaterial({ vertexColors: true }),
    );
    m.castShadow = m.receiveShadow = true;
    root.add(m);
    plain.forEach((g) => g.dispose());
  }
  templates.set(scene, root);
  return root;
}
export function useModel(id: string) {
  const { scene } = useGLTF(`/assets/${id}.glb`);
  return useMemo(() => bake(scene).clone(), [scene]);
}
export function useCourier() {
  const { scene, animations } = useGLTF("/assets/mochi.glb");
  return useMemo(() => {
    const model = clone(scene),
      head = model.getObjectByName("head")!,
      mixer = new T.AnimationMixer(model),
      colors: [T.MeshToonMaterial, T.Color, T.Color][] = [];
    model.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      const { name, color } = o.material;
      o.material = new T.MeshToonMaterial({ color });
      o.castShadow = o.receiveShadow = true;
      if (name === "2460ee" || name === "37ceff")
        colors.push([
          o.material,
          color,
          new T.Color(name === "2460ee" ? "#ff2452" : "#ff8752"),
        ]);
    });
    let active: T.AnimationAction | undefined;
    function animate(clip: string, delta: number, team = 0) {
      for (const [mat, blue, red] of colors) mat.color.copy(team ? red : blue);
      const next = mixer.clipAction(
        T.AnimationClip.findByName(animations, clip)!,
      );
      if (next !== active) {
        active?.fadeOut(0.085);
        next.reset().fadeIn(0.085).play();
        active = next;
      }
      mixer.update(delta);
      // Every clip keys the head scale, so apply the proportion after mixing.
      head.scale.setScalar(headScale);
    }
    return { model, animate };
  }, [scene, animations]);
}
