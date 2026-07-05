/**
 * Stations: a small platform with a roof and an indicator post. We render
 * them as individual meshes (not instanced) because there are at most a
 * few dozen in MVP and we want each to look distinct.
 */

import { useGameStore } from '../game/store';

const HALF_GRID = 25;

export function StationMeshes(): JSX.Element {
  const stations = useGameStore((s) => s.stations);
  return (
    <>
      {Object.values(stations).map((st) => {
        const wx = st.x + 0.5 - HALF_GRID;
        const wy = st.y + 0.5 - HALF_GRID;
        return (
          <group key={st.id} position={[wx, 0, wy]}>
            <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.9, 0.5, 0.9]} />
              <meshStandardMaterial color="#facc15" />
            </mesh>
            {/* Roof */}
            <mesh position={[0, 0.65, 0]} castShadow>
              <boxGeometry args={[0.95, 0.05, 0.95]} />
              <meshStandardMaterial color="#7c2d12" />
            </mesh>
            {/* Indicator post */}
            <mesh position={[0, 0.45, 0.3]} castShadow>
              <cylinderGeometry args={[0.04, 0.04, 0.7, 8]} />
              <meshStandardMaterial color="#1e293b" />
            </mesh>
            <mesh position={[0, 0.78, 0.3]} castShadow>
              <sphereGeometry args={[0.08, 12, 8]} />
              <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={0.4} />
            </mesh>
          </group>
        );
      })}
    </>
  );
}
