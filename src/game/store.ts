/**
 * Global game state — a single Zustand store.
 *
 * See spec.md §7. The store wraps the pure helpers from
 * `placement.ts`, `pathfinding.ts`, and `train.ts` and exposes a single
 * `tick(dt)` entrypoint that advances the simulation.
 */

import { create } from 'zustand';

import { DEFAULT_CAR_COUNT, TRACK_ORIENTATIONS, TRACK_ORIENTATION_COUNT } from './constants';
import { cellKey } from './grid';
import { buildOccupancy } from './occupancy';
import {
  canPlaceStation,
  canPlaceTrain,
  canPlaceTrack,
  computeTrackConnections,
  type TrackOrientation,
} from './placement';
import { tickTrain } from './train';
import type { Station, Tool, Track, Train } from './types';

export interface Hover {
  x: number;
  y: number;
  valid: boolean;
}

interface StoreState {
  tracks: Record<string, Track>;
  stations: Record<string, Station>;
  trains: Record<string, Train>;
  tool: Tool;
  hover: Hover | null;
  selected: string | null;
  /**
   * The user's currently-selected track orientation. Cycles through the 6
   * shapes defined in constants.ts when `R` (or `Tab`) is pressed. When
   * placing a track adjacent to existing rails, the auto-orient algorithm
   * (computeTrackConnections) wins — this index only chooses the shape
   * when there are no rail neighbors.
   */
  trackRotation: number;
  /** Monotonic id counter; survives reset() so ids don't collide visually. */
  _nextId: number;

  setTool: (t: Tool) => void;
  setHover: (h: Hover | null) => void;
  cycleTrackRotation: () => void;
  reset: () => void;

  placeTrack: (x: number, y: number) => string | null;
  placeStation: (x: number, y: number) => string | null;
  placeTrain: (x: number, y: number) => string | null;

  tick: (dt: number) => void;
}

function bumpId(state: StoreState): number {
  return state._nextId + 1;
}

/**
 * Pick the track's first-step neighbor. Picks a station first if any
 * neighbor is one (so the train visibly heads toward a destination),
 * otherwise any track neighbor.
 */
function pickFirstStep(
  x: number,
  y: number,
  sides: readonly string[],
  occupancy: ReturnType<typeof buildOccupancy>,
): { x: number; y: number } | null {
  let stationStep: { x: number; y: number } | null = null;
  let trackStep: { x: number; y: number } | null = null;
  for (const side of sides) {
    const delta = side === 'N' ? [0, -1] : side === 'E' ? [1, 0] : side === 'S' ? [0, 1] : [-1, 0];
    const nx = x + delta[0]!;
    const ny = y + delta[1]!;
    const k = cellKey(nx, ny);
    const o = occupancy.get(k);
    if (o?.kind === 'station') {
      stationStep = { x: nx, y: ny };
      break;
    }
    if (o?.kind === 'track' && !trackStep) {
      trackStep = { x: nx, y: ny };
    }
  }
  return stationStep ?? trackStep;
}

export const useGameStore = create<StoreState>((set, get) => ({
  tracks: {},
  stations: {},
  trains: {},
  tool: 'select',
  hover: null,
  selected: null,
  trackRotation: 0,
  _nextId: 1,

  setTool: (t) => set({ tool: t }),
  setHover: (h) => set({ hover: h }),
  cycleTrackRotation: () =>
    set((s) => ({ trackRotation: (s.trackRotation + 1) % TRACK_ORIENTATION_COUNT })),
  reset: () =>
    set((s) => ({
      tracks: {},
      stations: {},
      trains: {},
      tool: 'select',
      hover: null,
      selected: null,
      trackRotation: 0,
      _nextId: bumpId(s),
    })),

  placeTrack: (x, y) => {
    const state = get();
    const occupancy = buildOccupancy(state.tracks, state.stations, state.trains);
    if (!canPlaceTrack(x, y, occupancy)) return null;
    const preferred: TrackOrientation | undefined = TRACK_ORIENTATIONS[state.trackRotation];
    const conns = computeTrackConnections(x, y, occupancy, preferred);
    if (!conns) return null;
    const id = `e${state._nextId}`;
    const track: Track = {
      id,
      kind: 'track',
      x,
      y,
      connections: [...conns].sort() as readonly (typeof conns)[number][],
    };
    set((s) => ({
      tracks: { ...s.tracks, [id]: track },
      _nextId: bumpId(s),
    }));
    return id;
  },

  placeStation: (x, y) => {
    const state = get();
    const occupancy = buildOccupancy(state.tracks, state.stations, state.trains);
    if (!canPlaceStation(x, y, occupancy)) return null;
    const id = `e${state._nextId}`;
    const idx = Object.keys(state.stations).length + 1;
    const station: Station = {
      id,
      kind: 'station',
      x,
      y,
      name: `Station ${idx}`,
      delivered: 0,
    };
    set((s) => ({
      stations: { ...s.stations, [id]: station },
      _nextId: bumpId(s),
    }));
    return id;
  },

  placeTrain: (x, y) => {
    const state = get();
    const occupancy = buildOccupancy(state.tracks, state.stations, state.trains);
    if (!canPlaceTrain(x, y, occupancy)) return null;

    // Pick the first-step neighbor: a station if adjacent, else any
    // track. The head's track determines which sides are reachable; we
    // pick the matching neighbor to seed the path.
    const trackOccupant = occupancy.get(cellKey(x, y));
    if (!trackOccupant || trackOccupant.kind !== 'track') return null;
    const sides = trackOccupant.connections;
    const step = pickFirstStep(x, y, sides as readonly string[], occupancy);
    if (!step) return null;

    const id = `e${state._nextId}`;
    const path = [cellKey(x, y), cellKey(step.x, step.y)];
    const train: Train = {
      id,
      kind: 'train',
      path,
      pathIndex: 0,
      progress: 0,
      cars: DEFAULT_CAR_COUNT,
      state: 'running',
      stopTicksLeft: 0,
      deliveredAt: [],
      targetStationId: null,
    };
    set((s) => ({
      trains: { ...s.trains, [id]: train },
      _nextId: bumpId(s),
    }));
    return id;
  },

  tick: (dt) => {
    const state = get();
    const trains = state.trains;
    const next: Record<string, Train> = {};
    const stationDeliveries = new Map<string, number>();

    for (const id in trains) {
      const result = tickTrain(trains[id]!, state.stations, state.tracks, state.trains, dt);
      next[id] = result.train;
      if (result.arrivedAtStation) {
        stationDeliveries.set(
          result.arrivedAtStation.id,
          (stationDeliveries.get(result.arrivedAtStation.id) ?? 0) + 1,
        );
      }
    }

    let updatedStations = state.stations;
    if (stationDeliveries.size > 0) {
      updatedStations = { ...state.stations };
      for (const [id, count] of stationDeliveries) {
        const cur = updatedStations[id];
        if (cur) {
          updatedStations[id] = { ...cur, delivered: cur.delivered + count };
        }
      }
    }

    if (next === trains && updatedStations === state.stations) return;
    set({ trains: next, stations: updatedStations });
  },
}));

/** Convenience selectors. */
export const selectTracks = (s: StoreState): Track[] => Object.values(s.tracks);
export const selectStations = (s: StoreState): Station[] => Object.values(s.stations);
export const selectTrains = (s: StoreState): Train[] => Object.values(s.trains);
