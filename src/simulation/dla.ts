import { CONFIG } from "./config";

/** A point on the lattice */
export interface Point {
  x: number;
  y: number;
  z: number;
}

/** Encode a lattice coordinate to a unique string key */
export function key(x: number, y: number, z: number): string {
  return `${x},${y},${z}`;
}

/** 2D neighbor offsets (4-connected) */
const NEIGHBORS_2D: readonly Point[] = [
  { x: 1, y: 0, z: 0 },
  { x: -1, y: 0, z: 0 },
  { x: 0, y: 1, z: 0 },
  { x: 0, y: -1, z: 0 },
];

/** 3D neighbor offsets (6-connected) */
const NEIGHBORS_3D: readonly Point[] = [
  { x: 1, y: 0, z: 0 },
  { x: -1, y: 0, z: 0 },
  { x: 0, y: 1, z: 0 },
  { x: 0, y: -1, z: 0 },
  { x: 0, y: 0, z: 1 },
  { x: 0, y: 0, z: -1 },
];

function neighbors(is3D: boolean): readonly Point[] {
  return is3D ? NEIGHBORS_3D : NEIGHBORS_2D;
}

/** Pick a random integer in [-half, half] */
function randCoord(half: number): number {
  return Math.floor(Math.random() * (2 * half + 1)) - half;
}

/** Spawn a walker on the boundary of the grid */
function spawnWalker(half: number, is3D: boolean): Point {
  if (is3D) {
    // Pick a random face of the cube, then random position on that face
    const face = Math.floor(Math.random() * 6);
    switch (face) {
      case 0: return { x: half, y: randCoord(half), z: randCoord(half) };
      case 1: return { x: -half, y: randCoord(half), z: randCoord(half) };
      case 2: return { x: randCoord(half), y: half, z: randCoord(half) };
      case 3: return { x: randCoord(half), y: -half, z: randCoord(half) };
      case 4: return { x: randCoord(half), y: randCoord(half), z: half };
      default: return { x: randCoord(half), y: randCoord(half), z: -half };
    }
  } else {
    // Pick a random edge of the square
    const edge = Math.floor(Math.random() * 4);
    switch (edge) {
      case 0: return { x: half, y: randCoord(half), z: 0 };
      case 1: return { x: -half, y: randCoord(half), z: 0 };
      case 2: return { x: randCoord(half), y: half, z: 0 };
      default: return { x: randCoord(half), y: -half, z: 0 };
    }
  }
}

export interface DLAState {
  /** Set of occupied cell keys */
  occupied: Set<string>;
  /** Ordered list of aggregate particle positions (for rendering) */
  aggregate: Point[];
  /** Currently walking particles */
  walkers: Point[];
  /** Whether we're in 3D mode */
  is3D: boolean;
  /** Grid half-extent */
  gridHalf: number;
  /** Whether the simulation is complete */
  done: boolean;
  /** Max aggregate size */
  maxAggregate: number;
}

/** Create a fresh DLA simulation state with a seed at the origin */
export function createDLA(
  is3D: boolean,
  walkerCount: number,
  gridHalf: number = CONFIG.GRID_HALF,
  maxAggregate: number = CONFIG.MAX_AGGREGATE,
): DLAState {
  const occupied = new Set<string>();
  const seed: Point = { x: 0, y: 0, z: 0 };
  occupied.add(key(0, 0, 0));

  const walkers: Point[] = [];
  for (let i = 0; i < walkerCount; i++) {
    walkers.push(spawnWalker(gridHalf, is3D));
  }

  return {
    occupied,
    aggregate: [seed],
    walkers,
    is3D,
    gridHalf,
    done: false,
    maxAggregate,
  };
}

/**
 * Advance the simulation by the given number of steps.
 * Returns the number of new particles that stuck this tick.
 */
export function stepDLA(state: DLAState, stepsPerFrame: number): number {
  if (state.done) return 0;

  const { occupied, aggregate, walkers, is3D, gridHalf, maxAggregate } = state;
  const nbrs = neighbors(is3D);
  let attached = 0;
  // Track how many consecutive stick-attempts hit an already-occupied cell
  let failedSticks = 0;
  const maxFailedSticks = walkers.length * 50;

  for (let s = 0; s < stepsPerFrame; s++) {
    if (walkers.length === 0) {
      state.done = true;
      return attached;
    }

    for (let i = walkers.length - 1; i >= 0; i--) {
      const w = walkers[i];

      // Random walk: pick a random neighbor direction
      const dir = nbrs[Math.floor(Math.random() * nbrs.length)];
      w.x += dir.x;
      w.y += dir.y;
      w.z += dir.z;

      // Check if out of bounds → respawn
      if (
        w.x < -gridHalf || w.x > gridHalf ||
        w.y < -gridHalf || w.y > gridHalf ||
        (is3D && (w.z < -gridHalf || w.z > gridHalf))
      ) {
        const spawn = spawnWalker(gridHalf, is3D);
        w.x = spawn.x;
        w.y = spawn.y;
        w.z = spawn.z;
        continue;
      }

      // Check adjacency to the aggregate
      let stuck = false;
      for (const n of nbrs) {
        if (occupied.has(key(w.x + n.x, w.y + n.y, w.z + n.z))) {
          stuck = true;
          break;
        }
      }

      if (stuck) {
        const k = key(w.x, w.y, w.z);
        if (!occupied.has(k)) {
          occupied.add(k);
          aggregate.push({ x: w.x, y: w.y, z: w.z });
          attached++;
          failedSticks = 0;
        } else {
          // Cell already taken — track stagnation
          failedSticks++;
          if (failedSticks >= maxFailedSticks) {
            // Grid is saturated, no open adjacent cells remain
            state.done = true;
            return attached;
          }
        }

        // Replace this walker with a new one
        if (aggregate.length < maxAggregate) {
          const spawn = spawnWalker(gridHalf, is3D);
          w.x = spawn.x;
          w.y = spawn.y;
          w.z = spawn.z;
        } else {
          // Remove walker, simulation winding down
          walkers.splice(i, 1);
          if (walkers.length === 0) {
            state.done = true;
            return attached;
          }
        }
      }
    }
  }

  return attached;
}
