import { readFileSync } from "node:fs";
import { init } from "../sim/index";
import { parseChmap } from "../ui/mapFile";
import { rankSizeSlope, regions } from "../sim/validation";
const [name = "near_east", seed = "1", years = "1965", cfg = "{}"] = process.argv.slice(2);
const buf = readFileSync(`public/maps/${name}.chmap`);
const m = parseChmap(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const { core, egypt } = regions(m);
const sim = init(m, JSON.parse(cfg), Number(seed));
for (const y of [300, 1000, Number(years)]) {
  sim.step(y - sim.year);
  const s = sim.state;
  const live = s.cities.filter((c) => c.abandonedYear === null);
  const size = (c: { cell: number }) => s.urban[c.cell] + s.residents[c.cell];
  const sizes = live.map(size).sort((a, b) => b - a);
  const share = (mask: Uint8Array) => { let u = 0, f = 0, p = 0; for (const c of live) if (mask[c.cell]) { u += size(c); f += s.urban[c.cell]; } for (let i = 0; i < s.P.length; i++) if (mask[i]) p += s.P[i]; return (100 * u / Math.max(1, p + f)).toFixed(1); };
  const st = sim.stats();
  console.log(`${cfg} y${y}: ${live.length} cities (${live.filter((c) => core[c.cell]).length} alluvium); top ${sizes.slice(0, 6).map((u) => (u / 1000).toFixed(1) + "k").join(" ")}; rank ${rankSizeSlope(sizes.filter((u) => u >= 1000)).toFixed(2)}; urban ${(100 * st.urbanShare).toFixed(1)}% (alluvium ${share(core)}%, Egypt ${share(egypt)}%); residents ${(live.reduce((a, c) => a + s.residents[c.cell], 0) / 1000).toFixed(0)}k`);
}
