# Train Tracks — Specification

> MVP scope. Anything not listed here is **out of scope** for this build and
> belongs to a later milestone.

## 1. High level

A single-player, single-page web app. The user opens it, sees a 50×50 grid, and
builds a railway. There is no win condition, no failure state, no money — the
MVP is a **creative sandbox**. Trains move autonomously once placed; their
behavior is observable but not yet tunable.

### 1.1 Tech stack

- **Build / runtime:** Vite, React 18, TypeScript (strict).
- **3D scene:** React Three Fiber (`@react-three/fiber`) with an orthographic
  camera via `@react-three/drei` so the world reads as a clean top-down map,
  not a perspective diorama. `OrbitControls` for pan/zoom. Top-down is chosen
  for clarity — every tile is the same on-screen size, which is what a
  placement sim wants.
- **State:** Zustand. Tiny store, no Redux ceremony, easy to test.
- **Lint / format:** ESLint 9 (flat config), Prettier, with `eslint-config-prettier`
  to disable stylistic rules that conflict.
- **Tests:** Vitest + Testing Library (only when we render for tests; most
  logic is pure functions and tested directly).

### 1.2 Why these choices

- **R3F** gives us a real GPU pipeline without owning the boilerplate.
  Performance at 50×50 = 2500 tiles + sparse trains is trivial. We render
  tracks and a ground plane as instanced meshes; trains and stations are a
  handful of individual meshes.
- **Zustand** removes the "where does this state live" tax. Selectors
  subscribe components precisely; imperative game-loop code can read the
  store directly via `useGameStore.getState()` without React rerenders.
- **No router, no auth, no DB.** The MVP is stateless. (Save/load is a stretch
  goal; see `idea.md`.)

## 2. Game world

### 2.1 Grid

- `GRID_W = GRID_H = 50`.
- Each cell is 1 world unit. `(x, y)` integer coordinates, `0..49` inclusive.
- World-space center: cell `(x, y)` sits at `((x + 0.5) - 25, 0, (y + 0.5) - 25)`
  so the world is centered on `(0, 0)`.
- The ground plane is a single flat mesh; cells are not rendered until an
  entity is on them. (A faint checker pattern helps the user gauge position.)

### 2.2 Renderable entities

| Entity    | Footprint (cells)                 | Notes                                                                      |
| --------- | --------------------------------- | -------------------------------------------------------------------------- |
| `track`   | 1 cell                            | One of 6 shapes (see §2.2.1 below)                                         |
| `station` | 1 cell (3×1 in stretch)           | Stops trains that route through it; wildcard connections on all four sides |
| `train`   | ≥2 cells (1 engine + ≥1 carriage) | Sits on track tiles                                                        |

A train is stored as a list of cars in cell order, head first. In MVP the
length is fixed: 1 engine + 1 carriage (2 cells). The store leaves room to
extend to N carriages later — the spec talks about ≥1 because that is the
real-world rule, but MVP enforces exactly 2.

### 2.2.1 Track shapes

Each track tile has a `connections` field — a list of `Side`s
(`'N' | 'E' | 'S' | 'W'`, length 2 in MVP) describing which edges carry
rails out of the tile. The six possible shapes:

| Connections | Visual       |
| ----------- | ------------ |
| `[E, W]`    | E–W straight |
| `[N, S]`    | N–S straight |
| `[N, E]`    | NE corner    |
| `[S, E]`    | SE corner    |
| `[S, W]`    | SW corner    |
| `[N, W]`    | NW corner    |

Pathfinding treats both endpoints of an edge as needing matching sides
(a corner forces a turn). Stations are wildcard destinations — every
side connects.

### 2.3 Coordinate system

- Internal: integer cell coords `(x, y)`.
- R3F mesh positions: world-space floats derived from the formula above.
- The raycaster reports a hit on the ground plane; we convert to cell coords
  by `floor((worldX + 25), (worldZ + 25))`.

## 3. Placement (the verbs)

### 3.1 Toolbar

A horizontal strip across the top of the canvas with three buttons:

- **Track** → enter `place-track` mode.
- **Station** → enter `place-station` mode.
- **Train** → enter `place-train` mode.
- An implicit **Select** mode (the default) is restored when the user cancels.

Each button reflects whether it's the active one (highlighted). Pressing
<kbd>Esc</kbd> or right-clicking the canvas returns to Select.

### 3.2 Ghost preview

While in a placement mode:

- The mouse's hit point on the ground is converted to a cell.
- A ghost mesh of the relevant entity is rendered at that cell with ~50%
  opacity and a yellow outline. It snaps to the cell, never sub-tile.
- The ghost is **green** if placement is allowed at the current cell,
  **red** if not (see §3.3 rules).
- Pressing <kbd>Esc</kbd>, right-click, or clicking the toolbar's active
  button again exits placement mode.

### 3.3 Placement rules

| Action        | Allowed when                                                                                                                                                                                                                                                                                      |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Place track   | Cell is empty (no track, station, or train there) **and** has 0, 1, or 2 rail-adjacent cells. The actual shape is auto-oriented from neighbors (1 → straight, 2 → corner); when no neighbors exist the user's currently-selected rotation applies. 3+ neighbors → blocked (no T/cross piece yet). |
| Place station | Cell is empty **and** is rail-adjacent to ≥1 existing track tile.                                                                                                                                                                                                                                 |
| Place train   | Cell contains a track **and** that track has rail connection toward an adjacent track, station, or the cell the train would step into next. (MVP: placed head on a track tile with at least one neighbor track/station.)                                                                          |

A future "demolish" tool is not in MVP but the data model leaves room for it:
each placed entity has a unique `id` (string/number).

