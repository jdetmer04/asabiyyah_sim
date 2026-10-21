/**
 * CLAUDE.md's determinism rule, checked on the source: sim code (sim/, not
 * its tests) must not read clocks or Math.random. All randomness goes
 * through the sim's Rng (sim/rng.ts).
 */
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const FORBIDDEN = /Math\.random|\bDate\b|performance\.now|crypto\.getRandomValues/;
const dir = new URL("../sim/", import.meta.url);
const files = readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"));

describe("determinism", () => {
  it("sim code reads no clock or Math.random", () => {
    const hits: string[] = [];
    for (const f of files) {
      readFileSync(new URL(f, dir), "utf8")
        .split("\n")
        .forEach((line, n) => {
          const code = line.replace(/\/\/.*$/, "").replace(/^\s*\*.*$/, "");
          if (FORBIDDEN.test(code)) hits.push(`sim/${f}:${n + 1}: ${line.trim()}`);
        });
    }
    expect(files.length).toBeGreaterThan(20);
    expect(hits).toEqual([]);
  });
});
