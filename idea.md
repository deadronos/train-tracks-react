# Train Tracks — Idea

A small, cozy **train sim / light tycoon** prototype you can play in the browser.
Build tracks, drop stations, set trains loose — watch them roll around the world
you've assembled. No accounts, no microtransactions, no nonsense.

## The shape of the fun

You start with an empty grid of land. A toolbar sits at the bottom of the screen
with three buttons: **Track**, **Station**, **Train**.

Click a button → "build mode" is active. Move the mouse around the world and a
ghost version of what you're about to place sticks to the cursor, snapping to the
grid cell under it, with a soft outline that says "it'll go here". Click to
commit, or hit <kbd>Esc</kbd> to back out.

Tracks are laid tile-by-tile as rails through the world. Stations are slightly
bigger landmarks where trains stop. A train is composed of an **engine** at the
front and one or more **carriages** behind it — in the MVP at least 1 of each,
configurable later (buy/extend, different carriage types, etc.).

Once you have at least one station connected by track to where you want a train
to start, you place the train on a track tile. It begins rolling along the
rails, finds a route, and heads toward the nearest station. When it arrives it
unloads, picks a new destination, and keeps going. You watch the network you
built come alive.

## Why this idea

- **Tiny scope, meaty feel.** Three verbs (lay track, place station, drop
  train) make a complete game loop.
- **Grid + rails = readable simulation.** A train simulator doesn't need photo
  realism to feel good — readable geometric shapes on a clean grid do the trick.
- **Future-proof without over-engineering.** The MVP leaves clean seams for
  economy, signaling, multiple train types, longer consists, multiplayer, etc.

## Pillars

1. **Build first, then watch.** The placement tools are tactile and responsive,
   the sim is satisfying to observe.
2. **Deterministic and friendly.** No randomness on the map; what you build is
   what you get. Trains are predictable.
3. **Browser-first, fast to boot.** Vite + React + a tiny 3D scene. Loads in
   under a second on a modern laptop.

## Stretch (post-MVP, listed so we don't accidentally build them now)

- Economy: track/station/train costs, income per stop, sandbox toggle.
- More track pieces: curves, switches, bridges, two-way track.
- Configurable trains: longer consists, different carriage types (passenger,
  freight, mail), buy/upgrade from a shop.
- Signaling / schedules / routes assigned per-train.
- Fog of war / expand-as-you-build world; multiple maps; save/load.
- Audio: engine chuff, station chimes, ambient wind.
