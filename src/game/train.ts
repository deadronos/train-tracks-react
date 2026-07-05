/**
 * Train tick logic — pure, deterministic.
 *
 * A train's state lives entirely in a `Train` object plus an occupancy
 * snapshot. This module contains the math; the store drives it.
 */

import { STOP_DURATION_S, TICK_DT, TRAIN_SPEED_CELLS_PER_SEC } from './constants';
import { cellKey, parseKey } from './grid';
import { buildOccupancy, type Occupancy } from './occupancy';
import type { Side, Station, Train } from './types';
import { findPath, nearestStation } from './pathfinding';

/**
 * Result of advancing a single train by `dt` simulation seconds.
 */
export interface TrainTick {
  /** Updated train object (immutable; replace, don't mutate). */
  train: Train;
  /** True when the head arrived at a station cell this tick. */
  arrivedAtStation: Station | null;
  /** True when pathfinding failed and the train idled. */
  idle: boolean;
}

/**
 * Minimal track shape required by the train helpers: cell + connections.
 */
export interface MiniTrack {
  id: string;
  kind: 'track';
  x: number;
  y: number;
  connections: readonly Side[];
}

/**
 * Build the rail-graph occupancy used by pathfinding. Trains treat each
 * other as obstacles, so we *exclude* the train being ticked from the
 * graph when planning its own route.
 */
export function occupancyForTrainPlan(
  allStations: Readonly<Record<string, Station>>,
  allTracks: Readonly<Record<string, MiniTrack>>,
  trains: Readonly<Record<string, Train>>,
  selfTrainId: string,
): Occupancy {
  const trimmedTrains: Record<string, Train> = {};
  for (const id in trains) {
    if (id === selfTrainId) continue;
    trimmedTrains[id] = trains[id]!;
  }
  const trimmedTracks: Record<string, MiniTrack> = {};
  for (const id in allTracks) {
    trimmedTracks[id] = allTracks[id]!;
  }
  return buildOccupancy(trimmedTracks, allStations, trimmedTrains);
}

/**
 * Plan (or re-plan) a train's path. If the train already has a remaining
 * path that brings it to the target station, we keep it; otherwise we
 * recompute. The function also handles the "no reachable station" case by
 * marking the train idle.
 */
export function planTrain(
  train: Train,
  stations: Readonly<Record<string, Station>>,
  tracks: Readonly<Record<string, MiniTrack>>,
  trains: Readonly<Record<string, Train>>,
): Train {
  const occupancy = occupancyForTrainPlan(stations, tracks, trains, train.id);
  const headKey = train.path[train.pathIndex];
  if (!headKey) {
    return { ...train, state: 'idle' };
  }
  const head = parseKey(headKey);

  // If we already have a path with at least one more step AND that path
  // terminates at the target station, leave it alone. We re-plan only on
  // (a) no path, (b) no target, (c) arrived, (d) target gone.
  if (train.targetStationId && stations[train.targetStationId] && train.path.length > 0) {
    const lastKey = train.path[train.path.length - 1]!;
    const last = parseKey(lastKey);
    const targetStation = stations[train.targetStationId]!;
    if (last.x === targetStation.x && last.y === targetStation.y) {
      return train;
    }
  }

  // No current target or target is gone: pick a new one.
  const candidates = nearestStation(head, occupancy, new Set(train.deliveredAt));

  if (!candidates) {
    // No reachable station at all.
    return { ...train, state: 'idle', targetStationId: null };
  }

  const target = stations[candidates.id]!;
  const plan = findPath(head, { x: target.x, y: target.y }, occupancy);
  if (!plan.found || plan.keys.length === 0) {
    return { ...train, state: 'idle', targetStationId: null };
  }

  // Reset pathIndex to 0; the head is at plan.keys[0].
  const deliveredAt = new Set(train.deliveredAt);
  deliveredAt.delete(candidates.id);
  return {
    ...train,
    path: plan.keys,
    pathIndex: 0,
    progress: 0,
    state: 'running',
    targetStationId: target.id,
    deliveredAt: Array.from(deliveredAt),
  };
}

/**
 * Advance a train by `dt` seconds. Pure: returns a new `Train` object and
 * any side-effects (a station delivery event) the caller should commit.
 */
export function tickTrain(
  train: Train,
  stations: Readonly<Record<string, Station>>,
  tracks: Readonly<Record<string, MiniTrack>>,
  trains: Readonly<Record<string, Train>>,
  dt: number,
): TrainTick {
  // Idle trains stay idle until something re-plans them.
  if (train.state === 'idle') {
    // Try to recover a plan each tick — if the player places new track
    // nearby, the train will start moving again.
    const plan = planTrain(train, stations, tracks, trains);
    return { train: plan, arrivedAtStation: null, idle: plan.state === 'idle' };
  }

  // If we're stopped, count down and don't move.
  if (train.state === 'stopped') {
    const next = train.stopTicksLeft - 1;
    if (next <= 0) {
      // Stop finished: clear the target, clear deliveredAt, and re-plan.
      const nextTrain: Train = {
        ...train,
        stopTicksLeft: 0,
        deliveredAt: [...train.deliveredAt, train.targetStationId ?? ''].filter(Boolean),
        targetStationId: null,
      };
      const plan = planTrain(nextTrain, stations, tracks, trains);
      return { train: plan, arrivedAtStation: null, idle: plan.state === 'idle' };
    }
    return {
      train: { ...train, stopTicksLeft: next },
      arrivedAtStation: null,
      idle: false,
    };
  }

  // state === 'running'
  // Re-plan check: did the target disappear, or did the path become invalid?
  const targetStation = train.targetStationId ? stations[train.targetStationId] : null;
  if (!targetStation) {
    const plan = planTrain(train, stations, tracks, trains);
    return { train: plan, arrivedAtStation: null, idle: plan.state === 'idle' };
  }

  // Have we arrived at the end of our path?
  if (train.pathIndex >= train.path.length - 1) {
    // Head is on the station cell. Transition to "stopped".
    return {
      train: {
        ...train,
        state: 'stopped',
        stopTicksLeft: Math.max(1, Math.round(STOP_DURATION_S / TICK_DT)),
        progress: 0,
      },
      arrivedAtStation: targetStation,
      idle: false,
    };
  }

  // Advance one sub-cell.
  const cellsPerTick = TRAIN_SPEED_CELLS_PER_SEC * dt;
  let { pathIndex, progress } = train;
  progress += cellsPerTick;
  while (progress >= 1 && pathIndex < train.path.length - 1) {
    progress -= 1;
    pathIndex += 1;
  }

  // Did we just step onto the target station?
  const newHeadKey = train.path[pathIndex];
  const arrivedAtStation: Station | null =
    newHeadKey && newHeadKey === cellKey(targetStation.x, targetStation.y) ? targetStation : null;

  if (arrivedAtStation) {
    return {
      train: {
        ...train,
        pathIndex,
        progress: 0,
        state: 'stopped',
        stopTicksLeft: Math.max(1, Math.round(STOP_DURATION_S / TICK_DT)),
      },
      arrivedAtStation,
      idle: false,
    };
  }

  return {
    train: { ...train, pathIndex, progress },
    arrivedAtStation: null,
    idle: false,
  };
}

// (STOP_DURATION_S is imported above; re-importing would just be noise.)
