/**
 * App root: lays out the canvas (fills the viewport) and the HUD overlay.
 */

import { GameWorld } from './components/GameWorld';
import { HUD } from './components/HUD';

export function App(): JSX.Element {
  return (
    <div className="app-root">
      <div className="app-canvas">
        <GameWorld />
      </div>
      <HUD />
    </div>
  );
}
