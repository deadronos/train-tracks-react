/**
 * Trains: per-train mesh group. Each car is positioned by reading the
 * train's path and interpolating between the head's current cell and the
 * next waypoint.
 *
 * The engine leads; carriages trail at 1-cell spacing along the path.
 *
 * See train.ts for path semantics.
 */

import { useMemo } from 'react';

import { useGameStore } from '../game/store';
import { parseKey } from '../game/grid';
import type { Train } from '../game/types';

const HALF_GRID = 25;

export function TrainMeshes(): JSX.Element {
  const trains = useGameStore((s) => s.trains);
  return (
    <>
      {Object.values(trains).map((train) => (
        <TrainMesh key={train.id} train={train} />
      ))}
    </>
  );
}

interface CarPos {
  x: number;
  z: number;
  angle: number;
}

function TrainMesh({ train }: { train: Train }): JSX.Element {
  const positions = useMemo(() => computeCarPositions(train), [train]);

  return (
    <group>
      {positions.map((p, i) => (
        <group key={i} position={[p.x, 0, p.z]} rotation={[0, p.angle, 0]}>
          {i === 0 ? <EngineCar /> : <CarriageCar />}
        </group>
      ))}
    </group>
  );
}

function EngineCar(): JSX.Element {
  return (
    <>
      {/* Body */}
      <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.4, 0.3, 0.7]} />
        <meshStandardMaterial color="#dc2626" />
      </mesh>
      {/* Cabin */}
      <mesh position={[0, 0.4, 0.18]} castShadow>
        <boxGeometry args={[0.34, 0.18, 0.3]} />
        <meshStandardMaterial color="#7f1d1d" />
      </mesh>
      {/* Smokestack */}
      <mesh position={[0, 0.55, -0.18]} castShadow>
        <cylinderGeometry args={[0.06, 0.08, 0.16, 10]} />
        <meshStandardMaterial color="#1f2937" />
      </mesh>
      {/* Wheels */}
      <mesh position={[0.22, 0.06, 0.2]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.08, 0.08, 0.06, 12]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh position={[-0.22, 0.06, 0.2]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.08, 0.08, 0.06, 12]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh position={[0.22, 0.06, -0.2]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.08, 0.08, 0.06, 12]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh position={[-0.22, 0.06, -0.2]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.08, 0.08, 0.06, 12]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
    </>
  );
}

function CarriageCar(): JSX.Element {
  return (
    <>
      <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.4, 0.32, 0.7]} />
        <meshStandardMaterial color="#2563eb" />
      </mesh>
      <mesh position={[0, 0.18, 0.36]} castShadow>
        <boxGeometry args={[0.36, 0.18, 0.02]} />
        <meshStandardMaterial color="#bfdbfe" />
      </mesh>
      <mesh position={[0, 0.18, -0.36]} castShadow>
        <boxGeometry args={[0.36, 0.18, 0.02]} />
        <meshStandardMaterial color="#bfdbfe" />
      </mesh>
      <mesh position={[0.22, 0.06, 0.2]} castShadow>
        <cylinderGeometry args={[0.07, 0.07, 0.06, 12]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh position={[-0.22, 0.06, 0.2]} castShadow>
        <cylinderGeometry args={[0.07, 0.07, 0.06, 12]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh position={[0.22, 0.06, -0.2]} castShadow>
        <cylinderGeometry args={[0.07, 0.07, 0.06, 12]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh position={[-0.22, 0.06, -0.2]} castShadow>
        <cylinderGeometry args={[0.07, 0.07, 0.06, 12]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
    </>
  );
}

/**
 * Compute each car's interpolated world position. For car index k:
 *   - the car trails the head by k cells along the path
 *   - its progress matches the head's progress (same interpolation)
 *   - if pathIndex - k < 0 the car sits at path[0]
 *
 * Returns positions in world space with an angle aligned to the local
 * path direction so engine meshes face forward.
 */
function computeCarPositions(train: Train): CarPos[] {
  const out: CarPos[] = [];
  if (train.path.length === 0) return out;

  const cellWorld = (cx: number, cy: number): { x: number; z: number } => ({
    x: cx + 0.5 - HALF_GRID,
    z: cy + 0.5 - HALF_GRID,
  });

  for (let k = 0; k < train.cars; k++) {
    const aIdx = Math.max(0, train.pathIndex - k);
    const bIdx = Math.min(train.path.length - 1, train.pathIndex - k + 1);
    const a = parseKey(train.path[aIdx]!);
    const b = parseKey(train.path[bIdx]!);
    const aPos = cellWorld(a.x, a.y);
    const bPos = cellWorld(b.x, b.y);
    const t = bIdx === aIdx ? 0 : train.progress;
    const x = aPos.x + (bPos.x - aPos.x) * t;
    const z = aPos.z + (bPos.z - aPos.z) * t;
    const dx = bPos.x - aPos.x;
    const dz = bPos.z - aPos.z;
    const angle = Math.atan2(dz, dx);
    out.push({ x, z, angle });
  }
  return out;
}
