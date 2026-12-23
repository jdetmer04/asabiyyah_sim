# Chronicle v2 (asabiyyah_sim)

A zero-player history sim: states, borders and collapses emerge from a few local
rules on a hex map built from real terrain. First target: a watchable Bronze Age
Mesopotamia. Start at the table of contents, [docs/README.md](docs/README.md). Design spec: [docs/core-rules.md](docs/core-rules.md). Current state: [docs/STATUS.md](docs/STATUS.md). To-do list: [docs/ROADMAP.md](docs/ROADMAP.md).

## Layout

| Path | What |
| --- | --- |
| `sim/` | Pure TypeScript sim core, no DOM. API: `init`, `step`, `snapshot`, `restore`, `query`. |
| `sim/rules/` | One module per rule, called in fixed order from `sim/tick.ts`. |
| `ui/` | Browser UI; runs the sim in a Web Worker. WebGL2 renderer in `ui/render/`. |
| `tools/` | Offline Python map pipeline (rasters → hex map). |
| `checks/` | Milestone exit checks run against the real map. |
| `docs/` | Spec, decisions, status, roadmap, design docs; see [docs/README.md](docs/README.md). |
| `scripts/` | Batch validation and ablation, speed and state-hash tools. |

## Develop

```bash
npm install
npm run dev        # viewer at http://localhost:5173
npm test           # sim unit tests + milestone checks on the real map
npm run typecheck  # also enforces no-DOM in sim/
npm run batch -- --seeds 13-36                              # validation over seeds (Near East, 2,750 years)
npm run batch -- --seeds 13-36 --config '{"adminReachKm":35}' # with overrides (the app's "Copy JSON")
npm run batch -- --compare <saved batch> --config '<change>'  # paired before/after with z (the usual way to judge a change)
npm run screen                                              # which numeric knobs matter: 512 runs, about an hour
npm run batch -- --ablate --quick                           # mechanisms still in doubt switched off, 8 seeds
```

Batch reports go to `reports/` (git-ignored).

Map pipeline setup: see [tools/README.md](tools/README.md).

## Status

Milestones 1–6 of the spec are done for Mesopotamia, the Near East map (with the Nile) is built and scored, and Phases 0-3 of the [roadmap](docs/ROADMAP.md) (cities, walls, war losses, varying harvests, pastoralists) are built. Since then: free towns that exist before kings and give rise to them, overlords and vassals, and trade routes (shown on the map, no effect yet). Current state and numbers: [docs/STATUS.md](docs/STATUS.md). What comes next: [docs/ROADMAP.md](docs/ROADMAP.md). The old per-milestone notes are in [docs/history/](docs/history/2026-10-18-milestones-1-6-near-east.md).

The "Map" dropdown switches maps (listed in `public/maps/index.json`, which the
pipeline updates); the default is the Near East. `?map=<name>` picks one directly,
`?map=test` loads the synthetic test map, and `?seed=N` sets the seed.