### 3.4 Clicks

- Left click on the canvas in placement mode → commit placement.
- Left click in select mode → reserved for future "select entity"; MVP: no-op.
- Right click anywhere → cancel current placement (back to select mode).
- <kbd>Esc</kbd> → cancel placement.
- Clicking a toolbar button while already in that mode → cancel.

## 4. Simulation

### 4.1 Loop

A single `useFrame` tick in the R3F scene runs the simulation. We use fixed
timestep (decoupled from render rate) at **10 ticks/second** for movement
updates. Pathfinding and stop logic run at the same tick.

```
tick rate:         10 Hz (configurable constant)
speed:             1 cell / 0.5 s = 2 cells/s (MVP constant)
```

### 4.2 Pathfinding

When a train needs a new destination (it just stopped, or it was just placed),
it runs A* on the **track graph** (4-connected grid of track + station tiles)
to the nearest **station** it has not delivered to this cycle. If no station
is reachable, the train idles in place (visual: minor bobbing, no motion).

Path is cached until the train reaches its destination or the graph changes
(track demolished, station deleted). Graph mutations re-plan affected trains.

### 4.3 Movement

For each tick:

- Each train's head advances 0.2 of a cell toward the next waypoint.
- Carriages follow one another (classic "follow the leader"). The train's
  body is a list of recent head positions, sampled at 1-cell spacing, so
  carriages sit exactly 1 and 2 cells behind the head along the path.

Visually: the engine leads, the carriage trails.

### 4.4 Stops

When the train head is at a station tile:

- The train halts for `STOP_DURATION` (MVP: 1.5 s).
- A delivery event fires (`delivered++` on the station, exposed in the HUD).
- After stop: re-plan toward the next nearest station; if none reachable,
  idle.

### 4.5 Failure modes

- A train routes into a dead-end track: it stops at the dead-end,
  waits `STOP_DURATION`, then re-plans.
- A graph mutation isolates a train: same as above.

## 5. Camera

- Orthographic, top-down, fit-to-view.
- Mouse wheel: zoom (clamped).
- Right-button drag: pan. Middle-button drag: also pan.
- Left-button drag: in select mode, also pans (we don't have orbit on a
  purely-top-down camera).

## 6. HUD

Top bar, left to right:

- **Title:** "Train Tracks".
- **Stats:** `Tracks N • Stations N • Trains N`.
- **Tooltip / mode indicator:** "Placing track — click to place, Esc to cancel".

Bottom (we may not include in MVP):

- A small legend showing what each color means. (Defer if it adds risk.)

## 7. State model

Zustand store (single store, flat shape for MVP):

```ts
type EntityId = string;

type Track = { id: EntityId; kind: 'track'; x: number; y: number };
type Station = {
  id: EntityId;
  kind: 'station';
  x: number;
  y: number;
  name: string;
  delivered: number;
};
type Train = {
  id: EntityId;
  kind: 'train';
  // Occupies [head, head+1, ..., head+N] along its path.
  path: CellKey[]; // sequence of cell keys
  pathIndex: number; // index of the head's next waypoint
  interpolateProgress: number; // 0..1 between currentCell and nextCell
  cars: number; // total length including engine; MVP=2
  state: 'running' | 'stopped' | 'idle';
  stopTicksLeft: number;
  deliveredAt: string[]; // station ids visited this cycle
};

type CellKey = string; // `${x},${y}` for fast lookup

type Tool = 'select' | 'place-track' | 'place-station' | 'place-train';
type Hover = { x: number; y: number; valid: boolean } | null;

type Store = {
  tracks: Record<EntityId, Track>;
  stations: Record<EntityId, Station>;
  trains: Record<EntityId, Train>;
  tool: Tool;
  hover: Hover;
  // selection of entity ids (mostly future-use)
  selected: EntityId | null;

  setTool: (t: Tool) => void;
  setHover: (h: Hover) => void;

  placeTrack: (x: number, y: number) => EntityId | null;
  placeStation: (x: number, y: number) => EntityId | null;
  placeTrain: (x: number, y: number) => EntityId | null;

  tick: (dtSeconds: number) => void;
  reset: () => void;
};
```

All mutations go through the store. React components subscribe with selectors.
Simulation ticks call store methods directly.

## 8. Performance

- 50×50 = 2,500 cells max. Even at "fully tiled" this is one
  `<instancedMesh>` for tracks.
- Stations and trains are individual meshes; at MVP scale this is dozens at
  most.
- Pathfinding runs per train, per re-plan. With ≤ a few trains this is
  negligible. (Documented limitation: heavy use would need a flow field — see
  stretch.)

## 9. Testing strategy

Vitest. Targets:

- **Pure functions** (heavy coverage):
  - `grid.ts`: cell ↔ world conversion, bounds check.
  - `placement.ts`: placement rules from §3.3 as a pure `canPlaceTrack(...)`.
  - `pathfinding.ts`: BFS/A* returns the expected path on crafted grids.
  - `train.ts`: follow-the-leader interpolation produces the right
    intermediate cell list at each tick.
- **Smoke render**: one test that mounts `<App>` and asserts the canvas
  wrapper shows up and the toolbar has the three buttons.

DOM-level tests with Testing Library for the HUD.

## 10. Out of scope (MVP)

This section is a checklist of things we are explicitly **not** doing, so we
don't accidentally scope-creep:

- Economy / money / costs.
- Demolish tool (placement rules only allow on empty cells for tracks/stations).
- Curves and switches (only straight "all-sides-rail-connectable" tracks).
- Multiple train types / configurable consists.
- Save / load / persistence.
- Multiplayer.
- Audio.
- Mobile-first layout.
