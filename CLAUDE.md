# Chronicle v2: working notes

Design spec: `docs/core-rules.md`. Read it before changing sim behavior.

## Hard rules
- `sim/` is pure TypeScript with no DOM. `tsconfig.sim.json` has no DOM lib, so `npm run typecheck` enforces it.
- Determinism: all randomness goes through the sim's single `Rng` (`sim/rng.ts`). Never use `Math.random`, `Date`, or iteration over unordered structures in sim code. Process polities in id order and cells in index order.
- Struct of arrays: per-cell state is one typed array per variable, indexed by cell.
- Anything a snapshot must capture lives in `DynamicState` (`sim/state.ts`) and is copied in `snapshot()` / `restore()` in `sim/index.ts`.
- Events go through `EventLog` only.
- Every new state variable ships with a map overlay before it influences other rules.
- Milestones are gated: don't start the next one until the current exit check passes (see spec).

## Grid
Odd-r offset hexes. Directions 0 E, 1 NE, 2 NW, 3 W, 4 SW, 5 SE. Each cell owns edges 0–2 (edge id = cell*3+d). `sim/grid.ts` and `tools/pipeline/grid.py` must stay identical.

## Rendering
Raw WebGL2, no framework (decided over PixiJS, Oct 2026). `ui/render/`:
- `hexLayer.ts`: all cells in one instanced draw; overlay values are an R32F data texture (one texel per cell, `texelFetch` by col/row) colored by a palette in the shader. Switching or updating an overlay = uploading one Float32Array.
- `edgeLayer.ts`: thick lines along hex edges (rivers now, borders later), with a minimum on-screen width.
- Text and panels are plain HTML over or beside the canvas.
- World space is hex-width units, y down; geometry helpers (`cornerOffset`, `edgeCorners`, `cellAt`) live in `sim/grid.ts`.
- New map modes go in `ui/overlays.ts`.

## Commands
- `npm test`, `npm run typecheck`, `npm run dev`, `npm run build`
- Pipeline: `cd tools && pip install -e '.[dev]' && pytest`
