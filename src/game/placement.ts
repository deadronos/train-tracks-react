/**
 * Placement rules (pure). See spec.md §3.3.
 *
 * `canPlaceX(...)` returns true when the action is allowed at the given
 * cell given the current occupancy. The store calls these before committing
 * a placement.
 *
 * Track placement is now richer than before: each tile has a shape (a
 * `connections` list of sides). `computeTrackConnections` picks the shape
 * based on existing neighbors (auto-orient) and the optional manual
 * `preferredOrientation`.
 */

import { GRID_H, GRID_W, SIDE_DELTAS, SIDES, oppositeSide } from './constants';
import { cellKey } from './grid';
import { type Occupancy, isEmptyCell, isRailCell } from './occupancy';
import type { Side } from './types';

/**
 * A pair of sides describing how a track tile should be oriented. We use
 * unordered pairs of length 2 — `[E, W]` is the same as `[W, E]`. The
 * function sorts them into canonical order before returning.
 */
export type TrackOrientation = readonly Side[];

/**
 * Decide what `connections` a freshly-placed track tile at (x, y) should
 * have. Pure: returns either a sorted side pair, or `null` when no valid
 * orientation exists (e.g. the cell is not a valid build location, or it
 * has 3+ rail neighbors which we don't support in MVP).
 *
 * Inputs:
 *   - existing tracks/stations, used to discover "rail-adjacent" neighbors.
 *   - preferredOrientation: the user's currently-selected rotation. Used
 *     only when there are no rail neighbors forcing a specific shape.
 *
 * Algorithm:
 *   - Compute which of the 4 sides have a rail neighbor (existing track
 *     or station).
 *   - 0 neighbors → use `preferredOrientation` (defaulting to E-W straight
 *     if absent).
 *   - 1 neighbor  → must be a straight connecting that side.
 *   - 2 neighbors → must be a corner connecting exactly those two sides.
 *   - 3+ neighbors → null (no T-junction/cross piece yet).
 */
export function computeTrackConnections(
  x: number,
  y: number,
  occupancy: Occupancy,
  preferredOrientation?: TrackOrientation,
): TrackOrientation | null {
  if (x < 0 || x >= GRID_W || y < 0 || y >= GRID_H) return null;
  const k = cellKey(x, y);
  if (!isEmptyCell(occupancy, k)) return null;

  const neighborSides: Side[] = [];
  for (const side of SIDES) {
    const delta = SIDE_DELTAS[side];
    const nx = x + delta[0];
    const ny = y + delta[1];
    if (nx < 0 || nx >= GRID_W || ny < 0 || ny >= GRID_H) continue;
    if (isRailCell(occupancy, cellKey(nx, ny))) {
      neighborSides.push(side);
    }
  }

  if (neighborSides.length === 0) {
    const pref = preferredOrientation ?? (['E', 'W'] as TrackOrientation);
    return sortSides(pref);
  }
  if (neighborSides.length === 1) {
    const only = neighborSides[0]!;
    const opp = oppositeSide(only);
    return sortSides([only, opp]);
  }
  if (neighborSides.length === 2) {
    const a = neighborSides[0]!;
    const b = neighborSides[1]!;
    return sortSides([a, b]);
  }
  return null;
}

export function sortSides(sides: TrackOrientation): TrackOrientation {
  const order: Record<Side, number> = { N: 0, E: 1, S: 2, W: 3 };
  const a = sides[0]!;
  const b = sides[1]!;
  return order[a] < order[b] ? [a, b] : [b, a];
}

/**
 * Is the cell a valid build location for a track? Pure check, independent
 * of orientation. Use this in tandem with computeTrackConnections for the
 * full story.
 */
export function canPlaceTrack(x: number, y: number, occupancy: Occupancy): boolean {
  if (x < 0 || x >= GRID_W || y < 0 || y >= GRID_H) return false;
  if (!isEmptyCell(occupancy, cellKey(x, y))) return false;
  // must be connectable to at most 2 neighbors (no T/cross in MVP)
  let neighbors = 0;
  for (const side of SIDES) {
    const delta = SIDE_DELTAS[side];
    const nx = x + delta[0];
    const ny = y + delta[1];
    if (nx < 0 || nx >= GRID_W || ny < 0 || ny >= GRID_H) continue;
    if (isRailCell(occupancy, cellKey(nx, ny))) neighbors++;
  }
  return neighbors <= 2;
}

export function canPlaceStation(x: number, y: number, occupancy: Occupancy): boolean {
  if (x < 0 || x >= GRID_W || y < 0 || y >= GRID_H) return false;
  if (!isEmptyCell(occupancy, cellKey(x, y))) return false;
  // Stations need to be rail-adjacent to at least one existing track tile.
  for (const side of SIDES) {
    const delta = SIDE_DELTAS[side];
    const nx = x + delta[0];
    const ny = y + delta[1];
    if (nx < 0 || nx >= GRID_W || ny < 0 || ny >= GRID_H) continue;
    const o = occupancy.get(cellKey(nx, ny));
    if (o?.kind === 'track') return true;
  }
  return false;
}

export function canPlaceTrain(x: number, y: number, occupancy: Occupancy): boolean {
  if (x < 0 || x >= GRID_W || y < 0 || y >= GRID_H) return false;
  const o = occupancy.get(cellKey(x, y));
  if (o?.kind !== 'track') return false;
  // The head's track must connect to at least one neighbor cell, so the
  // train has somewhere to step.
  for (const side of SIDES) {
    const delta = SIDE_DELTAS[side];
    const nx = x + delta[0];
    const ny = y + delta[1];
    if (nx < 0 || nx >= GRID_W || ny < 0 || ny >= GRID_H) continue;
    if (isRailCell(occupancy, cellKey(nx, ny))) return true;
  }
  return false;
}
