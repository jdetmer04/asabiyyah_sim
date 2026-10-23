import { spawn } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
const R = "/home/jack/llm-sandbox/Asabiyyah_Sim";
const { PARAMS } = await import(`${R}/sim/paramTable`);
const { init } = await import(`${R}/sim/index`);
const { createGrid } = await import(`${R}/sim/grid`);
const { RunRecorder, SAMPLE_EVERY, scoreRun } = await import(`${R}/sim/validation`);
const { hashSim, loadMap } = await import(`${R}/scripts/hash`);
const args = process.argv.slice(2);
const years = Number(args[args.indexOf("--years") + 1] || 1000);
if (args.includes("--worker")) {
  const map = loadMap("near_east");
  const grid = createGrid(map.width, map.height);
  const rl = createInterface({ input: process.stdin });
  for await (const line of rl) {
    if (!line) continue;
    const t = JSON.parse(line);
    const sim = init(map, t.config, t.seed);
    const rec = new RunRecorder(map, grid);
    while (sim.year < years) { sim.step(SAMPLE_EVERY); rec.sample(sim); }
    const sc = scoreRun(t.seed, sim, rec, map);
    const m: Record<string, number> = {};
    for (const x of sc.targets) m["T:" + x.name] = x.score ?? (x.pass ? 1 : 0);
    Object.assign(m, { births: sc.birthsPerCentury, lifeMed: sc.lifetimes.median, sync: sc.synchrony, largestCity: sc.urban.meanLargest, urbanCore: sc.urban.coreShare, stasis: sc.stasis, swing: sc.population.swing, herderShare: sc.outsiders.herderShare, takeovers: sc.outsiders.takeovers, sacks: sc.sacksPerCentury, raidLoad: sc.outsiders.raidLoad, cities: sim.state.cities.length });
    let pop = 0; for (let i = 0; i < sim.state.P.length; i++) pop += sim.state.P[i];
    m.totalPop = pop;
    m.alive = sim.state.polities.filter((p: any) => p.deathYear === null).length;
    process.stdout.write(JSON.stringify({ id: t.id, seed: t.seed, hash: hashSim(sim), m }) + "\n");
  }
} else {
  const seeds = [17, 18, 19, 20];
  const quiet = readFileSync(process.argv[process.argv.indexOf("--ids")+1],"utf8").split("\n").filter(Boolean);
  const cfgs: { id: string; config: any }[] = [{ id: "base", config: {} }];
  for (const k of quiet) { const p = (PARAMS as any)[k]; if (!p) continue;
    if (p.kind === "boolean") { cfgs.push({ id: k+"="+(!p.def), config: { [k]: !p.def } }); continue; }
    if (p.def === 0) continue;
    const lo = Math.max(p.min, p.def/4), hi = Math.min(p.max, p.def*4);
    if (lo < p.def) cfgs.push({ id: k+"="+lo, config: { [k]: lo } });
    if (hi > p.def) cfgs.push({ id: k+"="+hi, config: { [k]: hi } });
  }
  for (const k of ["adminReachKm", "extractionRate", "migrationRate", "yieldPerKm2"]) cfgs.push({ id: "CTRL "+k+"x1.001", config: { [k]: (PARAMS as any)[k].def * 1.001 } });
  const tasks = cfgs.flatMap((c) => seeds.map((s) => ({ id: c.id, seed: s, config: c.config })));
  console.log(cfgs.length, "configs,", tasks.length, "runs");
  const out: any[] = []; let next = 0, done = 0;
  const self = fileURLToPath(import.meta.url);
  const jobs = 15;
  await Promise.all(Array.from({ length: jobs }, () => new Promise<void>((res, rej) => {
    const ch = spawn(process.execPath, ["--import", "tsx", self, "--worker", "--years", String(years)], { cwd: R, stdio: ["pipe", "pipe", "inherit"] });
    const give = () => { if (next >= tasks.length) return ch.stdin.end(); ch.stdin.write(JSON.stringify(tasks[next++]) + "\n"); };
    let buf = "";
    ch.stdout.on("data", (d: Buffer) => { buf += d; let nl; while ((nl = buf.indexOf("\n")) >= 0) { out.push(JSON.parse(buf.slice(0, nl))); buf = buf.slice(nl + 1); if (++done % 50 === 0) console.log(done, "/", tasks.length); give(); } });
    ch.on("exit", (c) => (c === 0 ? res() : rej(new Error("worker " + c))));
    give();
  })));
  writeFileSync(args[args.indexOf("--out") + 1], JSON.stringify(out));
  console.log("done");
}
