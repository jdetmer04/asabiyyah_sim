# Chronicle v2 (asabiyyah_sim)

A zero-player history sim: states, borders and collapses emerge from a few local
rules on a hex map built from real terrain. First target: a watchable Bronze Age
Mesopotamia. Full design: [docs/core-rules.md](docs/core-rules.md). Current state, known issues and to-dos: [docs/STATUS.md](docs/STATUS.md). Map pipeline: [docs/worldgen.md](docs/worldgen.md).

## Layout

| Path | What |
| --- | --- |
| `sim/` | Pure TypeScript sim core, no DOM. API: `init`, `step`, `snapshot`, `restore`, `query`. |
| `sim/rules/` | One module per rule, called in fixed order from `sim/tick.ts`. |
| `ui/` | Browser UI; runs the sim in a Web Worker. WebGL2 renderer in `ui/render/`. |
| `tools/` | Offline Python map pipeline (rasters → hex map). |
| `checks/` | Milestone exit checks run against the real map. |
| `docs/` | Design docs. |

## Develop

```bash
npm install
npm run dev        # viewer at http://localhost:5173
npm test           # sim unit tests + milestone checks on the real map
npm run typecheck  # also enforces no-DOM in sim/
npm run batch -- --seeds 1-12 --years 3000                 # validation over seeds
npm run batch -- --seeds 1-12 --config '{"adminReachKm":35}' # with overrides (the app's "Copy JSON")
```

Batch reports go to `reports/` (git-ignored).

Map pipeline setup: see [tools/README.md](tools/README.md).

## Status

- **Milestone 1 (map and viewer): done.** Mesopotamia built from real terrain
  and rainfall; rivers follow the Tigris and Euphrates (c. 3000 BCE courses and
  Gulf coastline in the south, via corrections in `tools/pipeline/corrections/`).
- **Milestone 2 (population): exit check passes** (`checks/milestone2.test.ts`):
  population settles at carrying capacity, concentrates along the rivers, and
  shifts toward them as β rises. Live sliders for β, r and m; density and
  surplus overlays; total-population plot.
- **Milestone 3 (polities): exit check passes** (`checks/milestone3.test.ts`):
  polities are founded on land with ~7x the mean Ymax, borders between
  polities lie on big rivers ~1.6x and on ridges ~1.2x more often than chance,
  and no cell flickers; ~350 simulated years/s. Political and projection
  overlays, borders on edges, polity plots and inspect. The check runs with
  Rule 5 off (`rule5: false`) so it keeps testing milestone 3's rules.
- **Milestone 4 (asabiyya and fission): exit check passes**
  (`checks/milestone4.test.ts`): on every tested seed, polities reach 10-26%
  of the population and then fragment into successors within 300 years.
  Asabiyya overlay, mean-asabiyya plot, sliders for λ, r_A and δ.
- **Milestone 5 (timeline and event log): exit check passes**
  (`checks/milestone5.test.ts`): scrubbing back and replaying gives identical
  state and event history. Snapshots every 50 years (~230 KB each, ~28 MB for
  6,000 years); a timeline scrubber; a filterable event log whose entries jump
  the map to where they happened.
- **Milestone 6 (tuning and validation): done for Mesopotamia**
  (`checks/milestone6.test.ts`, `npm run batch`). Sliders for every parameter;
  a parallel batch runner scoring runs against the spec's validation targets.
  On held-out seeds 13-36: alluvial concentration, city-states first, highland
  resistance and rivers as frontiers pass 24/24; consolidation then
  fragmentation 18/24. The Near East box (`?map=near_east`, 15 km hexes, with the
  Nile) is built and the "Egypt unifies easily" target runs on it; at the
  default config Egypt rarely unifies (4/24: it unifies first, but doesn't hold). See docs/STATUS.md.
- Geometry pass: unfarmed land can't be claimed (borders follow the edge of
  farming), power projects over 12 neighbors (near-circular reach), local
  resistance is mostly cohesive people (rho P A), plus an "asabiyya by polity"
  view. Territories on uniformly farmable land still come out roundish.
- Not yet done from the spec's world section: the in-app paint tool and a
  marsh layer.

The "Map" dropdown switches maps (listed in `public/maps/index.json`, which the
pipeline updates); the default is the Near East. `?map=<name>` picks one directly,
`?map=test` loads the synthetic test map, and `?seed=N` sets the seed.
