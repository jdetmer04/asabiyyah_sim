/**
 * What a region looks like in the map data and in a run: rain, farmed cells,
 * river and oasis access, Ymax, people, owned cells and urban people, for
 * named lat/lon boxes. For checking map corrections (docs/worldgen.md, section 11)
 * and regional patterns.
 *   npx tsx scripts/regionstats.ts [map] [seed] [year] ['<config JSON>']
 * Boxes are below; add your own (latMin, latMax, lonMin, lonMax).
 */
import { init } from "../sim/index";
import { loadMap } from "./hash";
import { parseConfig } from "./args";

const BOXES: [string, number, number, number, number][] = [
  ["Lower Mesopotamia", 31, 32, 45, 46.5],
  ["Egypt, Nile valley", 25, 30, 30.5, 33],
  ["Dasht-e Kavir", 34, 35.5, 52.5, 56],
  ["Dasht-e Lut", 29.5, 32, 57.5, 59.5],
  ["Anshan / Kur basin", 29.5, 30.5, 51.8, 53.5],
  ["Susiana", 31.5, 32.8, 48, 49.5],
  ["Fars-Hormozgan coast", 26, 28, 52, 58],
  ["Zagros / Urmia above 1,000 m", 33.5, 38.5, 44.5, 49],
  ["Kura / Azerbaijan", 38.5, 42, 44, 50.5],
  ["Kavir playa below 900 m", 34, 35.6, 51.8, 56],
  ["Marvdasht (Anshan plain)", 29.7, 30.3, 52.3, 53.2],
  ["Isfahan oasis (Zayandeh)", 32.3, 32.9, 51.3, 52.4],
  ["Khorasan (Neyshabur-Torbat)", 35, 37, 57.5, 60],
  ["Assyria (Mosul-Erbil)", 35.8, 36.8, 42.8, 44.5],
  ["Konya plain", 37.2, 38.2, 32.2, 34],
];
/** Cells above (below) this elevation only, for boxes named "... above (below) N m". */
const minElevation = (name: string) => Number(/above ([\d,]+) m/.exec(name)?.[1].replace(",", "") ?? -Infinity);
const maxElevation = (name: string) => Number(/below ([\d,]+) m/.exec(name)?.[1].replace(",", "") ?? Infinity);

const [name = "near_east", seed = "13", year = "1500", config = "{}"] = process.argv.slice(2);
const map = loadMap(name);
if (!map.lat || !map.lon) throw new Error("needs a map with lat/lon");
const sim = init(map, parseConfig(config), Number(seed));
sim.step(Number(year));
const s = sim.state;
const st = sim.statics;
console.log(`${name}, seed ${seed}, year ${sim.year}, config ${config}`);
console.log("region | land cells | rain mm (P10 / median / P90) | farmed | mean river access | oasis | Ymax per cell | people per cell | owned | urban %");
for (const [label, la0, la1, lo0, lo1] of BOXES) {
  const zMin = minElevation(label);
  const zMax = maxElevation(label);
  const rain: number[] = [];
  let farmed = 0, access = 0, oasis = 0, ymax = 0, people = 0, owned = 0, urban = 0, fed = 0;
  for (let i = 0; i < s.P.length; i++) {
    if (!map.land[i] || map.lat[i] < la0 || map.lat[i] >= la1 || map.lon[i] < lo0 || map.lon[i] >= lo1 || map.elevation[i] <= zMin || map.elevation[i] > zMax) continue;
    rain.push(map.rainfall[i]);
    if (st.Ymax[i] > 0) farmed++;
    access += st.riverAccess[i];
    oasis += map.oasis?.[i] ?? 0;
    ymax += st.Ymax[i];
    people += s.P[i];
    if (s.owner[i]) owned++;
    urban += s.urban[i] + s.residents[i];
    fed += s.urban[i];
  }
  const n = rain.length;
  if (!n) {
    console.log(`${label} | not on this map`);
    continue;
  }
  rain.sort((a, b) => a - b);
  const q = (p: number) => rain[Math.floor(p * (n - 1))].toFixed(0);
  console.log(
    `${label} | ${n} | ${q(0.1)} / ${q(0.5)} / ${q(0.9)} | ${farmed} | ${(access / n).toFixed(2)} | ${oasis.toFixed(1)} | ${(ymax / n).toFixed(0)} | ${(people / n).toFixed(0)} | ${owned} | ${((100 * urban) / Math.max(1, people + fed)).toFixed(1)}`,
  );
}
