/**
 * Urbanization measures (docs/urbanization-design.md, sections 2 and 7), per
 * seed in parallel:
 * Windows run from `from` (default SCORE_FROM, 3000 BCE); the first 10k city is in run years.
 *   1. growth: all people (farmers, herders, fed urban) at 300 and 1000 years
 *      after `from`, over `from`;
 *   2. density: farmers per farmed cell over years 500-1500 in lat/lon areas,
 *      relative to the alluvium core (validation.ts's box);
 *   3. urban share (as computeStats) over years 0-1000 and the first year a
 *      city reaches 10,000, per group of culture regions (ui/chronicle.ts).
 *   4. alluvium cities of at least 1,000 and 3,000 people, at the first year one
 *      polity holds half its farmers and on average from `from`.
 * Areas and regions are a display partition for this script; the sim never
 * names a place.
 *   npx tsx scripts/urbanization.ts [--seeds 13-20] [--years 2750] [--from 750] [--config '<json>'] [--label name] [--compare name]
 * Writes reports/urbanization-<label>.json; --compare prints paired medians
 * against a saved label.
 */
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { createGrid } from "../sim/grid";
import { init } from "../sim/index";
import { computeStatics } from "../sim/statics";
import { regions as validationRegions } from "../sim/validation";
import { cultureRegions } from "../ui/chronicle";
import { SCORE_FROM } from "../sim/constants";
import { loadMap } from "./hash";
import { parseConfig, parseSeeds } from "./args";

const root = new URL("..", import.meta.url);

/** Groups of culture seeds (by name in cultures.json) */
const GROUPS: [string, string[]][] = [
  ["Alluvium", ["Sumer (Uruk)", "North Babylonia (Kish)"]],
  ["Susiana", ["Susiana (Susa)"]],
  ["Egypt", ["Upper Egypt (Naqada, Abydos)", "Lower Egypt (Buto, Maadi)"]],
  ["N Mesopotamia", ["Jezira (Tell Brak)"]],
  ["W Syria", ["Western Syria (Ebla)"]],
  ["Anatolia", ["Central Anatolia (Hatti)", "South-central Anatolia (Konya)"]],
  ["Troad", ["Troad and the Aegean coast (Troy)"]],
  ["Kura-Araxes", ["Transcaucasia", "Eastern Anatolia", "Urmia basin (Hasanlu, Yanik Tepe)"]],
  ["NE Iran", ["Northeast Iran (Hissar)"]],
];

/** Density areas: [name, latMin, latMax, lonMin, lonMax, elevation above, elevation at most] */
const AREAS: [string, number, number, number, number, number, number][] = [
  ["Anatolian plateau > 700 m", 37, 41, 30, 38, 700, Infinity],
  ["Armenian highland > 1,200 m", 38, 41.5, 40, 46.5, 1200, Infinity],
  ["Kura-Aras lowland < 300 m", 38.5, 42, 44, 50.5, -Infinity, 300],
  ["Caspian coast < 300 m", 36, 38.5, 48.5, 54, -Infinity, 300],
  ["Pontic coast < 300 m", 40.8, 42, 31, 42, -Infinity, 300],
  ["Upper Mesopotamia", 36, 37.5, 38, 43, -Infinity, Infinity],
  ["Levant", 31, 36.5, 34.5, 37, -Infinity, Infinity],
];

interface SeedResult {
  seed: number;
  people: { year: number; total: number }[];
  /** Area density over the alluvium core's, years 500-1500 (NaN if the run is shorter) */
  density: Record<string, number>;
  urban: Record<string, number>;
  firstCity10k: Record<string, number | null>;
  /** Cities in the alluvium core of at least 1,000 and 3,000 people: at the first year one polity holds half its farmers, and on average over the scored run */
  coreCities: Record<string, number>;
}

