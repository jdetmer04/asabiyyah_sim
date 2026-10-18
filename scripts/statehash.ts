/**
 * Prints a hash of the sim state after a run, to confirm that a refactor
 * leaves results bit-identical:  npx tsx scripts/statehash.ts mesopotamia 7 600 '{"culture":false,"cultureFrontier":false}'
 */
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { init } from "../sim/index";
import { parseChmap } from "../ui/mapFile";

const [name = "mesopotamia", seed = "7", years = "600", config = "{}"] = process.argv.slice(2);
const buf = readFileSync(new URL(`../public/maps/${name}.chmap`, import.meta.url));
const map = parseChmap(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const sim = init(map, JSON.parse(config), Number(seed));
const t0 = Date.now();
sim.step(Number(years));
const { P, A, owner, polities } = sim.state;
const h = createHash("sha256");
for (const a of [P, A, owner]) h.update(new Uint8Array(a.buffer, a.byteOffset, a.byteLength));
h.update(JSON.stringify(polities));
const alive = polities.filter((p) => p.deathYear === null).length;
console.log(`${name} seed ${seed} year ${sim.year}: ${h.digest("hex").slice(0, 16)}  polities ${polities.length} (${alive} alive)  ${Date.now() - t0} ms`);
