/**
 * World / simulation constants for Train Tracks.
 *
 * Tuned by hand for the MVP. See spec.md §2.1 / §4.1.
 */

import type { Side } from './types';

export const GRID_W = 50;
export const GRID_H = 50;

/** World-space size of one cell. 1 unit = 1 cell, keeps math obvious. */
export const CELL_SIZE = 1;

/**
 * World-space offset that centers a 0..GRID_W grid: cell (x, y)'s center
 * is at ((x + 0.5) - HALF_GRID, 0, (y + 0.5) - HALF_GRID). Reused by
 * several renderers so the math stays in one place.
 */
export const HALF_GRID = GRID_W / 2;

/** Simulation tick rate. Higher = smoother, more compute per second. */
export const TICK_HZ = 10;
export const TICK_DT = 1 / TICK_HZ;

/**
 * Movement speed for trains, in cells per second. The MVP runs trains at
 * 2 cells/second, which translates to ~half a cell per simulation tick.
 */
export const TRAIN_SPEED_CELLS_PER_SEC = 2;

/** How long a train halts at a station before re-planning. */
export const STOP_DURATION_S = 1.5;

/**
 * MVP-fixed train length: 1 engine + 1 carriage (= 2 cells). Stretch goal
 * is to make this configurable / buyable; see idea.md.
 */
export const DEFAULT_CAR_COUNT = 2;

/**
 * NEIGHBOR_DELTAS for the 4-connected grid (N, E, S, W). Order matters for
 * deterministic A* tie-breaking.
 */
export const NEIGHBOR_DELTAS: ReadonlyArray<readonly [number, number]> = [
  [0, -1], // N (dy=-1 → smaller y)
  [1, 0], // E
  [0, 1], // S
  [-1, 0], // W
] as const;

export const SIDES: readonly Side[] = ['N', 'E', 'S', 'W'] as const;

/** Side keyed by its name for O(1) lookup. */
export const SIDE_INDEX: Readonly<Record<Side, number>> = { N: 0, E: 1, S: 2, W: 3 };

/**
 * Map a side to the cell-delta that direction represents.
 *
 * NOTE: our grid uses (y=0) at the north edge, so "moving North" decreases
 * y. This is consistent with the rest of the codebase.
 */
export const SIDE_DELTAS: Readonly<Record<Side, readonly [number, number]>> = {
  N: [0, -1],
  E: [1, 0],
  S: [0, 1],
  W: [-1, 0],
};

/** Inverse of SIDE_DELTAS: given a delta, which side is it? */
export function sideFromDelta(dx: number, dy: number): Side | null {
  if (dx === 0 && dy === -1) return 'N';
  if (dx === 1 && dy === 0) return 'E';
  if (dx === 0 && dy === 1) return 'S';
  if (dx === -1 && dy === 0) return 'W';
  return null;
}

/** Returns the side pointing the opposite direction. */
export function oppositeSide(side: Side): Side {
  switch (side) {
    case 'N':
      return 'S';
    case 'S':
      return 'N';
    case 'E':
      return 'W';
    case 'W':
      return 'E';
  }
}

/**
 * The 6 distinct track orientations in MVP. Each is an ordered pair of
 * sides that the track connects. Order within the pair is undefined
 * (we sort).
 */
export const TRACK_ORIENTATIONS: ReadonlyArray<readonly [Side, Side]> = [
  ['E', 'W'], // straight horizontal
  ['N', 'S'], // straight vertical
  ['N', 'E'], // NE corner
  ['S', 'E'], // SE corner
  ['S', 'W'], // SW corner
  ['N', 'W'], // NW corner
] as const;

/** Number of distinct track orientations; also the cycle length for R-key. */
export const TRACK_ORIENTATION_COUNT = TRACK_ORIENTATIONS.length;

/**
 * Pretty labels for the orientation cycle, used by the HUD.
 */
export const TRACK_ORIENTATION_LABELS: ReadonlyArray<string> = [
  'Straight E–W',
  'Straight N–S',
  'Corner (NE)',
  'Corner (SE)',
  'Corner (SW)',
  'Corner (NW)',
] as const;
