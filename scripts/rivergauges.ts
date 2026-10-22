/**
 * Routed river flow against real discharge: the biggest river edge within
 * R km (default 20) of each gauge, next to an approximate natural (pre-dam)
 * mean flow from memory and common references (orders of magnitude, not
 * sourced figures). For checking map rebuilds (docs/worldgen.md, section 6).
 *   npx tsx scripts/rivergauges.ts [map name or .chmap path] [R km]
 * A gauge reads 0 when no river edge is near it (below the pipeline's
 * 15 m^3/s threshold, or routed elsewhere).
 */
import { readFileSync } from "node:fs";
import { parseChmap } from "../ui/mapFile";
import { createGrid } from "../sim/grid";

const G: [string, number, number, number][] = [
  ["Euphrates @Carchemish", 38.01, 36.83, 850], ["Euphrates @Hit", 42.83, 33.64, 900],
  ["Tigris @Mosul", 43.13, 36.34, 650], ["Tigris @Baghdad", 44.37, 33.31, 1240],
  ["Gt Zab @Eski Kelek", 43.68, 36.27, 420], ["Lt Zab @Dukan", 44.95, 35.95, 200], 
  ["Karun @Ahvaz", 48.68, 31.32, 700], ["Karkheh @Susa", 48.30, 32.2, 190], ["Khabur @Hasakah", 40.75, 36.5, 40],
  ["Orontes @Antakya", 36.17, 36.2, 75], ["Jordan @Jericho", 35.55, 31.85, 40],
  ["Seyhan @Adana", 35.32, 37.0, 200], ["Ceyhan", 35.8, 37.15, 220],
  ["Gt Menderes", 27.6, 37.8, 100], ["Aras @Nakhchivan", 45.4, 39.2, 200], ["Kura @Mingachevir", 47.0, 40.75, 380],
  ["Sefid Rud", 49.65, 36.9, 150], ["Zayandeh @Isfahan", 51.67, 32.65, 45], ["Kur @Marvdasht", 52.8, 29.95, 30],
  ["Qom Rud", 50.9, 34.65, 15],
  ["Mand (Fars)", 51.8, 28.2, 50], ["Halil (Jiroft)", 57.7, 28.6, 15],
];
const arg = process.argv[2] ?? "near_east", R = +(process.argv[3] ?? 20);
const path = arg.endsWith(".chmap") ? arg : new URL(`../public/maps/${arg}.chmap`, import.meta.url);
const buf = readFileSync(path);
const map = parseChmap(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const grid = createGrid(map.width, map.height);
for (const [name, lo, la, real] of G) {
  let f = 0;
  for (let i = 0; i < map.width * map.height; i++) {
    const dx = (map.lon![i] - lo) * 111 * Math.cos((la * Math.PI) / 180), dy = (map.lat![i] - la) * 111;
    if (Math.hypot(dx, dy) > R) continue;
    for (let d = 0; d < 6; d++) { const e = grid.edgeOf[i * 6 + d]; if (e >= 0) f = Math.max(f, map.riverFlow[e]); }
  }
  console.log(`${name.padEnd(22)} map ${String(Math.round(f)).padStart(5)}  real ~${real}  ratio ${(f / real).toFixed(2)}`);
}
