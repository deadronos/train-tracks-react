/**
 * Ghost preview: while the user is in a placement mode, this component
 * draws a translucent copy of the relevant entity at the cell under the
 * cursor. Green when placement is allowed, red when not.
 *
 * For tracks: we render what `placeTrack` would actually create. The
 * current rotation index from the store is used only when there are no
 * rail neighbors — otherwise the auto-orient rules win.
 */

import { HALF_GRID, TRACK_ORIENTATIONS } from '../game/constants';
import { buildOccupancy } from '../game/occupancy';
import { computeTrackConnections } from '../game/placement';
import { useGameStore } from '../game/store';
import type { Side } from '../game/types';
import * as THREE from 'three';

const COLOR_OK = '#22c55e';
const COLOR_BAD = '#ef4444';

export function GhostPreview(): JSX.Element | null {
  const tool = useGameStore((s) => s.tool);
  const hover = useGameStore((s) => s.hover);
  const trackRotation = useGameStore((s) => s.trackRotation);

  if (!hover || tool === 'select') return null;

  const wx = hover.x + 0.5 - HALF_GRID;
  const wy = hover.y + 0.5 - HALF_GRID;
  const tint = hover.valid ? COLOR_OK : COLOR_BAD;

  if (tool === 'place-track') {
    return (
      <TrackGhost
        x={hover.x}
        z={hover.y}
        wx={wx}
        wy={wy}
        valid={hover.valid}
        trackRotation={trackRotation}
      />
    );
  }
  if (tool === 'place-station') {
    return (
      <group position={[wx, 0, wy]}>
        <mesh position={[0, 0.25, 0]}>
          <boxGeometry args={[0.9, 0.5, 0.9]} />
          <meshStandardMaterial color={tint} transparent opacity={0.5} />
        </mesh>
        <mesh position={[0, 0.65, 0]}>
          <boxGeometry args={[0.95, 0.05, 0.95]} />
          <meshStandardMaterial color="#7c2d12" transparent opacity={0.6} />
        </mesh>
        <OutlineBox x={wx} z={wy} valid={hover.valid} />
      </group>
    );
  }
  if (tool === 'place-train') {
    return (
      <group position={[wx, 0, wy]}>
        <mesh position={[0, 0.2, 0]}>
          <boxGeometry args={[0.4, 0.3, 0.7]} />
          <meshStandardMaterial color={tint} transparent opacity={0.5} />
        </mesh>
        <mesh position={[-1, 0.18, 0]}>
          <boxGeometry args={[0.4, 0.32, 0.7]} />
          <meshStandardMaterial color={tint} transparent opacity={0.4} />
        </mesh>
        <OutlineBox x={wx} z={wy} valid={hover.valid} />
      </group>
    );
  }
  return null;
}

interface TrackGhostProps {
  x: number;
  z: number;
  wx: number;
  wy: number;
  valid: boolean;
  trackRotation: number;
}

function TrackGhost(props: TrackGhostProps): JSX.Element {
  const { wx, wy, valid, x, z, trackRotation } = props;
  const tint = valid ? COLOR_OK : COLOR_BAD;
  const s = useGameStore.getState();
  const occ = buildOccupancy(s.tracks, s.stations, s.trains);
  const preferred = TRACK_ORIENTATIONS[trackRotation];
  const computed = computeTrackConnections(x, z, occ, preferred);
  if (!computed) {
    return (
      <group position={[wx, 0.03, wy]}>
        <mesh>
          <boxGeometry args={[1, 0.05, 1]} />
          <meshStandardMaterial color={COLOR_BAD} transparent opacity={0.4} />
        </mesh>
        <OutlineBox x={wx} z={wy} valid={false} />
      </group>
    );
  }
  const conns = [...computed].sort() as readonly Side[];
  return (
    <group position={[wx, 0.03, wy]}>
      <mesh>
        <boxGeometry args={[1, 0.05, 1]} />
        <meshStandardMaterial color={tint} transparent opacity={0.3} />
      </mesh>
      {/* Render each rail exactly as TrackInstanced does. */}
      {railSegments(conns).map((seg, i) => {
        const dx = seg.end[0] - seg.start[0];
        const dz = seg.end[1] - seg.start[1];
        const len = Math.hypot(dx, dz);
        const angle = Math.atan2(-dz, dx);
        return (
          <mesh
            key={`rail-${i}`}
            // Start at cell origin (0,0); the group is positioned in world
            // space already.
            position={[seg.start[0], 0.07, seg.start[1]]}
            rotation={[0, angle, 0]}
            scale={[len, 0.05, 0.06]}
          >
            <boxGeometry args={[1, 1, 1]} />
            <meshStandardMaterial color="#94a3b8" transparent opacity={0.7} />
          </mesh>
        );
      })}
      <OutlineBox x={wx} z={wy} valid={valid} />
    </group>
  );
}

interface Segment {
  start: [number, number];
  end: [number, number];
}

/**
 * Mirror of TrackInstanced.railSegments for the ghost preview. Local
 * cell coordinates.
 */
function railSegments(conns: readonly Side[]): Segment[] {
  const RAIL_GAP = 0.18;
  const sides = new Set(conns);
  const isStraightEW = sides.has('E') && sides.has('W') && !sides.has('N') && !sides.has('S');
  const isStraightNS = sides.has('N') && sides.has('S') && !sides.has('E') && !sides.has('W');
  if (isStraightEW) {
    return [
      { start: [0, -RAIL_GAP], end: [1, -RAIL_GAP] },
      { start: [0, +RAIL_GAP], end: [1, +RAIL_GAP] },
    ];
  }
  if (isStraightNS) {
    return [
      { start: [-RAIL_GAP, 0], end: [-RAIL_GAP, 1] },
      { start: [+RAIL_GAP, 0], end: [+RAIL_GAP, 1] },
    ];
  }
  // Corner — center origin.
  const CX = 0.5;
  const CZ = 0.5;
  const corner: Segment[] = [];
  for (const side of conns) {
    if (side === 'N') corner.push({ start: [CX, CZ], end: [CX, 0] });
    else if (side === 'S') corner.push({ start: [CX, CZ], end: [CX, 1] });
    else if (side === 'E') corner.push({ start: [CX, CZ], end: [1, CZ] });
    else if (side === 'W') corner.push({ start: [CX, CZ], end: [0, CZ] });
  }
  return corner;
}

function OutlineBox({ x, z, valid }: { x: number; z: number; valid: boolean }): JSX.Element {
  const c = valid ? COLOR_OK : COLOR_BAD;
  return (
    <lineSegments position={[x, 0.01, z]}>
      <edgesGeometry args={[new THREE.BoxGeometry(1, 0.1, 1)]} />
      <lineBasicMaterial color={c} />
    </lineSegments>
  );
}
