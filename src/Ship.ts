import { useEffect, useMemo } from "react";
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { cargo, maps } from "../shared/maps";

// Code-built geometry keeps the map reproducible and its collision boxes exact.
export function useShip() {
  const ship = useMemo(() => {
    const root = new T.Group();
    root.name = "ocean-freighter";
    const batches = new Map<string, T.BufferGeometry[]>();
    const box = (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      color: string,
    ) => {
      const geometry = new T.BoxGeometry(w, h, d).translate(x, y, z);
      if (!batches.has(color)) batches.set(color, []);
      batches.get(color)!.push(geometry);
    };
    const label = (
      text: string,
      x: number,
      y: number,
      z: number,
      width: number,
      rotation = 0,
      color = "#f2e8cc",
    ) => {
      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 128;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = color;
      ctx.font = "bold 65px Arial";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, 256, 64, 490);
      const texture = new T.CanvasTexture(canvas);
      texture.colorSpace = T.SRGBColorSpace;
      const mesh = new T.Mesh(
        new T.PlaneGeometry(width, width / 4),
        new T.MeshBasicMaterial({
          map: texture,
          transparent: true,
          depthWrite: false,
        }),
      );
      mesh.position.set(x, y, z);
      mesh.rotation.y = rotation;
      root.add(mesh);
    };
    const steel = "#394f59",
      trim = "#d3bf87",
      deck = "#718387";
    box(0, -0.5, 0, 40, 1, 56, deck);
    box(0, -2.2, 0, 41, 3.4, 58, "#263e50");
    box(0, -1.25, 0, 41.15, 0.24, 58.15, "#c7805a");
    // Sea and distant silhouettes sit outside the playable deck.
    box(0, -4.1, 0, 800, 0.2, 800, "#38899c");
    for (let i = 0; i < 34; i++) {
      const x = (i % 2 ? 1 : -1) * (25 + ((i * 17) % 110));
      box(
        x,
        -3.98,
        ((i * 29) % 220) - 110,
        3 + (i % 8),
        0.025,
        0.12,
        "#72b8c1",
      );
    }
    for (const sign of [-1, 1]) {
      box(19.5 * sign, 1.2, 0, 1, 2.4, 56, steel);
      box(19.5 * sign, 2.43, 0, 1.12, 0.12, 56, trim);
      for (let z = -26; z <= 26; z += 3)
        box(18.96 * sign, 1.1, z, 0.12, 2.2, 0.16, "#57727c");
      box(0, 2.5, 27.5 * sign, 40, 5, 1, "#d2d1ba");
      box(0, 5.1, 27.5 * sign, 40.6, 0.2, 1.5, steel);
      box(0, 6.7, 29.2 * sign, 15, 3, 3, "#d9d9c8");
      for (const x of [-5, -2.5, 0, 2.5, 5])
        box(x, 7, 27.66 * sign, 1.9, 1, 0.1, "#346073");
      box(7 * sign, 8, 30 * sign, 1.5, 7, 1.5, steel);
      box(7 * sign, 11.5, 30 * sign, 2, 0.4, 2, trim);
      const team = sign > 0 ? "#3689b9" : "#b75748";
      for (const x of [-13, 13]) {
        box(x, 1.7, 19 * sign, 12, 3.4, 1, steel);
        box(x, 3.43, 19 * sign, 12, 0.06, 1.05, trim);
        box(x, 1.75, 19 * sign - sign * 0.51, 10.8, 0.24, 0.03, team);
      }
      box(0, 0.012, 23 * sign, 12, 0.024, 4.4, team);
      label(
        sign > 0 ? "01 / BLUE" : "02 / RED",
        0,
        3,
        26.98 * sign,
        7,
        sign > 0 ? Math.PI : 0,
        team,
      );
      label("OCEAN FREIGHT", 0, 5.8, 27.64 * sign, 9, sign > 0 ? Math.PI : 0);
      // Painted outer lanes, with a hazard border around the raised route.
      box(17.5 * sign, 0.014, 0, 0.1, 0.028, 36, trim);
      for (let z = -16; z <= 16; z += 3)
        box(3.5 * sign, 0.013, z, 0.12, 0.026, 1.2, trim);
      // Distant port gantry, outside the arena.
      for (const x of [47, 62]) box(x * sign, 5, -40, 0.8, 18, 0.8, steel);
      box(54.5 * sign, 14, -40, 27, 1, 1, "#bc9560");
      box(60 * sign, 7, -40, 0.08, 14, 0.08, steel);
    }
    for (const {
      block: [x, z, w, d, h, base],
      color,
      label: text,
    } of cargo) {
      const middle = base + h / 2;
      box(x, middle, z, w, h, d, color);
      const edge = new T.Color(color).multiplyScalar(0.7).getStyle();
      for (const side of [-1, 1]) {
        for (let zz = z - d / 2 + 0.25; zz < z + d / 2; zz += 0.32)
          box(
            x + side * (w / 2 + 0.026),
            middle,
            zz,
            0.052,
            h - 0.22,
            0.065,
            edge,
          );
        for (const yy of [base + 0.1, base + h - 0.1]) {
          box(x, yy, z + (side * d) / 2, w + 0.1, 0.12, 0.12, edge);
          box(x + (side * w) / 2, yy, z, 0.12, 0.12, d, edge);
        }
        box(x, middle, z + side * (d / 2 + 0.03), 0.065, h - 0.1, 0.06, edge);
        for (const xx of [-w * 0.3, w * 0.3])
          box(
            x + xx,
            middle,
            z + side * (d / 2 + 0.06),
            0.055,
            h * 0.8,
            0.065,
            trim,
          );
        label(
          text,
          x + side * (w / 2 + 0.062),
          middle + 0.2,
          z,
          Math.min(d * 0.68, 4),
          (side * Math.PI) / 2,
        );
      }
      // Thin roof ribs leave the walking surface flat.
      for (let zz = z - d / 2 + 0.3; zz < z + d / 2; zz += 0.5)
        box(x, base + h + 0.006, zz, w - 0.2, 0.012, 0.06, edge);
    }
    // Every remaining solid uses the same shared block dimensions as Rapier.
    for (const [x, z, w, d, h, y] of maps.ship.blocks.slice(8 + cargo.length)) {
      box(x, y + h / 2, z, w, h, d, w < 3 && d > 1 ? "#a58a59" : steel);
      box(x, y + h + 0.008, z, w, 0.016, Math.min(d, 0.055), trim);
    }
    for (const [color, geometries] of batches) {
      const mesh = new T.Mesh(
        mergeGeometries(geometries),
        new T.MeshToonMaterial({ color }),
      );
      mesh.castShadow = mesh.receiveShadow = true;
      root.add(mesh);
      geometries.forEach((g) => g.dispose());
    }
    root.updateMatrixWorld(true);
    return root;
  }, []);
  useEffect(
    () => () =>
      ship.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          const material = o.material as T.MeshBasicMaterial;
          material.map?.dispose();
          material.dispose();
        }
      }),
    [ship],
  );
  return ship;
}