function runWorker(seed: number, years: number, config: object, from: number): SeedResult {
  const map = loadMap("near_east");
  const grid = createGrid(map.width, map.height);
  const sim = init(map, config, seed);
  const reg = cultureRegions(map, grid, sim.statics.moveGraph);
  const seeds = map.cultureSeeds ?? [];
  const groupOf = new Int32Array(reg.cultures.length).fill(-1);
  reg.cultures.forEach((c, r) => {
    const name = seeds.find((s) => s.culture.slice(0, 3).every((v, k) => v === c[k]))?.name ?? "";
    groupOf[r] = GROUPS.findIndex(([, names]) => names.includes(name));
  });
  const n = map.land.length;
  const group = new Int32Array(n).fill(-1);
  for (let i = 0; i < n; i++) if (reg.of[i] >= 0) group[i] = groupOf[reg.of[i]];
  const core = validationRegions(map).core;
  const area = new Int32Array(n).fill(-1);
  for (let i = 0; i < n; i++) {
    if (!map.land[i]) continue;
    const z = map.elevation[i];
    AREAS.forEach(([, a0, a1, o0, o1, zMin, zMax], k) => {
      if (map.lat![i] >= a0 && map.lat![i] < a1 && map.lon![i] >= o0 && map.lon![i] < o1 && z > zMin && z <= zMax) area[i] = k;
    });
  }
  const G = GROUPS.length;
  const urbanSum = new Float64Array(G);
  const urbanN = new Float64Array(G);
  const first: (number | null)[] = new Array(G).fill(null);
  const densSum = new Float64Array(AREAS.length);
  let coreSum = 0;
  const people: { year: number; total: number }[] = [];
  const coreCities: Record<string, number> = {};
  let cSum1 = 0, cSum3 = 0, cN = 0;
  const owned = new Map<number, number>();
  const s = sim.state;
  // Farmed land as Rule 1 has it without fishing, so fish-only desert shores don't dilute an area's density.
  const fieldY = (sim.config as { fishing?: boolean }).fishing ? computeStatics(map, grid, { ...sim.config, fishing: false }).Ymax : sim.statics.Ymax;
  const farmed = (i: number) => fieldY[i] > 0;
  for (let y = 0; y <= years; y += 5) {
    if (y > 0) sim.step(5);
    let total = 0;
    const farmers = new Float64Array(G);
    const fed = new Float64Array(G);
    const urban = new Float64Array(G);
    const big = new Float64Array(G);
    for (let i = 0; i < n; i++) {
      total += s.P[i] + (s.herders?.[i] ?? 0) + s.urban[i];
      if (group[i] >= 0) farmers[group[i]] += s.P[i];
    }
    for (const c of s.cities) {
      if (c.abandonedYear !== null) continue;
      const g = group[c.cell];
      if (g < 0) continue;
      const u = s.urban[c.cell] + s.residents[c.cell];
      urban[g] += u;
      fed[g] += s.urban[c.cell];
      big[g] = Math.max(big[g], u);
    }
    if (y % 25 === 0) {
      let big1 = 0, big3 = 0, coreP = 0;
      owned.clear();
      for (let i = 0; i < n; i++) {
        if (!core[i]) continue;
        coreP += s.P[i];
        if (s.owner[i]) owned.set(s.owner[i], (owned.get(s.owner[i]) ?? 0) + s.P[i]);
      }
      for (const c of s.cities) {
        if (c.abandonedYear !== null || !core[c.cell]) continue;
        const u = s.urban[c.cell] + s.residents[c.cell];
        if (u >= 1000) big1++;
        if (u >= 3000) big3++;
      }
      if (y >= from) { cSum1 += big1; cSum3 += big3; cN++; }
      if (coreCities["at unity ≥1k"] === undefined && coreP > 0 && Math.max(0, ...owned.values()) >= 0.5 * coreP) {
        coreCities["unity year"] = y;
        coreCities["at unity ≥1k"] = big1;
        coreCities["at unity ≥3k"] = big3;
      }
    }
    if (y >= from && (y - from) % 50 === 0) people.push({ year: y - from, total });
    for (let g = 0; g < G; g++) {
      if (first[g] === null && big[g] >= 10_000) first[g] = y;
      if (y >= from && y <= from + 1000 && y % 25 === 0) {
        urbanSum[g] += farmers[g] + fed[g] > 0 ? urban[g] / (farmers[g] + fed[g]) : 0;
        urbanN[g]++;
      }
    }
    if (y >= from + 500 && y <= from + 1500 && y % 25 === 0) {
      const p = new Float64Array(AREAS.length);
      const f = new Float64Array(AREAS.length);
      let cp = 0;
      let cf = 0;
      for (let i = 0; i < n; i++) {
        if (!farmed(i)) continue;
        if (area[i] >= 0) {
          p[area[i]] += s.P[i];
          f[area[i]]++;
        }
        if (core[i]) {
          cp += s.P[i];
          cf++;
        }
      }
      const coreD = cf ? cp / cf : 0;
      coreSum += coreD;
      for (let k = 0; k < AREAS.length; k++) densSum[k] += f[k] ? p[k] / f[k] : 0;
    }
  }
  const density: Record<string, number> = {};
  AREAS.forEach(([name], k) => (density[name] = coreSum > 0 ? densSum[k] / coreSum : NaN));
  const urban: Record<string, number> = {};
  const firstCity10k: Record<string, number | null> = {};
  GROUPS.forEach(([name], g) => {
    urban[name] = urbanN[g] ? urbanSum[g] / urbanN[g] : 0;
    firstCity10k[name] = first[g];
  });
  coreCities["mean ≥1k"] = cN ? cSum1 / cN : 0;
  coreCities["mean ≥3k"] = cN ? cSum3 / cN : 0;
  return { seed, people, density, urban, firstCity10k, coreCities };
}

const median = (xs: number[]) => {
  const v = xs.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return NaN;
  const m = v.length >> 1;
  return v.length & 1 ? v[m] : (v[m - 1] + v[m]) / 2;
};

