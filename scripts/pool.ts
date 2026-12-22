/** The worker pool behind batch.ts and screen.ts: scored runs over parallel processes (`batch.ts --worker`). */
import { spawn } from "node:child_process";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import type { RunScore } from "../sim/validation";

/**
 * Default number of parallel runs: half the hardware threads, about one per
 * core. More doesn't help: on 8 cores and 16 threads, 8, 12 and 15 runs at
 * once got through 537, 544 and 531 years a second in all (Dec 22, 2026).
 */
export const DEFAULT_JOBS = Math.max(1, Math.floor(availableParallelism() / 2));

/** One run for a worker: a seed under a config (JSON). */
export interface Task {
  seed: number;
  config: string;
}

/**
 * Runs every task over `jobs` worker processes sharing one queue: a worker
 * gets the next task as soon as it finishes one. Workers start once, so the
 * code they run is fixed when the batch starts. `label(i)` names task i in
 * the progress lines; `done(i, score)` is called as each one finishes.
 * Returns the scores in task order.
 */
export async function runTasks(tasks: Task[], years: number, from: number, map: string, jobs: number, label: (i: number) => string, done?: (i: number, r: RunScore) => void): Promise<RunScore[]> {
  const script = fileURLToPath(new URL("batch.ts", import.meta.url));
  const results: RunScore[] = new Array(tasks.length);
  let next = 0;
  const worker = () =>
    new Promise<void>((resolve, reject) => {
      const child = spawn(process.execPath, ["--import", "tsx", script, "--worker", "--years", `${years}`, "--from", `${from}`, "--map", map], {
        stdio: ["pipe", "pipe", "inherit"],
      });
      let current = -1;
      const give = () => {
        if (next >= tasks.length) return child.stdin.end();
        current = next++;
        child.stdin.write(JSON.stringify(tasks[current]) + "\n");
      };
      let buf = "";
      child.stdout.on("data", (d: Buffer) => {
        buf += d.toString();
        let nl;
        while ((nl = buf.indexOf("\n")) >= 0) {
          const r = JSON.parse(buf.slice(0, nl)) as RunScore;
          buf = buf.slice(nl + 1);
          results[current] = r;
          done?.(current, r);
          console.log(`  ${label(current)}seed ${r.seed}: ${r.targets.map((t) => (t.pass ? "✓" : "✗")).join("")}`);
          give();
        }
      });
      child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`worker exited with ${code}`))));
      give();
    });
  await Promise.all(Array.from({ length: Math.min(jobs, tasks.length) }, worker));
  return results;
}
