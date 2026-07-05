/**
 * Grid coordinate helpers.
 *
 * The world is a flat 50x50 grid. Internal coordinates are integer (x, y)
 * with (0,0) at the top-left corner. We convert to/from world-space floats
 * for the 3D scene, with the world centered on (0, 0).
 *
 * See spec.md §2.3.
 */

import { CELL_SIZE, GRID_H, GRID_W } from './constants';

export type Cell = { x: number; y: number };

/** Canonical string key for a cell, suitable as an object/Map key. */
export function cellKey(x: number, y: number): string {
  return `${x},${y}`;
}

export function parseKey(key: string): Cell {
  const parts = key.split(',');
  const x = Number(parts[0]);
  const y = Number(parts[1]);
  return { x, y };
}

/** Bounds check against the configured world size. */
export function inBounds(x: number, y: number): boolean {
  return x >= 0 && x < GRID_W && y >= 0 && y < GRID_H;
}

/**
 * Convert a cell to its world-space center (XZ plane in the 3D scene; Y is
 * up). The grid is centered on (0, 0): cell (0, 0) is at (-24.5, 0, -24.5).
 */
export function cellToWorld(x: number, y: number): { x: number; z: number } {
  return {
    x: (x + 0.5) * CELL_SIZE - GRID_W / 2,
    z: (y + 0.5) * CELL_SIZE - GRID_H / 2,
  };
}

/**
 * Inverse of cellToWorld. Returns the cell that contains a world-space
 * point on the ground plane.
 */
export function worldToCell(worldX: number, worldZ: number): Cell {
  const x = Math.floor(worldX + GRID_W / 2);
  const y = Math.floor(worldZ + GRID_H / 2);
  return { x, y };
}
