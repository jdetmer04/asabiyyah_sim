/**
 * Lists the biggest cities at years 200, 500 and the end, each with its
 * nearest landmark, holder and catchment: a quick check of where cities grow.
 *   npx tsx scripts/topcities.ts near_east 13 2000
 */
import { readFileSync } from "node:fs";
import { init } from "../sim/index";
import { parseChmap } from "../ui/mapFile";
const [name = "mesopotamia", seed = "13", years = "1000"] = process.argv.slice(2);
const buf = readFileSync(`public/maps/${name}.chmap`);
const m = parseChmap(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const sim = init(m, {}, Number(seed));
const lms = (m.landmarks ?? []) as { name: string; lon?: number; lat?: number }[];
for (const y of [200, 500, Number(years)]) {
  sim.step(y - sim.year);
  const st = sim.stats();
  const cs = sim.state.cities.map((c) => ({ c, u: sim.state.urban[c.cell] })).sort((a, b) => b.u - a.u);
  const big = cs.filter((x) => x.u >= 1000).length;
  console.log(`year ${y}: ${sim.state.cities.length} cities, ${big} >= 1k; urban ${(st.urbanPopulation / 1e3).toFixed(0)}k = ${(100 * st.urbanPopulation / (st.urbanPopulation + st.totalPopulation)).toFixed(1)}% of people; largest ${st.largestCity.toFixed(0)}`);
  for (const { c, u } of cs.slice(0, 8)) {
    const lat = m.lat![c.cell], lon = m.lon![c.cell];
    let near = "", nd = 1e9;
    for (const l of lms) { if (l.lon === undefined) continue; const d = Math.hypot((l.lon - lon) * Math.cos(lat * Math.PI / 180), l.lat! - lat) * 111; if (d < nd) { nd = d; near = l.name; } }
    const q = sim.query(c.cell);
    console.log(`   #${c.id} ${u.toFixed(0)} people, ${lat.toFixed(2)}N ${lon.toFixed(2)}E (${nd.toFixed(0)} km from ${near}), holder #${c.holder}${q.city?.isCapital ? " capital" : ""}, ${q.city?.catchmentCells} cells, polity ${q.polity?.cells ?? 0} cells`);
  }
}
