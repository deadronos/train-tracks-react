/**
 * The simulation ticker: a R3F-bound component that calls
 * `useGameStore.getState().tick(dt)` on every frame, using a fixed
 * timestep accumulator so movement is decoupled from the frame rate.
 */

import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';

import { TICK_DT } from '../game/constants';
import { useGameStore } from '../game/store';

export function SimulationTicker(): null {
  const acc = useRef(0);
  useFrame((_state, dt) => {
    // Clamp dt so a stalled tab doesn't jump the world into chaos.
    const step = Math.min(dt, 0.1);
    acc.current += step;
    const store = useGameStore.getState();
    while (acc.current >= TICK_DT) {
      store.tick(TICK_DT);
      acc.current -= TICK_DT;
    }
  });
  return null;
}
