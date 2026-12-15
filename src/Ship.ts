import { useGLTF, useCubeTexture } from "@react-three/drei";
import { useMemo } from "react";
import * as T from "three";

// Keep the downloaded model's UVs and textures instead of the town's toon bake.
export function useShip() {
  const { scene } = useGLTF("/assets/transport-ship/transport-ship.glb");
  return useMemo(() => {
    const model = scene.clone(true);
    model.name = "cf-transport-ship";
    model.traverse((o) => {
      if (o instanceof T.Mesh) o.castShadow = o.receiveShadow = true;
    });
    return model;
  }, [scene]);
}

export function useShipSky() {
  return useCubeTexture(
    ["rt.jpg", "lf.jpg", "up.jpg", "dn.jpg", "ft.jpg", "bk.jpg"],
    { path: "/assets/transport-ship/" },
  );
}
