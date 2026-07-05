/**
 * Heads-up display: title, stats, mode indicator, toolbar, reset button.
 * Plain DOM, sits as an overlay above the canvas.
 */

import { TRACK_ORIENTATION_LABELS } from '../game/constants';
import { useGameStore } from '../game/store';
import type { Tool } from '../game/types';

const TOOL_LABEL: Record<Tool, string> = {
  select: 'Select',
  'place-track': 'Placing track',
  'place-station': 'Placing station',
  'place-train': 'Placing train',
};

export function HUD(): JSX.Element {
  const tool = useGameStore((s) => s.tool);
  const setTool = useGameStore((s) => s.setTool);
  const reset = useGameStore((s) => s.reset);
  const trackCount = useGameStore((s) => Object.keys(s.tracks).length);
  const stationCount = useGameStore((s) => Object.keys(s.stations).length);
  const trainCount = useGameStore((s) => Object.keys(s.trains).length);
  const hover = useGameStore((s) => s.hover);
  const trackRotation = useGameStore((s) => s.trackRotation);
  const cycleRotation = useGameStore((s) => s.cycleTrackRotation);

  let modeHint = 'Pick a tool below to start building.';
  if (tool === 'select') {
    modeHint = 'Pick a tool below to start building.';
  } else if (tool === 'place-track') {
    const orientationLabel = TRACK_ORIENTATION_LABELS[trackRotation] ?? 'auto';
    modeHint = `Placing track — current shape: ${orientationLabel}. Press R / Tab to cycle. Click to place, right-click or Esc to cancel.`;
  } else {
    modeHint = `${TOOL_LABEL[tool]} — click to place, right-click or Esc to cancel.`;
  }

  return (
    <>
      <header className="hud hud-top">
        <div className="hud-title">Train Tracks</div>
        <div className="hud-stats">
          Tracks <b data-testid="stat-tracks">{trackCount}</b>
          {' · '}
          Stations <b data-testid="stat-stations">{stationCount}</b>
          {' · '}
          Trains <b data-testid="stat-trains">{trainCount}</b>
        </div>
        <div className="hud-mode" data-testid="mode">
          {modeHint}
          {hover && tool !== 'select' ? (
            <span className={hover.valid ? 'hud-mode hud-mode-ok' : 'hud-mode hud-mode-bad'}>
              {' '}
              @ ({hover.x}, {hover.y}) {hover.valid ? '✓' : '✗'}
            </span>
          ) : null}
        </div>
      </header>
      <footer className="hud hud-bottom">
        <div className="hud-toolbar">
          <ToolButton tool="place-track" active={tool} onSelect={setTool}>
            Track
          </ToolButton>
          <ToolButton tool="place-station" active={tool} onSelect={setTool}>
            Station
          </ToolButton>
          <ToolButton tool="place-train" active={tool} onSelect={setTool}>
            Train
          </ToolButton>
          {tool === 'place-track' ? (
            <button
              type="button"
              className="hud-tool hud-rotate"
              onClick={() => cycleRotation()}
              aria-label="Cycle track orientation"
              data-testid="rotate"
            >
              Rotate (R)
              <span className="hud-rotate-label">{TRACK_ORIENTATION_LABELS[trackRotation]}</span>
            </button>
          ) : null}
        </div>
        <button
          type="button"
          className="hud-reset"
          onClick={() => reset()}
          aria-label="Reset world"
        >
          Reset
        </button>
      </footer>
    </>
  );
}

interface ToolButtonProps {
  tool: Tool;
  active: Tool;
  onSelect: (t: Tool) => void;
  children: React.ReactNode;
}

function ToolButton({ tool, active, onSelect, children }: ToolButtonProps): JSX.Element {
  const isActive = tool === active;
  return (
    <button
      type="button"
      className={`hud-tool ${isActive ? 'hud-tool-active' : ''}`}
      data-tool={tool}
      aria-pressed={isActive}
      onClick={() => onSelect(isActive ? 'select' : tool)}
    >
      {children}
    </button>
  );
}
