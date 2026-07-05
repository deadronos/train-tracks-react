/**
 * Camera helper: an orthographic top-down camera sized to the grid world.
 *
 * With ortho, the frustum controls the visible region. We set it on every
 * resize so the world stays centered and fully visible.
 */

import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import type { OrthographicCamera } from 'three';

import { GRID_H, GRID_W } from '../game/constants';

const MARGIN = 4;

export function useFitCamera(): void {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);

  useEffect(() => {
    const cam = camera as OrthographicCamera;
    const worldW = GRID_W + MARGIN * 2;
    const worldH = GRID_H + MARGIN * 2;
    const aspect = size.width / Math.max(1, size.height);
    let halfW = worldW / 2;
    let halfH = worldH / 2;
    if (aspect < 1) {
      halfH = halfW / aspect;
    } else {
      halfW = halfH * aspect;
    }
    cam.left = -halfW;
    cam.right = halfW;
    cam.top = halfH;
    cam.bottom = -halfH;
    cam.near = -100;
    cam.far = 200;
    cam.position.set(0, 100, 0);
    cam.lookAt(0, 0, 0);
    cam.updateProjectionMatrix();
  }, [camera, size.width, size.height]);
}
