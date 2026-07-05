# Train Tracks

A small browser-based train sim / sandbox. Build rails, place stations, drop
trains, watch them roll.

> Companion docs for the design rationale and scope: [`idea.md`](./idea.md),
> [`spec.md`](./spec.md), [`plan.md`](./plan.md).

## Quickstart

```bash
npm install
npm run dev
```

Open http://127.0.0.1:5173.

Other scripts:

| Command                | What it does                         |
| ---------------------- | ------------------------------------ |
| `npm run dev`          | Vite dev server                      |
| `npm run build`        | Production build (TypeScript + Vite) |
| `npm run preview`      | Preview the production build         |
| `npm run typecheck`    | `tsc -b --noEmit`                    |
| `npm run lint`         | ESLint flat config                   |
| `npm run test`         | Vitest unit tests                    |
| `npm run test:watch`   | Vitest in watch mode                 |
| `npm run format`       | Prettier write                       |
| `npm run format:check` | Prettier check                       |

## Controls

- **Track / Station / Train** (top toolbar) → enter placement mode.
- Mouse hover in placement mode → ghost previews the entity at the cell
  under the cursor. Green = allowed, red = blocked.
- Left click → commit placement.
- Right click / <kbd>Esc</kbd> / clicking the active tool again → cancel.
- While in **Track** mode:
  - Press <kbd>R</kbd> or <kbd>Tab</kbd> (or click the "Rotate" button) to
    cycle through the 6 track shapes (E–W straight, N–S straight, NE, SE,
    SW, NW corner).
  - When you hover over a cell next to existing track/station tiles the
    ghost auto-orients: 1 neighbor → straight toward it, 2 neighbors →
    corner matching both. The shape you select with R only matters for
    cells with no rail neighbors (the "starter" piece).
  - Cells with 3+ rail neighbors are blocked — there's no T-junction or
    cross piece yet.
- Right-button drag / middle-button drag → pan the camera.
- Mouse wheel → zoom.
- **Reset** → wipe the world.

## What the MVP includes

- A 50×50 grid world rendered with React Three Fiber (orthographic, top-down).
- Tracks, stations, and trains as placeable entities, each with its own
  placement rules (`canPlaceTrack`, `canPlaceStation`, `canPlaceTrain` —
  pure functions in `src/game/placement.ts`).
- **Six track shapes** — E–W straight, N–S straight, NE/SE/SW/NW corners.
  Auto-orient when neighbors force a specific shape (1 → straight, 2 →
  corner). Manual rotate via <kbd>R</kbd>/<kbd>Tab</kbd> for cells with no
  neighbors. Pathfinding respects the per-tile connections, so a corner
  forces a turn.
- Trains with 1 engine + 1 carriage that drive themselves to the nearest
  station via A\* on the rail graph, stop for ~1.5 s, increment the
  station's delivery count, then re-plan and roll on.
- A simple HUD with stats, mode indicator, current-rotation indicator,
  and a reset button.
- Pure-function unit tests for grid math, placement, A\*, train ticks,
  and the auto-orient algorithm (Vitest).

## What's intentionally **not** in MVP

See `spec.md §10`. Quick summary: no money/economy, no demolish tool, only
straight tracks, no save/load, no audio, no mobile layout. These are
"stretch" items for `idea.md`.

## Project layout

```
src/
├── components/           # R3F scene + HUD
│   ├── GameWorld.tsx
│   ├── Ground.tsx
│   ├── TrackInstanced.tsx
│   ├── StationMeshes.tsx
│   ├── TrainMeshes.tsx
│   ├── GhostPreview.tsx
│   ├── SimulationTicker.tsx
│   ├── useFitCamera.ts
│   ├── HUD.tsx
│   ├── App.tsx & main.tsx
│   └── styles/index.css
├── game/                 # Pure-ish game logic
│   ├── constants.ts
│   ├── types.ts
│   ├── grid.ts           # cell ↔ world, in-bounds
│   ├── occupancy.ts      # snapshot for placement/pathfinding
│   ├── placement.ts      # canPlaceTrack/Station/Train
│   ├── pathfinding.ts    # A* + nearestStation BFS
│   ├── train.ts          # tickTrain (pure)
│   └── store.ts          # Zustand store: actions + tick
├── test/                 # Vitest specs
│   ├── grid.test.ts
│   ├── placement.test.ts
│   ├── pathfinding.test.ts
│   ├── train.test.ts
│   ├── store.test.ts
│   └── setup.ts
└── ...
```

## A note about R3F + tests

jsdom doesn't ship WebGL, so we don't render the canvas under test. We
test the pure logic (placement rules, pathfinding, train ticks, store
transitions) directly. The R3F scene tree is covered by manual smoke
tests in the browser.

## License

MIT, do what you want.
