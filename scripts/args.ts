/** Command-line parsing shared by the scripts: it refuses what it doesn't know, so a typo can't pass for "no effect". */
import { PARAMS } from "../sim/paramTable";
import type { SimConfig } from "../sim/index";

/** Config overrides from JSON. Throws on a name that isn't a sim parameter, or a value of the wrong type. */
export function parseConfig(json: string): Partial<SimConfig> {
  const cfg: unknown = JSON.parse(json);
  if (cfg === null || typeof cfg !== "object" || Array.isArray(cfg)) throw new Error(`config must be a JSON object, got ${json}`);
  for (const [key, v] of Object.entries(cfg)) {
    if (!Object.hasOwn(PARAMS, key)) throw new Error(`config: no sim parameter named "${key}" (see sim/paramTable.ts)`);
    const want = typeof PARAMS[key as keyof typeof PARAMS].def;
    if (typeof v !== want) throw new Error(`config: ${key} must be a ${want}, got ${JSON.stringify(v)}`);
  }
  return cfg as Partial<SimConfig>;
}

/** Seeds from a list or range: "13-20", "1,5,9", "1-3,8". */
export function parseSeeds(spec: string): number[] {
  return spec.split(",").flatMap((part) => {
    const m = /^\s*(\d+)(?:-(\d+))?\s*$/.exec(part);
    const a = Number(m?.[1]);
    const b = Number(m?.[2] ?? a);
    if (!m || b < a) throw new Error(`seeds: can't read "${part}" (use e.g. 13-20 or 1,5,9)`);
    return Array.from({ length: b - a + 1 }, (_, i) => a + i);
  });
}

/** `--key value` and bare `--key` ("true") options. Throws on anything not in `known`. */
export function parseFlags(argv: string[], known: readonly string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i].replace(/^--/, "");
    if (!argv[i].startsWith("--") || !known.includes(key)) throw new Error(`unknown option "${argv[i]}" (known: ${known.map((k) => `--${k}`).join(" ")})`);
    const next = argv[i + 1];
    out[key] = next && !next.startsWith("--") ? argv[++i] : "true";
  }
  return out;
}
