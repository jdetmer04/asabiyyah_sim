# Modelling primer

A crash course in the vocabulary and methods of fields that model complex systems (ecology, climate science, cliodynamics, archaeological simulation), and how Chronicle compares. Written Oct 23, 2026 for Jack and for agents new to the project. It is background, not a rule: CLAUDE.md and ROADMAP.md say what to do. Citations are given so claims can be checked; read the sources before leaning on a detail.

## 1. What kind of model this is

- **Cellular automaton (CA)**: cells on a grid, each with a state, updated by local rules from their neighbours. Chronicle is a CA on hexes with continuous states (P, A, culture, ...) and some non-local rules (power projection by Dijkstra, tribute gravity). Conway's Life is the minimal case.
- **Agent-based model (ABM)**: individual actors with rules. Chronicle is mostly a CA, but polities, cities and herder tribes behave like agents laid over the cells.
- **Generative model**: it explains a pattern by growing it from rules, rather than fitting a curve to it. Epstein's slogan, from *Generative Social Science* (2006): "If you didn't grow it, you didn't explain its emergence." This is the project's stance: city-states first, rivers as frontiers and Egypt unifying should *come out of* the rules, never be put in.
- **Models for insight vs. models for prediction** (Epstein 2008, "Why Model?"). Weather models predict; Chronicle explains. It will never say "Sargon in 2334 BCE". It can say "with these mechanisms, territorial states follow city-states on most seeds". Judge it by the second kind of claim.

## 2. Vocabulary

**What a model is made of**
- **State variables**: what changes over a run (P, A, owner, walls; `DynamicState`).
- **Parameters**: fixed numbers in the rules (`sim/paramTable.ts`). **Constants** are numbers deliberately not tuned (`sim/constants.ts`).
- **Forcing**: inputs from outside the system that drive it but aren't driven by it. Here: the climate series (Phase 2), and in Phase 5 palaeoclimate data (the 4.2-kiloyear event). The sim responds to forcing; it must never set it.
- **Initial conditions**: the state at year 0 (starting population, culture seeds).
- **Boundary conditions**: what is assumed at the map's edges. Right now the edge is a wall: nothing comes in. Off-map herders or Nubians would be *boundary forcing*. Like any forcing, set it from independent data, never from the outcome you want.
- **Givens**: this project's word for map data (rivers, marsh, oases, wind), ablated only with `--givens`.

