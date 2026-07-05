/**
 * The Canvas + scene assembly. Brings together ground, tracks, stations,
 * trains, ghost preview, simulation ticker, and a top-down camera.
 *
 * Camera: orthographic, top-down. The canvas fills its container.
 *
 * Controls: pan (right- or middle-drag), zoom (wheel). Rotation is locked
 * because we want a pure top-down view in MVP.
 */

import { OrbitControls } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { useEffect } from 'react';

import { GhostPreview } from './GhostPreview';
import { Ground } from './Ground';
import { SimulationTicker } from './SimulationTicker';
import { StationMeshes } from './StationMeshes';
import { TrackInstanced } from './TrackInstanced';
import { TrainMeshes } from './TrainMeshes';
import { useFitCamera } from './useFitCamera';
import { useGameStore } from '../game/store';

function CameraSetup(): null {
  useFitCamera();
  return null;
}

export function GameWorld(): JSX.Element {
  // Keyboard: Esc cancels placement; R / Tab cycle the track rotation
  // while in place-track mode.
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      const store = useGameStore.getState();
      if (ev.key === 'Escape') {
        store.setTool('select');
        return;
      }
      if ((ev.key === 'r' || ev.key === 'R' || ev.key === 'Tab') && store.tool === 'place-track') {
        // Prevent Tab from moving focus while we're rotating.
        ev.preventDefault();
        store.cycleTrackRotation();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <Canvas
      orthographic
      camera={{ position: [0, 100, 0], zoom: 1, near: 0.1, far: 1000 }}
      onContextMenu={(e) => {
        // Right-click is reserved for "cancel placement"; suppress the
        // browser menu over the canvas.
        e.preventDefault();
      }}
    >
      <CameraSetup />
      <ambientLight intensity={0.7} />
      <directionalLight
        position={[10, 30, 10]}
        intensity={1.2}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <Ground />
      <TrackInstanced />
      <StationMeshes />
      <TrainMeshes />
      <GhostPreview />
      <SimulationTicker />
      <OrbitControls
        makeDefault
        enableRotate={false}
        enablePan
        enableZoom
        screenSpacePanning
        mouseButtons={{
          LEFT: undefined as unknown as number,
          MIDDLE: 1, // THREE.MOUSE.PAN
          RIGHT: 2, // THREE.MOUSE.PAN
        }}
        touches={{ ONE: undefined as unknown as number, TWO: 1 }}
        maxZoom={2}
        minZoom={0.2}
      />
    </Canvas>
  );
}
