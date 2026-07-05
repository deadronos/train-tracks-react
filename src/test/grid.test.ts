import { describe, expect, it } from 'vitest';

import { GRID_H, GRID_W } from '../game/constants';
import { cellKey, cellToWorld, inBounds, parseKey, worldToCell } from '../game/grid';

describe('grid math', () => {
  it('cellKey encodes (x, y) deterministically', () => {
    expect(cellKey(0, 0)).toBe('0,0');
    expect(cellKey(10, 20)).toBe('10,20');
    expect(parseKey(cellKey(7, 9))).toEqual({ x: 7, y: 9 });
  });

  it('inBounds reflects world size', () => {
    expect(inBounds(0, 0)).toBe(true);
    expect(inBounds(GRID_W - 1, GRID_H - 1)).toBe(true);
    expect(inBounds(GRID_W, 0)).toBe(false);
    expect(inBounds(0, GRID_H)).toBe(false);
    expect(inBounds(-1, 0)).toBe(false);
  });

  it('cellToWorld centers the grid around the origin (with 0.5-unit offset for even grids)', () => {
    expect(cellToWorld(0, 0)).toEqual({ x: 0.5 - GRID_W / 2, z: 0.5 - GRID_H / 2 });
    expect(cellToWorld(49, 49)).toEqual({ x: 49.5 - GRID_W / 2, z: 49.5 - GRID_H / 2 });
    // With an even-sized grid there's no integer cell at world 0 — the
    // boundary between cells 24 and 25 sits at the origin.
    expect(cellToWorld(24, 24).x).toBeCloseTo(-0.5);
    expect(cellToWorld(25, 25).x).toBeCloseTo(0.5);
  });

  it('worldToCell is the inverse of cellToWorld for cell centers', () => {
    for (const { x, y } of [
      { x: 0, y: 0 },
      { x: 12, y: 34 },
      { x: 49, y: 49 },
    ]) {
      const w = cellToWorld(x, y);
      expect(worldToCell(w.x, w.z)).toEqual({ x, y });
    }
  });
});
