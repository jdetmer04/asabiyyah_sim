/**
 * Batch runs over seeds, scored against the validation targets
 * (sim/validation.ts). Seeds are spread over parallel child processes.
 *
 *   npm run batch -- --seeds 1-12 --years 3000 --config '{"adminReachKm":40}'
 *
 * Options:
 *   --seeds   list or range, e.g. "1-12" or "1,5,9" (default 1-8)
 *   --years   years per run (default 3000)
 *   --config  JSON of config overrides (as copied from the app's "Copy JSON")
 *   --map     map name in public/maps (default mesopotamia)
 *   --jobs    parallel processes (default: CPU count - 1)
 *   --label   name for the report files
 *
 * Writes reports/<label>.json and reports/<label>.md and prints the summary.
 */
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { createGrid } from "../sim/grid";
import { init, type SimConfig } from "../sim/index";
import { RunRecorder, SAMPLE_EVERY, scoreRun, type RunScore } from "../sim/validation";
import { parseChmap } from "../ui/mapFile";

const root = new URL("..", import.meta.url);

function parseArgs(argv: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith("--")) {
      const key = argv[i].slice(2);
      const next = argv[i + 1];
      out[key] = next && !next.startsWith("--") ? argv[++i] : "true";
    }
  }
  return out;
}

function parseSeeds(spec: string): number[] {
  return spec.split(",").flatMap((part) => {
    const [a, b] = part.split("-").map(Number);
    return b === undefined ? [a] : Array.from({ length: b - a + 1 }, (_, i) => a + i);
  });
}

function loadMap(name: string) {
  const buf = readFileSync(new URL(`public/maps/${name}.chmap`, root));
  return parseChmap(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
}

/** Child: run the given seeds and print one JSON score per line. */
function runChild(args: Record<string, string>): void {
  const map = loadMap(args.map);
  const grid = createGrid(map.width, map.height);
  const config = JSON.parse(args.config) as Partial<SimConfig>;
  const years = Number(args.years);
  for (const seed of parseSeeds(args.seeds)) {
    const sim = init(map, config, seed);
    const rec = new RunRecorder(map, grid);
    while (sim.year < years) {
      sim.step(SAMPLE_EVERY);
      rec.sample(sim);
    }
    process.stdout.write(JSON.stringify(scoreRun(seed, sim, rec, map)) + "\n");
  }
}

async function runParent(args: Record<string, string>): Promise<void> {
  const seeds = parseSeeds(args.seeds ?? "1-8");
  const years = Number(args.years ?? 3000);
  const config = args.config ?? "{}";
  const map = args.map ?? "mesopotamia";
  const jobs = Math.max(1, Math.min(seeds.length, Number(args.jobs ?? availableParallelism() - 1)));
  const label = args.label ?? `batch-${new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)}`;
  JSON.parse(config); // fail early on bad JSON

  console.log(`${seeds.length} seeds x ${years} years on ${map}, ${jobs} processes, config ${config}`);
  const t0 = Date.now();
  const chunks: number[][] = Array.from({ length: jobs }, () => []);
  seeds.forEach((s, i) => chunks[i % jobs].push(s));
  const self = fileURLToPath(import.meta.url);
  const results: RunScore[] = [];
  await Promise.all(
    chunks.map(
      (chunk) =>
        new Promise<void>((resolve, reject) => {
          const child = spawn(
            process.execPath,
            ["--import", "tsx", self, "--child", "--seeds", chunk.join(","), "--years", `${years}`, "--config", config, "--map", map],
            { stdio: ["ignore", "pipe", "inherit"] },
          );
          let buf = "";
          child.stdout.on("data", (d: Buffer) => {
            buf += d.toString();
            let nl;
            while ((nl = buf.indexOf("\n")) >= 0) {
              const r = JSON.parse(buf.slice(0, nl)) as RunScore;
              buf = buf.slice(nl + 1);
              results.push(r);
              const marks = r.targets.map((t) => (t.pass ? "✓" : "✗")).join("");
              console.log(`  seed ${r.seed}: ${marks}`);
            }
          });
          child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`child exited with ${code}`))));
        }),
    ),
  );
  results.sort((a, b) => a.seed - b.seed);
  const secs = (Date.now() - t0) / 1000;

  const md = report(results, { seeds, years, config, map, secs });
  mkdirSync(new URL("reports/", root), { recursive: true });
  writeFileSync(new URL(`reports/${label}.json`, root), JSON.stringify({ seeds, years, config: JSON.parse(config), map, results }, null, 2));
  writeFileSync(new URL(`reports/${label}.md`, root), md);
  console.log("\n" + md);
  console.log(`Wrote reports/${label}.md and .json (${secs.toFixed(0)} s)`);
}

function report(results: RunScore[], meta: { seeds: number[]; years: number; config: string; map: string; secs: number }): string {
  const names = results[0]?.targets.map((t) => t.name) ?? [];
  const lines = [
    `# Validation batch: ${meta.map}`,
    "",
    `${results.length} seeds x ${meta.years} years. Config overrides: \`${meta.config}\`. ${meta.secs.toFixed(0)} s.`,
    "",
    "| Target | Seeds passing | Per seed |",
    "| --- | --- | --- |",
  ];
  names.forEach((name, t) => {
    const passes = results.filter((r) => r.targets[t].pass).length;
    const per = results.map((r) => `${r.seed}${r.targets[t].pass ? "✓" : "✗"}`).join(" ");
    lines.push(`| ${name} | ${passes}/${results.length} | ${per} |`);
  });
  if (!names.includes("Egypt unifies easily")) lines.push("| Egypt unifies easily | not run | no Nile on this map (use --map near_east) |");
  const mean = (f: (r: RunScore) => number) => results.reduce((a, r) => a + f(r), 0) / Math.max(1, results.length);
  lines.push(
    "",
    `Interesting to watch: ${mean((r) => r.birthsPerCentury).toFixed(1)} polity births per century; ` +
      `largest-polity share SD ${(100 * mean((r) => r.largestShareSd)).toFixed(1)} points (means over seeds).`,
    "",
    "## Per seed",
    "",
  );
  for (const r of results) {
    lines.push(`**Seed ${r.seed}**`, "");
    for (const t of r.targets) lines.push(`- ${t.pass ? "✓" : "✗"} ${t.name}: ${t.value}`);
    lines.push("");
  }
  return lines.join("\n");
}

const args = parseArgs(process.argv.slice(2));
if (args.child) runChild(args);
else await runParent(args);
