/**
 * Instanced rendering of all track tiles, split by orientation.
 *
 * Six possible shapes (defined in constants.ts) are rendered as their own
 * `<instancedMesh>`. We group tracks by orientation index so the GPU
 * only batches calls into a handful of buckets instead of one mesh per
 * tile.
 *
 * Visual contract:
 *   - straight E-W / N-S: two parallel rails across the cell.
 *   - corner NE / NW / SE / SW: an L-shaped rail from cell center to the
 *     two indicated edges, meeting at a small "switch" plate.
 *   - the cell bed is a thin slab covering the whole tile.
 */

import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

import {
  CELL_SIZE,
  HALF_GRID,
  TRACK_ORIENTATIONS,
  TRACK_ORIENTATION_COUNT,
} from '../game/constants';
import { useGameStore } from '../game/store';
import type { Side } from '../game/types';

const MAX_PER_ORIENTATION = 4096;
const BED_COLOR = '#475569';
const RAIL_COLOR = '#94a3b8';
const SWITCH_COLOR = '#1f2937';
const RAIL_GAP = 0.18;
const RAIL_THICKNESS = 0.05;
const RAIL_HALF_LEN = 0.5;

export function TrackInstanced(): JSX.Element {
  return (
    <group>
      <TrackBeds />
      <TrackRails />
      <TrackSwitches />
    </group>
  );
}

/**
 * For each track in the store, look up its orientation index and return
 * the helper struct used by the three sub-components. Centralized here so
 * the rendering code only has to deal with one shape of data.
 */
function useTrackBuckets(): { idx: number; x: number; y: number }[] {
  const tracks = useGameStore((s) => s.tracks);
  return useMemo(() => {
    const out: { idx: number; x: number; y: number }[] = [];
    for (const id in tracks) {
      const t = tracks[id]!;
      const conns = [...t.connections].sort();
      const idx = findOrientationIndex(conns as [Side, Side]);
      if (idx < 0) continue;
      out.push({ idx, x: t.x, y: t.y });
    }
    return out;
  }, [tracks]);
}

/** Per-orientation sleeper-slab bed: full cell coverage. */
function TrackBeds(): JSX.Element {
  const buckets = useTrackBuckets();
  const refs = useRef<Array<THREE.InstancedMesh | null>>([]);
  refs.current.length = TRACK_ORIENTATION_COUNT;
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    const counts: number[] = new Array(TRACK_ORIENTATION_COUNT).fill(0);
    for (const b of buckets) {
      const mesh = refs.current[b.idx];
      if (!mesh) continue;
      const wx = b.x + 0.5 - HALF_GRID;
      const wy = b.y + 0.5 - HALF_GRID;
      dummy.position.set(wx, 0.02, wy);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      const slot = counts[b.idx] ?? 0;
      mesh.setMatrixAt(slot, dummy.matrix);
      counts[b.idx] = slot + 1;
    }
    for (let i = 0; i < TRACK_ORIENTATION_COUNT; i++) {
      const mesh = refs.current[i];
      if (mesh) {
        mesh.count = counts[i] ?? 0;
        mesh.instanceMatrix.needsUpdate = true;
      }
    }
  }, [buckets, dummy]);

  return (
    <>
      {TRACK_ORIENTATIONS.map((pair, i) => (
        <instancedMesh
          key={`bed-${pair[0]}-${pair[1]}`}
          ref={(el) => {
            refs.current[i] = el;
          }}
          args={[undefined, undefined, MAX_PER_ORIENTATION]}
          frustumCulled={false}
        >
          <boxGeometry args={[CELL_SIZE, 0.05, CELL_SIZE]} />
          <meshStandardMaterial color={BED_COLOR} />
        </instancedMesh>
      ))}
    </>
  );
}

/** Rail segments — straight or corner, depending on connections. */
function TrackRails(): JSX.Element {
  const buckets = useTrackBuckets();
  const refs = useRef<Array<THREE.InstancedMesh | null>>([]);
  refs.current.length = TRACK_ORIENTATION_COUNT;
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    const counts: number[] = new Array(TRACK_ORIENTATION_COUNT).fill(0);
    for (const b of buckets) {
      const mesh = refs.current[b.idx];
      if (!mesh) continue;
      const wx = b.x + 0.5 - HALF_GRID;
      const wy = b.y + 0.5 - HALF_GRID;
      const conns = TRACK_ORIENTATIONS[b.idx]!;
      const segments = railSegments(conns as readonly Side[]);
      for (const seg of segments) {
        const dx = seg.end[0] - seg.start[0];
        const dz = seg.end[1] - seg.start[1];
        const len = Math.hypot(dx, dz);
        if (len <= 0) continue;
        dummy.position.set(wx + seg.start[0], 0.06, wy + seg.start[1]);
        const angle = Math.atan2(-dz, dx);
        dummy.rotation.set(0, angle, 0);
        dummy.scale.set(len, RAIL_THICKNESS, 0.06);
        dummy.updateMatrix();
        const slot = counts[b.idx] ?? 0;
        mesh.setMatrixAt(slot, dummy.matrix);
        counts[b.idx] = slot + 1;
      }
    }
    for (let i = 0; i < TRACK_ORIENTATION_COUNT; i++) {
      const mesh = refs.current[i];
      if (mesh) {
        mesh.count = counts[i] ?? 0;
        mesh.instanceMatrix.needsUpdate = true;
      }
    }
  }, [buckets, dummy]);

  return (
    <>
      {TRACK_ORIENTATIONS.map((pair, i) => (
        <instancedMesh
          key={`rail-${pair[0]}-${pair[1]}`}
          ref={(el) => {
            refs.current[i] = el;
          }}
          args={[undefined, undefined, MAX_PER_ORIENTATION * 4]}
          frustumCulled={false}
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color={RAIL_COLOR} />
        </instancedMesh>
      ))}
    </>
  );
}

