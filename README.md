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
| `checks/` | Milestone exit checks run against the real map. |
| `docs/` | Design docs. |

## Develop

```bash
npm install
npm run dev        # viewer at http://localhost:5173
npm test           # sim unit tests + milestone checks on the real map
npm run typecheck  # also enforces no-DOM in sim/
```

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
  polities lie on big rivers ~2.5x and on ridges ~1.8x more often than chance,
  and no cell flickers; ~350 simulated years/s. Political and projection
  overlays, borders on edges, polity plots and inspect. Without Rule 5 the map
  freezes once polities meet; that's milestone 4.
- Not yet done from the spec's world section: the in-app paint tool and a
  marsh layer.

`?map=test` loads the synthetic test map; `?seed=N` sets the seed.
