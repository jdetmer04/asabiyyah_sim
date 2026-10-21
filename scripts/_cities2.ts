import { readFileSync } from "node:fs";
import { init } from "../sim/index";
import { parseChmap } from "../ui/mapFile";
import { rankSizeSlope, regions } from "../sim/validation";
const [name = "near_east", seed = "1", years = "1965", cfg = "{}"] = process.argv.slice(2);
const buf = readFileSync(`public/maps/${name}.chmap`);
const m = parseChmap(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const { core } = regions(m);
const sim = init(m, JSON.parse(cfg), Number(seed));
const t0 = Date.now();
for (const y of [200, 1000, Number(years)]) {
  sim.step(y - sim.year);
  const s = sim.state;
  const live = s.cities.filter((c) => c.abandonedYear === null);
  const sizes = live.map((c) => s.urban[c.cell]).sort((a, b) => b - a);
  const st = sim.stats();
  const coreN = live.filter((c) => core[c.cell]).length;
  console.log(`${cfg} year ${y}: ${live.length} cities standing (${s.cities.length - live.length} abandoned), ${coreN} on the alluvium; top ${sizes.slice(0, 6).map((u) => (u / 1000).toFixed(1) + "k").join(" ")}; rank-size ${rankSizeSlope(sizes.filter((u) => u >= 1000)).toFixed(2)}; urban ${(100 * st.urbanPopulation / (st.urbanPopulation + st.totalPopulation)).toFixed(1)}%`);
}
console.log(`  ${Date.now() - t0} ms`);
