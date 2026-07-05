/**
 * Game types — kept separate from the store so they're easy to import
 * from pure helpers (placement, pathfinding, train movement) without
 * creating a circular dependency on the store.
 */

export type Tool = 'select' | 'place-track' | 'place-station' | 'place-train';

/** Compass side of a track tile. */
export type Side = 'N' | 'E' | 'S' | 'W';

export type TrainState = 'running' | 'stopped' | 'idle';

/**
 * A track tile is more than just a "rail cell" — it has a *shape*. The
 * shape determines which of the four sides carry rails out of the tile.
 * Straight E-W = [E, W]. NE corner = [N, E]. A pathfinding agent at this
 * tile can only leave via the listed sides.
 *
 * See computeTrackConnections in placement.ts for how the shape is picked
 * when the user places a new tile.
 */
export interface Track {
  id: string;
  kind: 'track';
  x: number;
  y: number;
  /**
   * Which sides of this tile carry rails out. Always length 1, 2, or 4 —
   * a straight (2 sides), corner (2 sides), or future cross/T (3-4 sides).
   * MVP only allows length 2.
   */
  connections: readonly Side[];
}

export interface Station {
  id: string;
  kind: 'station';
  x: number;
  y: number;
  name: string;
  delivered: number;
}

export interface Train {
  id: string;
  kind: 'train';
  /**
   * Sequence of cell keys representing the head's intended trajectory.
   * `path[pathIndex]` is the cell the head currently sits in; `path[pathIndex + 1]`
   * is the next waypoint.
   */
  path: string[];
  pathIndex: number;
  /**
   * Sub-cell interpolation between `path[pathIndex]` and `path[pathIndex + 1]`.
   * Range: [0, 1). When it reaches 1, the head advances one cell along the path.
   */
  progress: number;
  /** Total length including the engine. MVP: 2 (engine + 1 carriage). */
  cars: number;
  state: TrainState;
  /** How many simulation ticks remain before the train resumes movement. */
  stopTicksLeft: number;
  /** Station ids the train has visited this "cycle" (used to pick a new target). */
  deliveredAt: string[];
  /** Current target station id, if any. */
  targetStationId: string | null;
}

export type EntityId = string;
