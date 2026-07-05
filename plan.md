# Train Tracks — Implementation Plan

The spec is the contract; this plan turns it into ordered work. Each phase
ends with something runnable.

## Phase 0 — Scaffold (no game yet)

Goal: a clean Vite project with strict TS, ESLint, Prettier, and Vitest
already wired up. `npm run dev` boots a placeholder page; `npm test`,
`npm run lint`, `npm run typecheck`, `npm run format` all work.

1. `npm create vite@latest . -- --template react-ts` (in the empty workspace).
2. Add deps:
   - runtime: `react`, `react-dom`, `three`, `@react-three/fiber`,
     `@react-three/drei`, `zustand`.
   - dev: `vitest`, `@testing-library/react`, `@testing-library/dom`,
     `jsdom`, `eslint`, `@eslint/js`, `typescript-eslint`,
     `eslint-plugin-react`, `eslint-plugin-react-hooks`,
     `eslint-plugin-react-refresh`, `eslint-config-prettier`,
     `prettier`, `eslint-plugin-import`, `eslint-plugin-vitest`,
     `@vitest/coverage-v8` (optional).
3. Configure:
   - `tsconfig.json` — strict, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`.
   - `eslint.config.js` — flat config with our rule set.
   - `.prettierrc` — single quote, no semi, 100 cols.
   - `.prettierignore`, `.gitignore` (Vite default).
   - `vite.config.ts` — add `test: { environment: 'jsdom' }` for Vitest.
4. Scripts in `package.json`:
   - `dev`, `build`, `preview` (Vite defaults).
   - `lint` (`eslint .`), `typecheck` (`tsc -b --noEmit`), `format`
     (`prettier --write .`), `test` (`vitest run`), `test:watch`
     (`vitest`).
5. Smoke test: `npm run dev` shows placeholder; `npm run typecheck` and
   `npm run lint` both green.

## Phase 1 — State skeleton & pure logic

Goal: the game's mental model is encoded as testable code, before any UI.

1. `src/game/constants.ts` — `GRID_W`, `GRID_H`, `CELL_SIZE`, `TICK_HZ`,
   `TRAIN_SPEED_CELLS_PER_SEC`, `STOP_DURATION_S`, `DEFAULT_CAR_COUNT`.
2. `src/game/grid.ts` — `cellKey(x,y)`, `parseKey`, `cellToWorld`,
   `worldToCell`, `inBounds`.
3. `src/game/placement.ts` — `canPlaceTrack`, `canPlaceStation`,
   `canPlaceTrain` — pure functions taking the store snapshot (or an
   `Occupancy` derived from it).
4. `src/game/pathfinding.ts` — A* on the 4-connected grid graph built from
   track+station tiles. `findPath(from, to, occupancy)`.
5. `src/game/train.ts` — `tickTrain(train, occupancy, dt)` — advances the
   head, refills the body, handles stops, triggers re-plan when needed.
6. `src/game/store.ts` — Zustand store per the spec §7 shape; carries
   `tick(dt)` and the three placement actions.
7. Tests (Vitest) for every pure module above. At this point we'd have
   ~20 unit tests covering grid math, placement rules, A*, train tick.

## Phase 2 — Render the world (no interaction yet)

Goal: 50×50 ground plane renders, an instanced mesh of tracks works,
camera is controllable. No placement yet.

1. `src/components/GameWorld.tsx` — `<Canvas>` with orthographic camera,
   `<OrbitControls>` (customized for top-down pan/zoom).
2. `src/components/Ground.tsx` — flat plane with a faint checker texture
   (`CanvasTexture` from `THREE`).
3. `src/components/TrackInstanced.tsx` — `instancedMesh` populated from
   `store.tracks`.
4. `src/components/StationMeshes.tsx`, `src/components/TrainMeshes.tsx` —
   simple meshes for stations (small box + sign) and trains (engine +
   carriage).
5. `src/components/HUD.tsx` — toolbar with three buttons, stats readout.
   Placeholder wire-up only: clicking sets `tool` but doesn't render a
   ghost yet.
6. `App.tsx` mounts `<Canvas>` and `<HUD>` over each other; canvas fills
   viewport, HUD overlays.

## Phase 3 — Placement loop with ghost preview

Goal: clicking a HUD button enters placement mode; mouse hover shows a
ghost; click commits; right-click / <kbd>Esc</kbd> cancels.

1. `<Hud />` calls `setTool`; the active button is highlighted.
2. Hook `usePlacementInteraction`:
   - Hooks R3F's `useThree` to read camera/raycaster.
   - On `pointermove`, raycast → cell → set `hover` in store.
   - On `pointerdown` (left button) in placement mode, call the
     appropriate `placeX` action.
   - On `pointerdown` (right) or `keydown` (Esc), cancel.
3. `<GhostPreview />` reads `tool` and `hover` from the store and renders
   the appropriate ghost mesh with green/red color, snapping to the cell.
4. Placement actions enforce the rules from §3.3 in the store (with the
   pure `canPlace*` functions from Phase 1).
5. Add tests for the placement rule functions; manual smoke of the loop.

## Phase 4 — Make trains run

Goal: every placed train follows tracks to the nearest station, stops,
increments deliveries, picks a new target.

1. In `GameWorld`, register a `useFrame` that calls `store.tick(dt)` at 10
   Hz (using an accumulator to decouple from frame rate).
2. `tick` (store):
   - For each train: invoke the pure `tickTrain` from Phase 1; collect
     placements and stops.
   - On stop completion: re-plan toward next-nearest station.
3. `TrainMeshes` reads each train's interpolated head position and tail
   positions to render engine + carriages correctly.
4. Add Vitest coverage: tick advances head by expected `progress`,
   `followTheLeader` produces the right 2-cell body, stopping transitions
   state correctly, dead-end handling.

## Phase 5 — Polish & docs

1. Mouse cursor changes per mode (crosshair on placement).
2. HUD shows current mode text and a tiny legend.
3. Reset button to wipe the world (calls `store.reset`).
4. README with run instructions, controls, MVP boundaries.
5. Run `typecheck`, `lint`, `format:check`, `test` green; one final
   smoke of `npm run dev`.

## Risks we are watching

- **R3F + Vitest.** R3F touches `WebGL` which jsdom lacks. We will not
  unit-test components that need R3F; we test the pure logic instead.
  One `<App>` smoke test is enough.
- **Camera + raycaster in ortho mode.** R3F's `OrbitControls` with
  `OrthographicCamera` works; we confirm in Phase 2 before adding
  interaction.
- **State churn.** Zustand subscriptions should be narrow (selectors).
  We use `useGameStore(s => s.trains[id])` patterns in mesh components,
  not a single selector for the whole store.

## Done means

- `npm run dev` runs the game.
- I can place track, station, train; trains find a station and drive to
  it; deliverables increment; reset wipes the world.
- `npm run lint && npm run typecheck && npm test` are all green.
- `idea.md`, `spec.md`, `plan.md` are committed alongside.
