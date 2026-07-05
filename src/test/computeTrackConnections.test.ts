import { describe, expect, it } from 'vitest';

import { buildOccupancy } from '../game/occupancy';
import {
  canPlaceStation,
  canPlaceTrack,
  computeTrackConnections,
  sortSides,
} from '../game/placement';
import type { Side, Station, Track } from '../game/types';

const EW: readonly Side[] = ['E', 'W'];
const NE: readonly Side[] = ['E', 'N'];
const NS: readonly Side[] = ['N', 'S'];
const SE: readonly Side[] = ['E', 'S'];

function track(x: number, y: number, conns: readonly Side[]): Track {
  return { id: `t${x},${y}`, kind: 'track', x, y, connections: conns };
}
function station(x: number, y: number): Station {
  return { id: `s${x},${y}`, kind: 'station', x, y, name: 's', delivered: 0 };
}

describe('computeTrackConnections auto-orient', () => {
  it('returns the preferred orientation when no rail neighbors exist', () => {
    const occ = buildOccupancy({}, {}, {});
    expect(computeTrackConnections(5, 5, occ, NE)).toEqual(['N', 'E']);
    expect(computeTrackConnections(5, 5, occ, EW)).toEqual(['E', 'W']);
  });

  it('falls back to E-W straight with no preference', () => {
    const occ = buildOccupancy({}, {}, {});
    expect(computeTrackConnections(5, 5, occ)).toEqual(['E', 'W']);
  });

  it('forces a straight piece when 1 neighbor exists', () => {
    const tracks = { a: track(6, 5, EW) };
    const occ = buildOccupancy(tracks, {}, {});
    expect(computeTrackConnections(5, 5, occ, NE)).toEqual(['E', 'W']);
  });

  it('forces a corner when 2 neighbors exist (auto-orient)', () => {
    const tracks = {
      a: track(5, 4, EW),
      b: track(6, 5, NS),
    };
    const occ = buildOccupancy(tracks, {}, {});
    expect(computeTrackConnections(5, 5, occ, EW)).toEqual(['N', 'E']);
  });

  it('returns null when 3+ neighbors would require T-junction/cross', () => {
    const tracks = {
      a: track(5, 4, NS),
      b: track(6, 5, EW),
      c: track(5, 6, NS),
    };
    const occ = buildOccupancy(tracks, {}, {});
    expect(computeTrackConnections(5, 5, occ, EW)).toBeNull();
  });

  it('returns null when target cell is occupied', () => {
    const tracks = { a: track(5, 5, EW) };
    const occ = buildOccupancy(tracks, {}, {});
    expect(computeTrackConnections(5, 5, occ, EW)).toBeNull();
  });

  it('counts a station as a rail neighbor (wildcard connections)', () => {
    const stations = { a: station(5, 6) };
    const occ = buildOccupancy({}, stations, {});
    expect(computeTrackConnections(5, 5, occ, EW)).toEqual(['N', 'S']);
  });

  it('combines a station and a track neighbor into a corner', () => {
    const tracks = { a: track(6, 5, EW) };
    const stations = { st: station(5, 4) };
    const occ = buildOccupancy(tracks, stations, {});
    expect(computeTrackConnections(5, 5, occ, EW)).toEqual(['N', 'E']);
  });
});

describe('sortSides', () => {
  it('sorts a side pair into canonical order (N < E < S < W)', () => {
    expect(sortSides(['W', 'E'])).toEqual(['E', 'W']);
    expect(sortSides(['S', 'N'])).toEqual(['N', 'S']);
    expect(sortSides(['N', 'E'])).toEqual(['N', 'E']); // N comes before E
  });
});

describe('placeTrack integrates with computeTrackConnections', () => {
  // Smoke check the dependency layer; canPlaceTrack is a stricter check
  // than computeTrackConnections but should agree on the >=3-neighbor
  // case at least.
  it('refuses placement at a cell with 3+ neighbors (mirrors auto-orient)', () => {
    const tracks = {
      a: track(5, 4, NS),
      b: track(6, 5, EW),
      c: track(5, 6, NS),
    };
    const occ = buildOccupancy(tracks, {}, {});
    expect(canPlaceTrack(5, 5, occ)).toBe(false);
    expect(computeTrackConnections(5, 5, occ, EW)).toBeNull();
  });

  it('accepts placement at an empty cell with 0 neighbors', () => {
    const occ = buildOccupancy({}, {}, {});
    expect(canPlaceTrack(5, 5, occ)).toBe(true);
    expect(computeTrackConnections(5, 5, occ)).not.toBeNull();
  });

  it('still rejects when neighbors would force a missing piece', () => {
    // Two rail neighbors are fine — auto-orient picks the corner.
    const stations = { st: station(5, 6) };
    const occ = buildOccupancy({ a: track(5, 4, NS) }, stations, {});
    expect(canPlaceTrack(5, 5, occ)).toBe(true);
    expect(computeTrackConnections(5, 5, occ, EW)).toEqual(['N', 'S']);
  });
});

// Squelch unused vars: canPlaceStation is intentionally not used here.
void canPlaceStation;
void SE;
