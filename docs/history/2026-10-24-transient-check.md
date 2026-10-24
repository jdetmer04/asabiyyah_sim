# Transient check (Oct 24)

Do the validation targets pass because of the mechanisms, or only because the run starts on an empty map that fills up? Near East, seeds 13–20, 8,000 years each, every target scored on four 2,000-year windows (0–2000, 2000–4000, 4000–6000, 6000–8000), each re-based so that it is scored as if it started at year 0. Script: `scripts/transient.ts`. No change to sim behavior (statehash pins unchanged).

## Predictions (written before the runs)

Committed before the first 8,000-year run, so they can't be adjusted afterwards.

**Expected to hold in later windows:**
- *Alluvial concentration*: the densest cells sit where the land is richest; that is geography, not transient. Same score in every window.
- *Highland resistance*: at its cap from the start; a structural effect of mountain travel costs.
- *Rivers as frontiers*: geography plus border hysteresis; noisy, but no reason to depend on the fill-up.
- *Consolidation, then fragmentation*: rise and fall is the attractor the sim cycles on, so a 2,000-year window should hold about as many episodes as today's (about one). If anything more, since today's window spends its first centuries filling up.
- *Population swing*: measured from re-based year 500, already past the boom in today's window; crises and climate keep happening in steady state. Holds.
- *Collapse synchrony* (guard), *Alluvial density* (guard): hold; neither depends on the start.
- *State lifetimes* (guard): holds, but the median shorter than today's 361 y, because early states expand into empty land and live long.
- *Stasis* (guard): holds, roughly the same share.

**Expected to fail or degrade:**
- *City-states before territorial states*: the target is a claim about the start of history. In a later window it asks for no polity with half the alluvium in the window's first 300 years and at least 3 sizeable polities on average before the first one. In steady state that is a lottery on where the window falls in the unification cycle. Expected: median score below 1, about half the seeds or fewer passing.
- *Egypt unifies easily*: one of its three parts ("unifies sooner than the alluvium") also depends on where the window falls; the "longer spell" part should hold if the Nile's geography drives it. Expected: fewer seeds passing than today, about half.

**End of the transient:** population (~5× in 300 years) settles first, by year ~300–500; mean asabiyya and the polity count later, as the first generation of states ages out, by year ~800–1,000. Overall estimate: about 1,000 years.

## Method

(Filled in after the runs.)
