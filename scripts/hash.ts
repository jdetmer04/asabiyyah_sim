/**
 * State hashing shared by scripts/statehash.ts and checks/statehash.test.ts:
 * a sha256 over the whole snapshot (every array in Snapshot, the polity and
 * city lists, war debts and the Rng state) and the event log, which the batch
 * measures are counted from, so any change in behavior shows.
 */
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import type { Sim } from "../sim/index";
import { parseChmap } from "../ui/mapFile";

/** A map by name (public/maps/<name>.chmap) or by path to a .chmap file. */
export function loadMap(name: string) {
  const buf = readFileSync(name.endsWith(".chmap") ? name : new URL(`../public/maps/${name}.chmap`, import.meta.url));
  return parseChmap(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
}

/** First 16 hex digits of a sha256 over the sim's full snapshot and its events. */
export function hashSim(sim: Sim): string {
  const h = createHash("sha256");
  const visit = (key: string, v: unknown): void => {
    h.update(key);
    if (ArrayBuffer.isView(v)) h.update(new Uint8Array(v.buffer, v.byteOffset, v.byteLength));
    else if (Array.isArray(v) && v.length && ArrayBuffer.isView(v[0])) v.forEach((a, i) => visit(`${key}${i}`, a));
    else if (v && typeof v === "object" && !Array.isArray(v)) for (const k of Object.keys(v).sort()) visit(`${key}.${k}`, (v as Record<string, unknown>)[k]);
    else h.update(JSON.stringify(v));
  };
  visit("", sim.snapshot());
  visit("events", sim.events);
  return h.digest("hex").slice(0, 16);
}
