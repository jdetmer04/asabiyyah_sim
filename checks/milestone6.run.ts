/**
 * One seed of the milestone 6 check, printed as JSON: milestone6.test.ts runs
 * its seeds as separate processes, in parallel.  npx tsx checks/milestone6.run.ts <seed>
 */
import { createGrid } from "../sim/grid";
import { init } from "../sim/index";
import { RunRecorder, SAMPLE_EVERY, scoreRun, type RunScore } from "../sim/validation";
import { loadMap } from "../scripts/hash";

/** What a seed's run reports: its scores and its rise-and-fall polities. */
export interface SeedCheck {
  seed: number;
  score: RunScore;
  cases: string[];
}

const YEARS = 2000;

/** Polity ids that rose and fell, from their population shares at each sample and the split events. */
function riseAndFall(hist: Map<number, { year: number; share: number }[]>, events: readonly { type: string; parent?: number; year: number }[]): string[] {
  const splitYears = new Map<number, number[]>();
  for (const e of events) if (e.type === "split") splitYears.set(e.parent!, [...(splitYears.get(e.parent!) ?? []), e.year]);
  const cases: string[] = [];
  for (const [id, h] of hist) {
    const peak = h.reduce((a, b) => (b.share > a.share ? b : a));
    if (peak.share < 0.1) continue;
    const window = h.filter((pt) => pt.year > peak.year && pt.year <= peak.year + 300);
    const died = h[h.length - 1].year < Math.min(peak.year + 300, YEARS);
    const fell = died || window.some((pt) => pt.share <= peak.share / 2);
    const splits = (splitYears.get(id) ?? []).filter((y) => y > peak.year && y <= peak.year + 300).length;
    if (fell && splits >= 2) cases.push(`#${id}: ${(100 * peak.share).toFixed(0)}% in year ${peak.year}, then ${splits} splits`);
  }
  return cases;
}

const seed = Number(process.argv[2]);
const map = loadMap("mesopotamia");
const sim = init(map, {}, seed);
const rec = new RunRecorder(map, createGrid(map.width, map.height));
const hist = new Map<number, { year: number; share: number }[]>();
while (sim.year < YEARS) {
  sim.step(SAMPLE_EVERY);
  rec.sample(sim);
  const pop = new Map<number, number>();
  let total = 0;
  for (let i = 0; i < sim.state.P.length; i++) {
    total += sim.state.P[i];
    const o = sim.state.owner[i];
    if (o) pop.set(o, (pop.get(o) ?? 0) + sim.state.P[i]);
  }
  for (const [id, p] of pop) hist.set(id, [...(hist.get(id) ?? []), { year: sim.year, share: p / total }]);
}
const out: SeedCheck = { seed, score: scoreRun(seed, sim, rec, map), cases: riseAndFall(hist, sim.events) };
console.log(JSON.stringify(out));