/** Per-seed scalar measures, keyed for tables and comparisons. never (no 10k city) counts as `years + 1`. */
function measures(r: SeedResult, years: number): Record<string, number> {
  const at = (y: number) => r.people.find((p) => p.year === y)?.total ?? NaN;
  const out: Record<string, number> = { "growth 0-300 (×)": at(300) / at(0), "growth 0-1000 (×)": at(1000) / at(0) };
  for (const [k, v] of Object.entries(r.density)) out[`density ${k} (× alluvium)`] = v;
  for (const [k, v] of Object.entries(r.urban)) out[`urban % 0-1000 ${k}`] = 100 * v;
  for (const [k, v] of Object.entries(r.coreCities ?? {})) out[`alluvium cities ${k}`] = v;
  for (const [k, v] of Object.entries(r.firstCity10k)) out[`first 10k city ${k} (year)`] = v ?? years + 1;
  return out;
}

async function main() {
  const argv = process.argv.slice(2);
  const arg = (k: string) => {
    const i = argv.indexOf(`--${k}`);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  if (argv[0] === "--worker") {
    console.log(JSON.stringify(runWorker(Number(argv[1]), Number(argv[2]), JSON.parse(argv[3]), Number(argv[4]))));
    return;
  }
  const seeds = parseSeeds(arg("seeds") ?? "13-20");
  const years = Number(arg("years") ?? 2750);
  const from = Number(arg("from") ?? SCORE_FROM);
  const config = JSON.stringify(parseConfig(arg("config") ?? "{}"));
  const label = arg("label") ?? "latest";
  const self = fileURLToPath(import.meta.url);
  const limit = Math.max(1, availableParallelism() - 1);
  const results: SeedResult[] = [];
  const queue = [...seeds];
  await Promise.all(
    Array.from({ length: Math.min(limit, seeds.length) }, async () => {
      while (queue.length) {
        const seed = queue.shift()!;
        const out = await new Promise<string>((res, rej) => {
          let buf = "";
          const ch = spawn(process.execPath, ["--import", "tsx", self, "--worker", `${seed}`, `${years}`, config, `${from}`], { cwd: fileURLToPath(root) });
          ch.stdout.on("data", (d) => (buf += d));
          ch.stderr.on("data", (d) => process.stderr.write(d));
          ch.on("close", (c) => (c ? rej(new Error(`seed ${seed} exited ${c}`)) : res(buf)));
        });
        results.push(JSON.parse(out.trim().split("\n").pop()!));
      }
    }),
  );
  results.sort((a, b) => a.seed - b.seed);
  mkdirSync(new URL("reports/", root), { recursive: true });
  writeFileSync(new URL(`reports/urbanization-${label}.json`, root), JSON.stringify({ config, years, from, results }));
  const base = arg("compare");
  const before = base ? (JSON.parse(readFileSync(new URL(`reports/urbanization-${base}.json`, root), "utf8")) as { years: number; from?: number; results: SeedResult[] }) : null;
  if (before && (before.years !== years || (before.from ?? from) !== from)) throw new Error(`--compare: ${base} ran ${before.years} years, scored from ${before.from ?? "an unrecorded year"}`);
  // Paired by seed: only the seeds both runs have.
  const pairs = before ? results.flatMap((r) => before.results.filter((b) => b.seed === r.seed).map((b) => [r, b] as const)) : null;
  if (pairs && !pairs.length) throw new Error(`--compare: no seeds shared with ${base}`);
  const mine = (pairs ? pairs.map(([r]) => r) : results).map((r) => measures(r, years));
  const theirs = pairs ? pairs.map(([, b]) => measures(b, years)) : null;
  console.log(`Urbanization measures, near_east, seeds ${seeds[0]}-${seeds[seeds.length - 1]}, ${years} years, config ${config}`);
  console.log(theirs ? `| Measure | ${base} | this | paired Δ (median) |\n| --- | --- | --- | --- |` : "| Measure | Median | P25 | P75 |\n| --- | --- | --- | --- |");
  const fmt = (x: number) => (Number.isFinite(x) ? (Math.abs(x) >= 100 ? x.toFixed(0) : x.toFixed(2)) : "–");
  for (const key of Object.keys(mine[0])) {
    const v = mine.map((m) => m[key]);
    if (theirs) {
      const t = theirs.map((m) => m[key]);
      console.log(`| ${key} | ${fmt(median(t))} | ${fmt(median(v))} | ${fmt(median(v.map((x, k) => x - t[k])))} |`);
    } else {
      const q = [...v].sort((a, b) => a - b);
      console.log(`| ${key} | ${fmt(median(v))} | ${fmt(q[Math.floor(q.length / 4)])} | ${fmt(q[Math.floor((3 * q.length) / 4)])} |`);
    }
  }
}

main();
