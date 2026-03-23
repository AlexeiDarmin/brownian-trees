import { useRef, useEffect, useCallback } from "react";
import type { DLAState } from "../simulation/dla";
import { stepDLA } from "../simulation/dla";

interface Simulation2DProps {
  sim: DLAState;
  stepsPerFrame: number;
}

/** Map a particle index (arrival order) to an HSL color string */
function particleColor(index: number, total: number): string {
  // Cool-to-warm gradient: hue from 210 (blue) → 0 (red)
  const t = total > 1 ? index / (total - 1) : 0;
  const hue = 210 - t * 210;
  return `hsl(${hue}, 85%, 55%)`;
}

export function Simulation2D({ sim, stepsPerFrame }: Simulation2DProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number>(0);
  const prevAggLenRef = useRef(0);

  const draw = useCallback(
    (ctx: CanvasRenderingContext2D, width: number, height: number) => {
      const gridHalf = sim.gridHalf;
      // Cell size so grid fills canvas with some padding
      const padding = 0.9;
      const cellSize = Math.min(width, height) * padding / (2 * gridHalf + 1);

      // Center of canvas maps to grid (0,0)
      const cx = width / 2;
      const cy = height / 2;

      ctx.clearRect(0, 0, width, height);

      // Draw aggregate particles
      const agg = sim.aggregate;
      for (let i = 0; i < agg.length; i++) {
        const p = agg[i];
        const sx = cx + p.x * cellSize;
        const sy = cy - p.y * cellSize; // flip y so +y is up
        ctx.fillStyle = particleColor(i, agg.length);
        ctx.fillRect(
          sx - cellSize / 2,
          sy - cellSize / 2,
          cellSize,
          cellSize,
        );
      }

      // Draw walkers as small white dots
      ctx.fillStyle = "rgba(255, 255, 255, 0.4)";
      for (const w of sim.walkers) {
        const sx = cx + w.x * cellSize;
        const sy = cy - w.y * cellSize;
        ctx.fillRect(
          sx - cellSize / 2,
          sy - cellSize / 2,
          cellSize,
          cellSize,
        );
      }
    },
    [sim],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    prevAggLenRef.current = 0;

    const loop = () => {
      // Resize canvas to fill container
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const w = Math.round(rect.width * dpr);
      const h = Math.round(rect.height * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      if (!sim.done) {
        stepDLA(sim, stepsPerFrame);
      }

      // Only full-redraw when aggregate grew (perf), but always redraw walkers
      draw(ctx, w, h);
      prevAggLenRef.current = sim.aggregate.length;

      // Keep rendering (for orbit controls etc.) but stop stepping when done
      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [sim, stepsPerFrame, draw]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: "100%", height: "100%", display: "block" }}
    />
  );
}
