import { describe, expect, it } from 'vitest';

import { cellKey } from '../game/grid';
import { buildOccupancy } from '../game/occupancy';
import { findPath, nearestStation } from '../game/pathfinding';
import type { Side, Station, Track } from '../game/types';

const EW: readonly Side[] = ['E', 'W'];
const NS: readonly Side[] = ['N', 'S'];
const NE: readonly Side[] = ['E', 'N'];
const SW: readonly Side[] = ['S', 'W'];
const NW: readonly Side[] = ['N', 'W'];

function t(x: number, y: number, conns: readonly Side[] = EW): Track {
  return { id: `t${x},${y}`, kind: 'track', x, y, connections: conns };
}
function s(id: string, x: number, y: number): Station {
  return { id, kind: 'station', x, y, name: id, delivered: 0 };
}

/** Build an occupancy from a list of (x, y, conns) cells as tracks. */
function occupancyOf(
  ...cells: Array<[number, number, readonly Side[]]>
): ReturnType<typeof buildOccupancy> {
  const tracks: Record<string, Track> = {};
  for (const [x, y, conns] of cells) {
    tracks[`t${x},${y}`] = t(x, y, conns);
  }
  return buildOccupancy(tracks, {}, {});
}

describe('A* pathfinding respects connections', () => {
  it('finds a straight path along a single row of E-W tracks', () => {
    const occ = occupancyOf([0, 0, EW], [1, 0, EW], [2, 0, EW], [3, 0, EW]);
    const result = findPath({ x: 0, y: 0 }, { x: 3, y: 0 }, occ);
    expect(result.found).toBe(true);
    expect(result.keys).toEqual([cellKey(0, 0), cellKey(1, 0), cellKey(2, 0), cellKey(3, 0)]);
  });

  it('returns failure when goal is unreachable', () => {
    const occ = occupancyOf([0, 0, EW]);
    const result = findPath({ x: 0, y: 0 }, { x: 10, y: 10 }, occ);
    expect(result.found).toBe(false);
  });

  it('navigates a corner through connected tracks', () => {
    // (0,0) EW → (1,0) EW → (2,0) SW corner (allows W + S) →
    // (2,1) NS → (2,2) NS.
    const occ = occupancyOf([0, 0, EW], [1, 0, EW], [2, 0, SW], [2, 1, NS], [2, 2, NS]);
    const result = findPath({ x: 0, y: 0 }, { x: 2, y: 2 }, occ);
    expect(result.found).toBe(true);
    expect(result.keys[0]).toBe(cellKey(0, 0));
    expect(result.keys[result.keys.length - 1]).toBe(cellKey(2, 2));
  });

  it('refuses to traverse straight through a corner', () => {
    // (1,0) is a NE corner — connects N+E only. It cannot pass a train
    // from (1,-1) (S) into (1,1) (S); the corner forces a turn.
    const occ = occupancyOf(
      [1, 0, NE], // (1,0) NE corner
      [1, -1, NS], // (1,-1) tries to go S through the corner — its S connection exists but the corner's N doesn't
      [1, 1, NS], // (1,1) similar
    );
    const result = findPath({ x: 1, y: -1 }, { x: 1, y: 1 }, occ);
    expect(result.found).toBe(false);
  });

  it('allows traversal through the matching side of a corner', () => {
    // (1,1) is NE corner — can be entered from N (1,0) and exited N.
    const occ = occupancyOf(
      [1, 0, NS],
      [1, 1, NE], // N neighbor (1,0) connects S; corner connects N. ✓
    );
    // (1,0) is the start, (1,1) is the goal: neighbor of (1,0) is (1,1).
    // From (1,0)'s S connection we can only go to (1,1) if (1,1) has N.
    // (1,1) does have N → OK, traversal allowed.
    const result = findPath({ x: 1, y: 0 }, { x: 1, y: 1 }, occ);
    expect(result.found).toBe(true);
    expect(result.keys[result.keys.length - 1]).toBe(cellKey(1, 1));
  });

  it('rejects when both ends would need connections that are missing', () => {
    // (1,0) is EW, (1,1) is NW. From (1,0) S → (1,1) N is needed.
    // (1,0) has no S, (1,1) has N: passes only if (1,0) also has S.
    const occ = occupancyOf(
      [1, 0, EW], // S side missing
      [1, 1, NW],
    );
    const result = findPath({ x: 1, y: 0 }, { x: 1, y: 1 }, occ);
    expect(result.found).toBe(false);
  });
});

describe('nearestStation BFS respects connections', () => {
  it('returns the closest station (graph hops)', () => {
    const tracks: Record<string, Track> = {
      t1: t(0, 0, EW),
      t2: t(1, 0, EW),
      t3: t(2, 0, EW),
      t4: t(3, 0, EW),
    };
    const stations = { a: s('a', 3, 0), b: s('b', 1, 0) };
    const occ = buildOccupancy(tracks, stations, {});
    const nearest = nearestStation({ x: 0, y: 0 }, occ);
    expect(nearest).not.toBeNull();
    expect(nearest!.id).toBe('b');
    expect(nearest!.dist).toBe(1);
  });

  it('skips already-delivered stations when requested', () => {
    const tracks: Record<string, Track> = {
      t1: t(0, 0, EW),
      t2: t(1, 0, EW),
      t3: t(2, 0, EW),
      t4: t(3, 0, EW),
    };
    const stations = { a: s('a', 1, 0), b: s('b', 3, 0) };
    const occ = buildOccupancy(tracks, stations, {});
    const nearest = nearestStation({ x: 0, y: 0 }, occ, new Set(['b']));
    expect(nearest!.id).toBe('a');
  });
});
