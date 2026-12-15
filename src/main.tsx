import { createRoot } from "react-dom/client";
import { Canvas, createPortal, useFrame } from "@react-three/fiber";
import { Suspense, useRef, useState, useEffect } from "react";
import * as T from "three";
import { useModel, useCourier } from "./models";
import { Lobby } from "./Lobby";
import { ui, lobby } from "./game";
import { useShip, useShipSky } from "./Ship";
import { Battle } from "./Battle";
import { Hud } from "./Hud";

import "@fontsource/lilita-one/latin.css";
import "./style.css";
function World({ loaded }: { loaded: () => void }) {
  const page = ui((s) => s.page);
  const selected = lobby((s) => s.map),
    active = ui((s) => s.map);
  const town = useModel("town"),
    ship = useShip(),
    sky = useShipSky(),
    isShip = (page === "home" ? selected : active) === "ship",
    map = isShip ? ship : town,
    hero = useCourier(),
    gun = useModel("ak47");
  const player = useRef<T.Group>(null!);
  useEffect(loaded, []);
  useFrame(({ camera, clock, size }, delta) => {
    const t = clock.elapsedTime,
      play = ui.getState().page === "play",
      ratio = size.width / size.height;
    player.current.visible = !play;
    if (play) return;
    hero.animate("Idle", delta);
    const d = ratio < 1 ? 4 : 2.45;
    const previewZ = isShip ? 32 : 12;
    const previewX = isShip ? -7 : 0;
    camera.position.set(previewX, 1.22, previewZ);
    camera.rotation.set(-0.13, 0.02 * Math.sin(t * 0.33), 0, "YXZ");
    player.current.position.set(
      previewX + Math.min(1.3, ratio * 0.39),
      0.04,
      previewZ - d,
    );
    player.current.rotation.y = -0.61 + 0.09 * Math.sin(t * 1.5) + turn;
    player.current.scale.y = 1 + 0.009 * Math.sin(t * 3);
    const cam = camera as T.PerspectiveCamera;
    cam.fov = 54;
    cam.updateProjectionMatrix();
  });
  return (
    <>
      {isShip ? (
        <primitive attach="background" object={sky} />
      ) : (
        <color attach="background" args={["#61ccff"]} />
      )}
      <fog
        attach="fog"
        args={isShip ? ["#bac8d0", 110, 220] : ["#ffecfa", 14, 52]}
      />
      <hemisphereLight args={["#fff5fc", "#ffe1f6", 1.63]} />
      <directionalLight
        position={[9, 16, 8]}
        intensity={1.8}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-28}
        shadow-camera-right={28}
        shadow-camera-top={28}
        shadow-camera-bottom={-28}
        shadow-normalBias={0.024}
      />
      <primitive object={map} />
      {isShip && (
        <mesh rotation-x={-Math.PI / 2} position-y={-4}>
          <planeGeometry args={[500, 500]} />
          <meshStandardMaterial color="#3e647c" roughness={0.35} />
        </mesh>
      )}
      <group ref={player}>
        <primitive object={hero.model} />
        {createPortal(
          <primitive
            object={gun}
            position={[-0.045, 0.325, 0.31]}
            rotation={[0, -2.29, 0]}
          />,
          hero.mount,
        )}
        <mesh rotation-x={-Math.PI / 2} position-y={0.008}>
          <circleGeometry args={[0.48, 32]} />
          <meshBasicMaterial color="#6c3468" transparent opacity={0.22} />
        </mesh>
      </group>
      {page === "play" && (
        <Suspense fallback={null}>
          <Battle world={map} />
        </Suspense>
      )}
    </>
  );
}
let turn = 0;
function App() {
  const page = ui((s) => s.page),
    ready = ui((s) => s.ready);
  const [loaded, set] = useState(false);
  return (
    <main>
      <Canvas
        shadows
        dpr={[1, 1.5]}
        camera={{ near: 0.025, far: 220 }}
        gl={{ toneMapping: T.NoToneMapping }}
      >
        <Suspense fallback={null}>
          <World loaded={() => set(true)} />
        </Suspense>
      </Canvas>
      {page === "home" ? (
        <Lobby ready={ready && loaded} rotate={() => (turn += Math.PI / 2)} />
      ) : (
        <Hud />
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
