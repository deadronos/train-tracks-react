/**
 * Ground plane + invisible pointer surface.
 *
 * The pointer surface receives raycaster hits from R3F, which means we
 * can react to mouse events with world-space coordinates directly (no
 * manual raycasting boilerplate).
 */

import { useThree } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';

import { GRID_H, GRID_W, SIDE_DELTAS, SIDES } from '../game/constants';
import { cellKey } from '../game/grid';
import { buildOccupancy, type Occupancy } from '../game/occupancy';
import { useGameStore } from '../game/store';
import type { Tool } from '../game/types';

export function Ground(): JSX.Element {
  const checker = useMemo(() => makeCheckerTexture(), []);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, 0]} receiveShadow>
        <planeGeometry args={[GRID_W, GRID_H]} />
        <meshStandardMaterial map={checker} color="#e2e8f0" />
      </mesh>
      <PointerSurface texture={checker} />
    </group>
  );
}

function PointerSurface({ texture }: { texture: THREE.CanvasTexture }): JSX.Element {
  const { size } = useThree();
  void size;
  void texture;
  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, -0.0005, 0]}
      onPointerMove={(e) => {
        const p = e.point;
        const x = Math.floor(p.x + GRID_W / 2);
        const y = Math.floor(p.z + GRID_H / 2);
        if (x < 0 || x >= GRID_W || y < 0 || y >= GRID_H) {
          useGameStore.getState().setHover(null);
          e.stopPropagation();
          return;
        }
        const tool = useGameStore.getState().tool;
        const valid = isPlacementValid(tool, x, y);
        useGameStore.getState().setHover({ x, y, valid });
        e.stopPropagation();
      }}
      onPointerLeave={() => useGameStore.getState().setHover(null)}
      onPointerDown={(e) => {
        const p = e.point;
        const x = Math.floor(p.x + GRID_W / 2);
        const y = Math.floor(p.z + GRID_H / 2);
        if (e.button === 2) {
          useGameStore.getState().setTool('select');
          e.stopPropagation();
          return;
        }
        if (e.button !== 0) {
          e.stopPropagation();
          return;
        }
        if (x < 0 || x >= GRID_W || y < 0 || y >= GRID_H) {
          e.stopPropagation();
          return;
        }
        const store = useGameStore.getState();
        const tool = store.tool;
        if (tool === 'select') {
          e.stopPropagation();
          return;
        }
        if (tool === 'place-track') store.placeTrack(x, y);
        else if (tool === 'place-station') store.placeStation(x, y);
        else if (tool === 'place-train') store.placeTrain(x, y);
        e.stopPropagation();
      }}
    >
      <planeGeometry args={[GRID_W, GRID_H]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  );
}

/**
 * Pure check: can the player place `tool` at (x, y) given the current
 * occupancy? Mirrors the placement rules in src/game/placement.ts but
 * uses the live store state.
 *
 * The track rule allows placement whenever the auto-orient algorithm can
 * produce a sensible shape (i.e. 0–2 rail neighbors).
 */
function isPlacementValid(tool: Tool, x: number, y: number): boolean {
  const s = useGameStore.getState();
  const occ = buildOccupancy(s.tracks, s.stations, s.trains);
  if (tool === 'place-track') return canPlaceTrackHere(x, y, occ);
  if (tool === 'place-station') return canPlaceStationHere(x, y, occ);
  if (tool === 'place-train') return canPlaceTrainHere(x, y, occ);
  return true;
}

function canPlaceTrackHere(x: number, y: number, occ: Occupancy): boolean {
  const k = cellKey(x, y);
  if (occ.has(k)) return false;
  let neighbors = 0;
  for (const side of SIDES) {
    const delta = SIDE_DELTAS[side];
    const nx = x + delta[0];
    const ny = y + delta[1];
    if (nx < 0 || nx >= GRID_W || ny < 0 || ny >= GRID_H) continue;
    const o = occ.get(cellKey(nx, ny));
    if (o?.kind === 'track' || o?.kind === 'station') neighbors++;
  }
  return neighbors <= 2;
}

function canPlaceStationHere(x: number, y: number, occ: Occupancy): boolean {
  const k = cellKey(x, y);
  if (occ.has(k)) return false;
  for (const side of SIDES) {
    const delta = SIDE_DELTAS[side];
    const nx = x + delta[0];
    const ny = y + delta[1];
    if (nx < 0 || nx >= GRID_W || ny < 0 || ny >= GRID_H) continue;
    const o = occ.get(cellKey(nx, ny));
    if (o?.kind === 'track') return true;
  }
  return false;
}

function canPlaceTrainHere(x: number, y: number, occ: Occupancy): boolean {
  const o = occ.get(cellKey(x, y));
  if (o?.kind !== 'track') return false;
  for (const side of SIDES) {
    const delta = SIDE_DELTAS[side];
    const nx = x + delta[0];
    const ny = y + delta[1];
    if (nx < 0 || nx >= GRID_W || ny < 0 || ny >= GRID_H) continue;
    if (occ.get(cellKey(nx, ny))) return true;
  }
  return false;
}

function makeCheckerTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D not available');
  const a = '#cbd5e1';
  const b = '#f1f5f9';
  const tile = size / 8;
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? a : b;
      ctx.fillRect(x * tile, y * tile, tile, tile);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(GRID_W / 8, GRID_H / 8);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}
