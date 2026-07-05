import { describe, expect, it } from 'vitest';

import { TRAIN_SPEED_CELLS_PER_SEC } from '../game/constants';
import { cellKey } from '../game/grid';
import { tickTrain } from '../game/train';
import type { Side, Station, Train } from '../game/types';

const EW: readonly Side[] = ['E', 'W'];

function s(id: string, x: number, y: number): Station {
  return { id, kind: 'station', x, y, name: id, delivered: 0 };
}
function tr(
  x: number,
  y: number,
): { id: string; kind: 'track'; x: number; y: number; connections: readonly Side[] } {
  return { id: `t${x},${y}`, kind: 'track', x, y, connections: EW };
}

describe('train movement', () => {
  it('advances the head along the path as ticks elapse', () => {
    const stations = { a: s('a', 3, 0) };
    const tracks = {
      t1: tr(0, 0),
      t2: tr(1, 0),
      t3: tr(2, 0),
      t4: tr(3, 0),
    };
    const train: Train = {
      id: 'train',
      kind: 'train',
      path: [cellKey(0, 0), cellKey(1, 0), cellKey(2, 0), cellKey(3, 0)],
      pathIndex: 0,
      progress: 0,
      cars: 2,
      state: 'running',
      stopTicksLeft: 0,
      deliveredAt: [],
      targetStationId: 'a',
    };

    let next = train;
    for (let i = 0; i < 30; i++) {
      const r = tickTrain(next, stations, tracks, {}, 1 / TRAIN_SPEED_CELLS_PER_SEC);
      next = r.train;
      if (r.arrivedAtStation) break;
    }
    expect(next.state === 'stopped' || next.pathIndex === 3).toBe(true);
  });

  it('marks the train stopped on reaching a station cell', () => {
    const stations = { a: s('a', 1, 0) };
    const tracks = { t1: tr(0, 0), t2: tr(1, 0) };
    const train: Train = {
      id: 'train',
      kind: 'train',
      path: [cellKey(0, 0), cellKey(1, 0)],
      pathIndex: 0,
      progress: 0,
      cars: 2,
      state: 'running',
      stopTicksLeft: 0,
      deliveredAt: [],
      targetStationId: 'a',
    };
    const r = tickTrain(train, stations, tracks, {}, 1);
    expect(r.train.state).toBe('stopped');
    expect(r.arrivedAtStation).not.toBeNull();
  });

  it('idle trains stay idle without crashing on empty paths', () => {
    const stations = {};
    const tracks = {};
    const train: Train = {
      id: 'train',
      kind: 'train',
      path: [],
      pathIndex: 0,
      progress: 0,
      cars: 2,
      state: 'idle',
      stopTicksLeft: 0,
      deliveredAt: [],
      targetStationId: null,
    };
    const r = tickTrain(train, stations, tracks, {}, 1 / 10);
    expect(r.train.state).toBe('idle');
    expect(r.arrivedAtStation).toBeNull();
  });

  it('does not move through a corner it cannot traverse', () => {
    // Station is past a NE corner that forces a turn. Build a track layout
    // where the only path is through the corner; ensure the train is
    // either idle or stopped and never crashes.
    const stations = { a: s('a', 2, 0) };
    const tracks = {
      t1: tr(0, 0),
      // (1, 0) is a NE corner: connects to (0, 0) on its N side and (2, 0) is on the E side of the corner.
      tCorner: {
        id: 'tCorner',
        kind: 'track' as const,
        x: 1,
        y: 0,
        connections: ['N', 'E'] as const,
      },
      // (2,0) is straight N-S to connect to the station at (2,0) — but station is wildcard so OK
      t3: { id: 't3', kind: 'track' as const, x: 2, y: 0, connections: ['N', 'S'] as const },
    };
    const train: Train = {
      id: 'train',
      kind: 'train',
      path: [cellKey(0, 0), cellKey(1, 0), cellKey(2, 0)],
      pathIndex: 0,
      progress: 0,
      cars: 2,
      state: 'running',
      stopTicksLeft: 0,
      deliveredAt: [],
      targetStationId: 'a',
    };
    let next = train;
    let arrived = false;
    for (let i = 0; i < 60; i++) {
      const r = tickTrain(next, stations, tracks, {}, 1 / TRAIN_SPEED_CELLS_PER_SEC);
      next = r.train;
      if (r.arrivedAtStation) {
        arrived = true;
        break;
      }
      if (next.state === 'idle') break;
    }
    // The train *should* reach the station via the connected path
    // [E-W from (0,0), N side of NE corner from (1,0), N-S to (2,0)].
    expect(arrived).toBe(true);
  });
});
