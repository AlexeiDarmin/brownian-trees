import { useMemo, useState, useRef, useEffect } from "react";
import { useControls, Leva, button } from "leva";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Simulation2D } from "./components/Simulation2D";
import { Simulation3D, BoundaryBox } from "./components/Simulation3D";
import { createDLA } from "./simulation/dla";
import { CONFIG } from "./simulation/config";
import "./App.css";

function App() {
  const [restartKey, setRestartKey] = useState(0);
  const prevModeRef = useRef<"2D" | "3D">("2D");

  const [{ mode, walkers, speed, gridSize, maxParticles }, set] = useControls(
    () => ({
      mode: {
        value: "2D" as "2D" | "3D",
        options: ["2D", "3D"],
        label: "Mode",
      },
      walkers: {
        value: CONFIG.WALKERS,
        min: 1,
        max: 200,
        step: 1,
        label: "Walkers",
      },
      speed: {
        value: CONFIG.STEPS_PER_FRAME,
        min: 10,
        max: 2000,
        step: 10,
        label: "Steps / Frame",
      },
      gridSize: {
        value: CONFIG.GRID_HALF,
        min: 20,
        max: 200,
        step: 5,
        label: "Grid Half-Size",
      },
      maxParticles: {
        value: CONFIG.MAX_AGGREGATE,
        min: 500,
        max: 30000,
        step: 500,
        label: "Max Particles",
      },
      restart: button(() => {
        setRestartKey((k) => k + 1);
      }),
    }),
  );

  const is3D = mode === "3D";

  // When mode toggles, update gridSize to the appropriate default
  useEffect(() => {
    if (mode !== prevModeRef.current) {
      prevModeRef.current = mode as "2D" | "3D";
      set({
        gridSize: mode === "3D" ? CONFIG.GRID_HALF_3D : CONFIG.GRID_HALF,
      });
    }
  }, [mode, set]);

  // Create simulation — recreated when key params change
  const simKey = `${mode}-${walkers}-${gridSize}-${maxParticles}-${restartKey}`;
  const sim = useMemo(
    () => createDLA(is3D, walkers, gridSize, maxParticles),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [simKey],
  );

  return (
    <>
      <Leva
        titleBar={{ title: "Controls" }}
        theme={{
          sizes: { controlWidth: "150px", rootWidth: "340px" },
        }}
      />
      <header id="header">
        <h1>Brownian Trees</h1>
        <p>
          Diffusion-limited aggregation: random walkers stick on contact with
          the growing crystal, producing fractal branching structures.
        </p>
      </header>
      <div id="canvas-container">
        {is3D ? (
          <Canvas
            key={simKey}
            camera={{
              position: [gridSize * 1.2, gridSize * 0.8, gridSize * 1.2],
              fov: 50,
              near: 0.1,
              far: gridSize * 6,
            }}
          >
            <ambientLight intensity={0.4} />
            <directionalLight position={[40, 60, 40]} intensity={1} />
            <pointLight position={[-30, -20, -30]} intensity={0.3} />
            <Simulation3D sim={sim} stepsPerFrame={speed} />
            <BoundaryBox gridHalf={gridSize} />
            <OrbitControls makeDefault enableDamping dampingFactor={0.1} />
          </Canvas>
        ) : (
          <Simulation2D key={simKey} sim={sim} stepsPerFrame={speed} />
        )}
      </div>
    </>
  );
}

export default App;