**Behaviour over time**
- **Transient**: the early stretch while the system adjusts from its initial conditions.
- **Equilibrium / steady state**: what it settles into. In a stochastic model this isn't a fixed point but a **stationary distribution**: the statistics stop changing while the details keep moving. Jack's 20,000-year run showed this.
- **Attractor**: the region of states the system keeps returning to. Rise-and-fall cycles around a stable mean are an attractor (Turchin's "secular cycles").
- **Spin-up (burn-in)**: running the model before the clock starts until the transient has passed, so year 0 looks like a world with a past. Standard in climate and ocean models (deep oceans take millennia to spin up).
- **Ergodic**: long-run time averages equal averages across many runs, so one very long run and many short ones tell you the same thing. Only true at equilibrium; in the transient they differ.
- **Secular trend**: slow, directional change (cities getting bigger over millennia). A model with no accumulating state can't produce one. It only fluctuates around its attractor, so a trend needs something that builds up (technology, built capital, trade networks).
- **Path dependence / hysteresis**: where you end up depends on how you got there (border hysteresis h is literal hysteresis).

**Uncertainty and randomness**
- **Stochastic** vs. **deterministic**: Chronicle is stochastic but **reproducible** (seeded RNGs). That's why `statehash` pins work.
- **Ensemble**: many runs (seeds) of the same model. Climate science's key distinction maps directly onto this project: **weather** is one trajectory (one seed), **climate** is the ensemble's statistics. Validation targets are climate, which is why one seed never decides anything.
- **Parametric uncertainty**: not knowing the right parameter values. **Structural uncertainty**: not knowing the right equations. Ablations probe structure; sweeps probe parameters.
- **Sensitivity analysis**: how outputs respond to inputs. *Local* (nudge one parameter; the audit's sweep) vs. *global* (vary all at once and apportion the variance, e.g. Morris screening or Sobol indices; Saltelli et al., *Global Sensitivity Analysis: The Primer*, 2008). Global methods find interactions that one-at-a-time sweeps miss, at the price of many runs.

**Checking a model**
- **Verification**: does the code do what the spec says? (unit tests, statehash, determinism tests)
- **Validation**: does the spec resemble the world? (targets and guards)
- **Calibration** (tuning): adjusting parameters to fit data. Any data used for calibration can no longer validate.
- **Out-of-sample / held-out**: data or targets never used in tuning. This project holds out *seeds* (13–36) but not yet *targets*. Holding out a target is the stronger test.
- **Hindcast**: running a model on the past and comparing it with what happened. Everything here is a hindcast.
- **Overfitting**: matching noise rather than structure. With ~100 parameters and ~10 targets the risk is real.
- **Equifinality**: different parameter sets (or mechanisms) producing the same outcome, so a pass doesn't prove the mechanism. Ecologists' word (Beven, hydrology); also called non-identifiability.
- **The garden of forking paths**: trying many variants and keeping what passes inflates false positives even without bad intent (Gelman and Loken 2013). The cure is **pre-registration**: write the expected effect and what would falsify it *before* running.
- **Null model**: the simplest model that could produce the pattern by chance or by geometry alone. Ablations are nulls for one mechanism at a time. A stronger null: would a pattern appear on a featureless map with the same rules?
- **Stylized facts**: robust qualitative regularities a model should reproduce (rank-size of cities, Zipf's law). Most of this project's targets are stylized facts, not numbers.
- **Docking (model alignment)**: re-implementing a model independently to check that results match (Axtell et al. 1996). The `tools/pipeline/grid.py` ↔ `sim/grid.ts` pin is a tiny docking test.

**Scale**
- **Resolution dependence**: results change with cell size. Here the 10 km vs. 15 km maps (stasis depends on hex size, and the asabiyya frontier band is one hex wide). Geographers call the general problem the modifiable areal unit problem.
- **Sub-grid parameterization**: representing processes smaller than a cell by formulas (climate models parameterize clouds). `riverAccess` decaying across flat land is a sub-grid canal parameterization. Rules stated per km, not per hex (core-rules "Scale"), are the right instinct.

## 3. How the neighbouring fields work

**Ecology (agent-based models).** The closest methodological cousin.
- *Pattern-oriented modelling* (Grimm et al. 2005, *Science*): a model earns trust by reproducing *several* patterns at different scales at once, especially ones it wasn't tuned on. One pattern can be fit by many wrong models; five patterns at once rarely are.
- *The ODD protocol* (Overview, Design concepts, Details; Grimm et al. 2006, updated 2010 and 2020) is the standard way to describe an ABM so others can rebuild it. `core-rules.md` already does much of this; an ODD summary at the top would make the project legible to modellers.
- *"Virtual ecologist"*: sample the model the way a field researcher would sample reality (sparse sites, noisy counts) before comparing. The archaeological version would be scoring the sim as a site survey sees it (sites over a size, per period) rather than as true population.

**Climate and weather science.** The source of spin-up, forcing, ensembles and "weather vs. climate". Also *model intercomparison* (many groups run the same experiment on different models, CMIP) and *data assimilation* (nudging a model toward observations in flight). Assimilation is the opposite of this project's no-railroading rule and is right for forecasting, wrong for explanation. Box's line belongs here: "All models are wrong, but some are useful."

**Cliodynamics.** Turchin's programme of mathematical history.
- *Historical Dynamics* (2003): asabiyya and metaethnic frontiers (Rule 5's source), secular cycles, the structural-demographic theory.
- *Turchin et al. 2013, PNAS*, "War, space, and the evolution of Old World complex societies": a grid model in which military technology spreading from the steppe predicts where large states arose, 1500 BCE–1500 CE. It is the nearest published relative of Chronicle; read it before Phase 6.
- *Seshat: Global History Databank*: coded data on past polities. A possible validation source; its licence is CC BY-NC-SA, which would carry over (ROADMAP).
- Critiques worth knowing: coding coarse, uncertain historical data into numbers, and treating cycles as laws. Jack's "match the large-scale form, don't overclaim" is the usual defence.

**Archaeological simulation.**
- *Artificial Anasazi* (Axtell et al. 2002, PNAS; Long House Valley, Arizona): households farming under reconstructed climate reproduced the rise of settlement but not the abandonment around 1300 CE. The mismatch was the finding: environment alone didn't explain the collapse. That is the right attitude to a failed target ("a finding to record, not a number to tune toward", ROADMAP).
- *Modeling Ancient Settlement Systems* (MASS; Wilkinson, Christiansen and others, Chicago and Argonne, 2000s): agent simulations of Bronze Age Upper Mesopotamia (households, herding, the steppe margin). Close in subject; worth a literature check before the urbanization work.
- *Land-use reconstructions*: ArchaeoGLOBE (Stephens et al. 2019, *Science*), expert estimates of land use by region and period, and KK10 / HYDE, model-based. Possible independent checks for "civilization everywhere at once". Check resolution and licence first.

**Economics and complex systems.** Stylized facts, power laws (city rank-size), and the Santa Fe tradition (Sugarscape: Epstein and Axtell, *Growing Artificial Societies*, 1996), the canonical "grow a society on a grid" model.

## 4. Chronicle against this checklist

Already done well:
- verification (statehash pins, determinism tests, a docking pin, the app smoke test);
- ensembles with paired seeds and held-out seeds (`--compare`, z per measure);
- ablations as nulls for each mechanism, and retiring decided switches;
- a decision log that records rejected alternatives (rare even in published work);
- per-km parameters, aware of resolution;
- stylized-fact targets rather than dates;
- a strict line between forcing (climate data) and outcome (no rule names a place).

Missing or worth adding:
- **A transient check**: which targets pass only during the start-up transient? Done Oct 24: [history/2026-10-24-transient-check.md](history/2026-10-24-transient-check.md).
- **Spin-up**, so year 0 is not a population boom. Tried and not adopted (the boom became a bust; [history/2026-11-01-urbanization-log.md](history/2026-11-01-urbanization-log.md), "As built: step B"); an earlier start year was preferred.
- **A held-out target** that is never tuned toward, only checked.
- **Pre-registration** in each mechanism's design doc: expected direction, measure and falsifier, written before the first batch.
- **Boundary forcing from independent data**, set before looking at outcomes (the off-map ring).
- **Global sensitivity analysis** (Morris screening is cheap) once the mechanism set settles, to find interactions.
- **An ODD summary** at the top of core-rules.md, so outside modellers can read the project.
- **A secular driver**: something that accumulates, or the sim stays at its attractor forever. City memory (know-how held by cities, lengthening a state's reach) is one; built irrigation (tried, off), technology and trade are not in.
