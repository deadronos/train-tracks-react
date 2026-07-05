import { describe, expect, it } from 'vitest';

import { buildOccupancy } from '../game/occupancy';
import { canPlaceStation, canPlaceTrack, canPlaceTrain } from '../game/placement';
import type { Side, Station, Track } from '../game/types';

const EW: readonly Side[] = ['E', 'W'];
const NE: readonly Side[] = ['E', 'N'];
const NS: readonly Side[] = ['N', 'S'];

function track(x: number, y: number, connections: readonly Side[] = EW): Track {
  return { id: `t${x},${y}`, kind: 'track', x, y, connections };
}
function station(x: number, y: number): Station {
  return {
    id: `s${x},${y}`,
    kind: 'station',
    x,
    y,
    name: 's',
    delivered: 0,
  };
}

describe('placement: tracks', () => {
  it('allows placement on an empty in-bounds cell', () => {
    const occ = buildOccupancy({}, {}, {});
    expect(canPlaceTrack(5, 5, occ)).toBe(true);
  });

  it('forbids out-of-bounds cells', () => {
    const occ = buildOccupancy({}, {}, {});
    expect(canPlaceTrack(-1, 0, occ)).toBe(false);
    expect(canPlaceTrack(50, 0, occ)).toBe(false);
  });

  it('forbids cells already containing a track', () => {
    const occ = buildOccupancy({ a: track(3, 3) }, {}, {});
    expect(canPlaceTrack(3, 3, occ)).toBe(false);
  });

  it('forbids cells occupied by a station', () => {
    const stations = { a: station(3, 3) };
    const occ = buildOccupancy({}, stations, {});
    expect(canPlaceTrack(3, 3, occ)).toBe(false);
  });

  it('refuses placement at a cell with 3+ rail neighbors (no T-junction yet)', () => {
    // Cell (5, 5) has neighbors on N (5, 4), E (6, 5), S (5, 6) all rail.
    const tracks = {
      a: track(5, 4, NS),
      b: track(6, 5, EW),
      c: track(5, 6, NS),
    };
    const occ = buildOccupancy(tracks, {}, {});
    expect(canPlaceTrack(5, 5, occ)).toBe(false);
  });

  it('accepts placement at a cell with 0 neighbors (autoorient chooses default)', () => {
    const occ = buildOccupancy({}, {}, {});
    expect(canPlaceTrack(10, 10, occ)).toBe(true);
  });
});

describe('placement: stations', () => {
  it('requires an empty cell', () => {
    const tracks = { a: track(5, 5) };
    const occ = buildOccupancy(tracks, {}, {});
    expect(canPlaceStation(4, 4, occ)).toBe(false); // not adjacent
  });

  it('requires an adjacent track tile', () => {
    const tracks = { a: track(5, 5) };
    const occ = buildOccupancy(tracks, {}, {});
    expect(canPlaceStation(5, 4, occ)).toBe(true);
    expect(canPlaceStation(4, 5, occ)).toBe(true);
  });

  it('rejects when adjacent cell is itself a station', () => {
    const stations = { a: station(5, 5) };
    const occ = buildOccupancy({}, stations, {});
    expect(canPlaceStation(5, 4, occ)).toBe(false);
  });
});

describe('placement: trains', () => {
  it('requires a track tile at the head cell AND at least one rail neighbor', () => {
    const tracks = { a: track(5, 5), b: track(5, 6) };
    const occ = buildOccupancy(tracks, {}, {});
    expect(canPlaceTrain(5, 5, occ)).toBe(true);

    const isolated = { only: track(5, 5) };
    const occIsolated = buildOccupancy(isolated, {}, {});
    expect(canPlaceTrain(5, 5, occIsolated)).toBe(false);

    expect(canPlaceTrain(5, 4, occ)).toBe(false);
  });

  it('a track whose connections exclude all neighbors still satisfies canPlaceTrain (the rule only checks adjacency)', () => {
    // canPlaceTrain doesn't yet differentiate by connection shape — it
    // checks adjacency. The store's placeTrain filter then picks a
    // matching neighbor based on connections.
    const tracks = { a: track(5, 5, NE), b: track(5, 6, NE) };
    const occ = buildOccupancy(tracks, {}, {});
    expect(canPlaceTrain(5, 5, occ)).toBe(true);
  });
});
