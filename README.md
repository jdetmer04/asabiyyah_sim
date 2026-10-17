# Chronicle v2 (asabiyyah_sim)

A zero-player history sim: states, borders and collapses emerge from a few local
rules on a hex map built from real terrain. First target: a watchable Bronze Age
Mesopotamia. Full design: [docs/core-rules.md](docs/core-rules.md).

## Layout

| Path | What |
| --- | --- |
| `sim/` | Pure TypeScript sim core, no DOM. API: `init`, `step`, `snapshot`, `restore`, `query`. |
| `sim/rules/` | One module per rule, called in fixed order from `sim/tick.ts`. |
| `ui/` | Browser UI; runs the sim in a Web Worker. WebGL2 renderer in `ui/render/`. |
| `tools/` | Offline Python map pipeline (rasters → hex map). |
| `docs/` | Design docs. |

## Develop

```bash
npm install
npm run dev        # viewer at http://localhost:5173
npm test           # sim unit tests
npm run typecheck  # also enforces no-DOM in sim/
```

Map pipeline setup: see [tools/README.md](tools/README.md).

## Status

Milestone 1 in progress. Done: sim scaffold, WebGL2 map viewer, the map
pipeline for the Mesopotamia box (real terrain, rainfall and routed rivers),
and Rule 1's static Ymax with its overlay. Open: river courses on the flat
southern alluvium need correcting. `?map=test` loads the synthetic test map.