/** Small dark "switch" caps centered on each tile. */
function TrackSwitches(): JSX.Element {
  const buckets = useTrackBuckets();
  const refs = useRef<Array<THREE.InstancedMesh | null>>([]);
  refs.current.length = TRACK_ORIENTATION_COUNT;
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    const counts: number[] = new Array(TRACK_ORIENTATION_COUNT).fill(0);
    for (const b of buckets) {
      const mesh = refs.current[b.idx];
      if (!mesh) continue;
      const wx = b.x + 0.5 - HALF_GRID;
      const wy = b.y + 0.5 - HALF_GRID;
      dummy.position.set(wx, 0.08, wy);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.22, 0.06, 0.22);
      dummy.updateMatrix();
      const slot = counts[b.idx] ?? 0;
      mesh.setMatrixAt(slot, dummy.matrix);
      counts[b.idx] = slot + 1;
    }
    for (let i = 0; i < TRACK_ORIENTATION_COUNT; i++) {
      const mesh = refs.current[i];
      if (mesh) {
        mesh.count = counts[i] ?? 0;
        mesh.instanceMatrix.needsUpdate = true;
      }
    }
  }, [buckets, dummy]);

  return (
    <>
      {TRACK_ORIENTATIONS.map((pair, i) => (
        <instancedMesh
          key={`switch-${pair[0]}-${pair[1]}`}
          ref={(el) => {
            refs.current[i] = el;
          }}
          args={[undefined, undefined, MAX_PER_ORIENTATION]}
          frustumCulled={false}
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color={SWITCH_COLOR} />
        </instancedMesh>
      ))}
    </>
  );
}

// --- helpers ------------------------------------------------------------

interface Segment {
  start: [number, number];
  end: [number, number];
}

/**
 * Given connections of a tile, return the local rail segments in cell
 * space (x/z ∈ [0..1]). Cell is at world coordinates centered on (0,0)
 * once the parent group is positioned.
 */
function railSegments(conns: readonly Side[]): Segment[] {
  const sides = new Set(conns);
  const isStraightEW = sides.has('E') && sides.has('W') && !sides.has('N') && !sides.has('S');
  const isStraightNS = sides.has('N') && sides.has('S') && !sides.has('E') && !sides.has('W');

  if (isStraightEW) {
    return [
      { start: [0, 0.5 - RAIL_GAP], end: [1, 0.5 - RAIL_GAP] },
      { start: [0, 0.5 + RAIL_GAP], end: [1, 0.5 + RAIL_GAP] },
    ];
  }
  if (isStraightNS) {
    return [
      { start: [0.5 - RAIL_GAP, 0], end: [0.5 - RAIL_GAP, 1] },
      { start: [0.5 + RAIL_GAP, 0], end: [0.5 + RAIL_GAP, 1] },
    ];
  }

  // Corner: rails from cell center (0.5, 0.5) outward by RAIL_HALF_LEN.
  const CX = 0.5;
  const CZ = 0.5;
  const corner: Segment[] = [];
  for (const side of conns) {
    if (side === 'N') corner.push({ start: [CX, CZ], end: [CX, CZ - RAIL_HALF_LEN] });
    else if (side === 'S') corner.push({ start: [CX, CZ], end: [CX, CZ + RAIL_HALF_LEN] });
    else if (side === 'E') corner.push({ start: [CX, CZ], end: [CX + RAIL_HALF_LEN, CZ] });
    else if (side === 'W') corner.push({ start: [CX, CZ], end: [CX - RAIL_HALF_LEN, CZ] });
  }
  return corner;
}

/**
 * Map a sorted `[a, b]` connection pair to its index in TRACK_ORIENTATIONS,
 * or -1 if the pair isn't a known shape.
 */
function findOrientationIndex(conns: readonly [Side, Side]): number {
  for (let i = 0; i < TRACK_ORIENTATIONS.length; i++) {
    const o = TRACK_ORIENTATIONS[i]!;
    if (o[0] === conns[0] && o[1] === conns[1]) return i;
  }
  return -1;
}
