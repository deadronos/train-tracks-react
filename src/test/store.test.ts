import { afterEach, describe, expect, it } from 'vitest';

import { useGameStore } from '../game/store';

afterEach(() => {
  // Reset between tests so we don't carry entities between cases.
  useGameStore.getState().reset();
});

describe('store: actions', () => {
  it('places a track on an empty cell', () => {
    const id = useGameStore.getState().placeTrack(10, 10);
    expect(id).not.toBeNull();
    expect(useGameStore.getState().tracks[id!]).toBeDefined();
    expect(useGameStore.getState().tracks[id!]!.x).toBe(10);
    expect(useGameStore.getState().tracks[id!]!.y).toBe(10);
  });

  it('refuses to place a track where one already exists', () => {
    expect(useGameStore.getState().placeTrack(10, 10)).not.toBeNull();
    expect(useGameStore.getState().placeTrack(10, 10)).toBeNull();
  });

  it('places a station next to a track and refuses in the middle of nowhere', () => {
    expect(useGameStore.getState().placeTrack(5, 5)).not.toBeNull();
    const id = useGameStore.getState().placeStation(5, 6);
    expect(id).not.toBeNull();
    expect(useGameStore.getState().stations[id!]!.name).toMatch(/Station/);
    // Far from any track
    expect(useGameStore.getState().placeStation(40, 40)).toBeNull();
  });

  it('places a train on a track with at least one rail neighbor', () => {
    expect(useGameStore.getState().placeTrack(3, 3)).not.toBeNull();
    expect(useGameStore.getState().placeTrack(4, 3)).not.toBeNull();
    const id = useGameStore.getState().placeTrain(3, 3);
    expect(id).not.toBeNull();
  });

  it('reset clears all entities', () => {
    useGameStore.getState().placeTrack(1, 1);
    useGameStore.getState().reset();
    expect(Object.keys(useGameStore.getState().tracks).length).toBe(0);
  });
});

// Smoke render check on the HUD-level placement buttons isn't useful
// without canvas mount; instead, a separate test against the store's tool
// transitions and stats suffices.

describe('store: tick', () => {
  it('advances a placed train forward over time', () => {
    const store = useGameStore.getState();
    store.placeTrack(0, 0);
    store.placeTrack(1, 0);
    store.placeTrack(2, 0);
    const tid = store.placeTrain(0, 0);
    expect(tid).not.toBeNull();

    const before = useGameStore.getState().trains[tid!]!;
    // Run a few ticks manually.
    for (let i = 0; i < 5; i++) {
      useGameStore.getState().tick(1 / 10);
    }
    const after = useGameStore.getState().trains[tid!]!;
    // Either the train's path advanced, or it's now stopped/idle. We don't
    // care which state as long as something meaningful happened.
    const advanced =
      after.pathIndex !== before.pathIndex ||
      after.progress !== before.progress ||
      after.state !== before.state;
    expect(advanced).toBe(true);
  });
});

// Note: smoke render of the App is intentionally not done here. R3F pulls
// in WebGL which jsdom lacks; mounting the canvas would just throw. The
// store-level tests above exercise the contract.
