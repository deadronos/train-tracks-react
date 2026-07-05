/**
 * Pure occupancy model — a snapshot of "what's at each cell" derived from
 * the world store. We keep this as a separate, plain data structure so
 * placement rules and pathfinding can be tested without the store.
 */

import type { Side, Station, Track, Train } from './types';

export type Occupancy = ReadonlyMap<string, Occupant>;

export type Occupant =
  | { kind: 'track'; connections: readonly Side[] }
  | { kind: 'station'; id: string }
  | { kind: 'train'; id: string };

/**
 * Build an Occupancy from the world. Each cell can hold at most one
 * occupant at a time. If a train spans N cells, all of them are tagged
 * with the train's id so placement queries see them as "occupied".
 *
 * For tracks, the Occupant carries the track's *connections* so
 * pathfinding can decide whether two adjacent cells can be traversed
 * without a separate lookup. Stations always implicitly allow all four
 * sides (they are wildcard destinations).
 */
export function buildOccupancy(
  tracks: Record<string, Track>,
  stations: Record<string, Station>,
  trains: Record<string, Train>,
): Occupancy {
  const map = new Map<string, Occupant>();
  for (const id in tracks) {
    const t = tracks[id]!;
    map.set(`${t.x},${t.y}`, { kind: 'track', connections: t.connections });
  }
  for (const id in stations) {
    const s = stations[id]!;
    map.set(`${s.x},${s.y}`, { kind: 'station', id });
  }
  for (const id in trains) {
    const train = trains[id]!;
    for (let i = 0; i < train.cars; i++) {
      const idx = train.pathIndex + i;
      if (idx >= train.path.length) break;
      const key = train.path[idx]!;
      map.set(key, { kind: 'train', id });
    }
  }
  return map;
}

/** All four sides — used for stations, which are wildcards. */
export const ALL_SIDES: readonly Side[] = ['N', 'E', 'S', 'W'] as const;

/**
 * Connections for a cell, treating stations as fully connected. Returns
 * an empty list for empty cells / train-occupied cells.
 */
export function connectionsFor(occupancy: Occupancy, key: string): readonly Side[] {
  const o = occupancy.get(key);
  if (!o) return [];
  if (o.kind === 'station') return ALL_SIDES;
  if (o.kind === 'track') return o.connections;
  return [];
}

/**
 * True when a cell is "rail-like", i.e. a track or station. Trains don't
 * pass through trains.
 */
export function isRailCell(occupancy: Occupancy, key: string): boolean {
  const o = occupancy.get(key);
  return o?.kind === 'track' || o?.kind === 'station';
}

/** True when a cell is unoccupied (can receive a track). */
export function isEmptyCell(occupancy: Occupancy, key: string): boolean {
  return !occupancy.has(key);
}
