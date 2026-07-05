/**
 * A* pathfinding on the 4-connected rail graph.
 *
 * The graph is implied by the occupancy plus each track's `connections`.
 * Two adjacent cells `A` and `B` are connected by an edge iff:
 *   - both are rail-like (track or station)
 *   - `A` has a connection toward `B`
 *   - `B` has a connection toward `A`
 *   - the destination `B` is not already occupied by another train
 *
 * Stations are wildcards with all four sides as connections, so a train
 * can enter/exit a station from any side.
 *
 * Heuristic: Manhattan distance, admissible on this graph.
 */

import { NEIGHBOR_DELTAS, oppositeSide, sideFromDelta } from './constants';
import { cellKey, parseKey } from './grid';
import { connectionsFor, type Occupancy, isRailCell } from './occupancy';
import type { Side } from './types';

export interface PathResult {
  /** Ordered list of cell keys; the first element is the start cell. */
  keys: string[];
  /** True when a path was found. */
  found: boolean;
}

function connsInclude(conns: readonly Side[], side: Side): boolean {
  return conns.indexOf(side) !== -1;
}

export function findPath(
  start: { x: number; y: number },
  goal: { x: number; y: number },
  occupancy: Occupancy,
): PathResult {
  const startKey = cellKey(start.x, start.y);
  if (!isRailCell(occupancy, startKey)) return { keys: [], found: false };

  if (start.x === goal.x && start.y === goal.y) {
    return { keys: [startKey], found: true };
  }

  // Priority queue stand-in: linear scan. 50x50 grids mean a tiny open list.
  const open: Array<{ key: string; f: number }> = [];
  const gScore = new Map<string, number>();
  const cameFrom = new Map<string, string>();
  const closed = new Set<string>();

  gScore.set(startKey, 0);
  open.push({ key: startKey, f: heuristic(start, goal) });

  while (open.length > 0) {
    let bestIdx = 0;
    for (let i = 1; i < open.length; i++) {
      if (open[i]!.f < open[bestIdx]!.f) bestIdx = i;
    }
    const current = open.splice(bestIdx, 1)[0]!;
    if (closed.has(current.key)) continue;
    closed.add(current.key);

    const cell = parseKey(current.key);

    if (cell.x === goal.x && cell.y === goal.y) {
      return { keys: reconstructPath(cameFrom, current.key), found: true };
    }

    const fromConns = connectionsFor(occupancy, current.key);

    for (const [dx, dy] of NEIGHBOR_DELTAS) {
      const side = sideFromDelta(dx, dy);
      if (side === null) continue;
      const nx = cell.x + dx;
      const ny = cell.y + dy;
      const neighborKey = cellKey(nx, ny);
      if (closed.has(neighborKey)) continue;
      const neighborO = occupancy.get(neighborKey);
      if (!neighborO) continue;
      if (neighborO.kind === 'train') continue;

      const fromHasSide = connsInclude(fromConns, side);
      const toHasSide = connsInclude(connectionsFor(occupancy, neighborKey), oppositeSide(side));
      if (!fromHasSide || !toHasSide) continue;

      const tentative = (gScore.get(current.key) ?? Infinity) + 1;
      const existing = gScore.get(neighborKey);
      if (existing === undefined || tentative < existing) {
        gScore.set(neighborKey, tentative);
        cameFrom.set(neighborKey, current.key);
        const f = tentative + heuristic({ x: nx, y: ny }, goal);
        open.push({ key: neighborKey, f });
      }
    }
  }

  return { keys: [], found: false };
}

function heuristic(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

function reconstructPath(cameFrom: Map<string, string>, endKey: string): string[] {
  const out: string[] = [];
  let cur: string | undefined = endKey;
  while (cur !== undefined) {
    out.unshift(cur);
    cur = cameFrom.get(cur);
  }
  return out;
}

/**
 * Pick the nearest station by graph distance (BFS hop count). Skips
 * station ids in `excludeDelivered`.
 */
export function nearestStation(
  from: { x: number; y: number },
  occupancy: Occupancy,
  excludeDelivered: ReadonlySet<string> = new Set(),
): { id: string; dist: number } | null {
  const startKey = cellKey(from.x, from.y);
  if (!isRailCell(occupancy, startKey)) return null;

  const visited = new Set<string>([startKey]);
  const queue: Array<{ key: string; dist: number }> = [{ key: startKey, dist: 0 }];

  while (queue.length > 0) {
    const head = queue.shift()!;
    const cell = parseKey(head.key);
    const o = occupancy.get(head.key);
    if (o?.kind === 'station' && !excludeDelivered.has(o.id)) {
      return { id: o.id, dist: head.dist };
    }
    const fromConns = connectionsFor(occupancy, head.key);
    for (const [dx, dy] of NEIGHBOR_DELTAS) {
      const side = sideFromDelta(dx, dy);
      if (side === null) continue;
      const nx = cell.x + dx;
      const ny = cell.y + dy;
      const k = cellKey(nx, ny);
      if (visited.has(k)) continue;
      const o2 = occupancy.get(k);
      if (!o2) continue;
      if (o2.kind === 'train') continue;
      const toConns = connectionsFor(occupancy, k);
      const fromHasSide = connsInclude(fromConns, side);
      const toHasSide = connsInclude(toConns, oppositeSide(side));
      if (!fromHasSide || !toHasSide) continue;
      visited.add(k);
      queue.push({ key: k, dist: head.dist + 1 });
    }
  }

  return null;
}
