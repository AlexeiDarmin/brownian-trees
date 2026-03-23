/** Default configuration for the DLA simulation */
export const CONFIG = {
  /** Half-extent of the grid (grid spans -GRID_HALF to +GRID_HALF) */
  GRID_HALF: 80,

  /** Number of walkers actively moving at once */
  WALKERS: 50,

  /** Steps each walker takes per frame (higher = faster growth) */
  STEPS_PER_FRAME: 200,

  /** Max aggregate size before we stop spawning walkers */
  MAX_AGGREGATE: 8000,
};
