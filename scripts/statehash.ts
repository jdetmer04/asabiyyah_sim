/**
 * Prints a hash of the full sim state after a run, to confirm that a refactor
 * leaves results bit-identical:  npx tsx scripts/statehash.ts mesopotamia 7 600 '{"culture":false,"cultureFrontier":false}'
 * checks/statehash.test.ts pins four of these hashes.
 */
import { init } from "../sim/index";
import { hashSim, loadMap } from "./hash";
import { parseConfig } from "./args";

const [name = "mesopotamia", seed = "7", years = "600", config = "{}"] = process.argv.slice(2);
const sim = init(loadMap(name), parseConfig(config), Number(seed));
const t0 = performance.now();
sim.step(Number(years));
const ms = performance.now() - t0;
const alive = sim.state.polities.filter((p) => p.deathYear === null).length;
console.log(
  `${name} seed ${seed} year ${sim.year}: ${hashSim(sim)}  polities ${sim.state.polities.length} (${alive} alive)  ${ms.toFixed(0)} ms (${((1000 * Number(years)) / ms).toFixed(0)} years/s)`,
);
