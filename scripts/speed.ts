/**
 * Speed baseline: one batch-style run (sim + validation recorder + scoring),
 * timed by part.  npx tsx scripts/speed.ts near_east 13 2000 [floor] ['<config JSON>']
 * With a floor (years/s), exits 1 if the sim is slower: the regression check
 * `npm test` used to run (flaky under parallel load, so it lives here now).
 * Profile with: node --cpu-prof --cpu-prof-dir=<dir> --import tsx scripts/speed.ts ...
 */
import { init } from "../sim/index";
import { createGrid } from "../sim/grid";
import { RunRecorder, SAMPLE_EVERY, scoreRun } from "../sim/validation";
import { loadMap } from "./hash";
import { parseConfig } from "./args";

const [name = "near_east", seed = "13", years = "2000", floor, config = "{}"] = process.argv.slice(2);
const map = loadMap(name);
const sim = init(map, parseConfig(config), Number(seed));
const rec = new RunRecorder(map, createGrid(map.width, map.height));
let tSim = 0;
let tRec = 0;
while (sim.year < Number(years)) {
  const t0 = performance.now();
  sim.step(SAMPLE_EVERY);
  const t1 = performance.now();
  rec.sample(sim);
  tSim += t1 - t0;
  tRec += performance.now() - t1;
}
const t2 = performance.now();
scoreRun(Number(seed), sim, rec, map);
const tScore = performance.now() - t2;
const total = tSim + tRec + tScore;
console.log(
  `${name} seed ${seed}, ${years} years: sim ${(tSim / 1000).toFixed(1)} s (${((1000 * sim.year) / tSim).toFixed(0)} years/s), ` +
    `recorder ${(tRec / 1000).toFixed(1)} s, scoring ${(tScore / 1000).toFixed(1)} s; overall ${((1000 * sim.year) / total).toFixed(0)} years/s`,
);
if (floor && Number(floor) > 0 && (1000 * sim.year) / tSim < Number(floor)) {
  console.error(`slower than the floor of ${floor} years/s`);
  process.exit(1);
}
