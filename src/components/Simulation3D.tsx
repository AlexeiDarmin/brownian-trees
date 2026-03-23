import { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import {
  InstancedMesh,
  Object3D,
  Color,
  SphereGeometry,
  MeshStandardMaterial,
  BoxGeometry,
  EdgesGeometry,
} from "three";
import type { DLAState } from "../simulation/dla";
import { stepDLA } from "../simulation/dla";

const _dummy = new Object3D();
const _color = new Color();

/** Map a particle index (arrival order) to a Color (cool→warm) */
function particleColor(index: number, total: number, out: Color): Color {
  const t = total > 1 ? index / (total - 1) : 0;
  const hue = (210 - t * 210) / 360; // HSL hue 210→0 mapped to [0,1]
  out.setHSL(hue, 0.85, 0.55);
  return out;
}

interface Simulation3DProps {
  sim: DLAState;
  stepsPerFrame: number;
}

export function Simulation3D({ sim, stepsPerFrame }: Simulation3DProps) {
  const meshRef = useRef<InstancedMesh>(null);
  const lastRenderedRef = useRef(0);

  const geo = useMemo(() => new SphereGeometry(0.45, 8, 6), []);
  const mat = useMemo(
    () => new MeshStandardMaterial({ vertexColors: false }),
    [],
  );

  useFrame(() => {
    if (!sim.done) {
      stepDLA(sim, stepsPerFrame);
    }

    const mesh = meshRef.current;
    if (!mesh) return;

    const agg = sim.aggregate;
    const count = Math.min(agg.length, sim.maxAggregate);

    // Only update new instances (already-placed ones don't move)
    for (let i = lastRenderedRef.current; i < count; i++) {
      const p = agg[i];
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
      mesh.setColorAt(i, particleColor(i, sim.maxAggregate, _color));
    }

    if (count > lastRenderedRef.current) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.count = count;
    }

    lastRenderedRef.current = count;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[geo, mat, sim.maxAggregate]}
      frustumCulled={false}
    />
  );
}

/** Wireframe boundary box for the 3D grid */
export function BoundaryBox({ gridHalf }: { gridHalf: number }) {
  const size = gridHalf * 2 + 1;
  const edgesGeo = useMemo(
    () => new EdgesGeometry(new BoxGeometry(size, size, size)),
    [size],
  );

  return (
    <lineSegments geometry={edgesGeo}>
      <lineBasicMaterial color="#ffffff" transparent opacity={0.12} />
    </lineSegments>
  );
}
