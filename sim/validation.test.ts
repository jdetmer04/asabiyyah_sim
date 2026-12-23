import { describe, expect, it } from "vitest";
import { createGrid } from "./grid";
import { init } from "./index";
import { makeTestMap } from "./testMap";
import { collapseSynchrony, largestFall, median, RunRecorder, SAMPLE_EVERY, scoreRun, synchrony } from "./validation";

/** Samples x tiles from per-tile functions of time. */
const series = (fs: ((t: number) => number)[], n = 40) => Array.from({ length: n }, (_, k) => Float64Array.from(fs.map((f) => f(k))));

describe("synchrony (Loreau-de Mazancourt phi)", () => {
  it("is 1 when tiles rise and fall in step", () => {
    expect(synchrony(series([(t) => Math.sin(t / 3), (t) => 2 * Math.sin(t / 3), (t) => 0.5 + Math.sin(t / 3)]))).toBeCloseTo(1, 6);
  });
  it("is 0 when tiles compensate exactly", () => {
    expect(synchrony(series([(t) => Math.sin(t / 3), (t) => -Math.sin(t / 3)]))).toBeCloseTo(0, 6);
  });
  it("is about 1/n for n independent tiles, and skips tiles with gaps", () => {
    const fs = Array.from({ length: 10 }, (_, i) => (t: number) => Math.sin(t * (0.37 + 0.71 * i) + i));
    const phi = synchrony(series([...fs, () => NaN], 400));
    expect(phi).toBeGreaterThan(0.03);
    expect(phi).toBeLessThan(0.25);
  });
});

describe("Phase 2 measures", () => {
  it("largest fall is measured from the running peak", () => {
    expect(largestFall([1, 2, 1.5, 3, 1.2, 2])).toBeCloseTo(0.6, 9);
    expect(largestFall([1, 2, 3])).toBe(0);
    expect(largestFall([])).toBe(0);
  });
  it("collapse synchrony: 1 for random timing, high in step, near pairs ignored", () => {
    const far = (year: number, k: number) => ({ year, x: 1000 * k, y: 0 });
    // Ten far-apart collapses all in one sample: every pair is close.
    const inStep = Array.from({ length: 10 }, (_, k) => far(800, k));
    const N = 60;
    expect(collapseSynchrony(inStep, N).collapseSync).toBeCloseTo((N * N) / (3 * N - 2), 6);
    // Spread one per 100 years: no pair within 25 years.
    const spread = Array.from({ length: 10 }, (_, k) => far(500 + 100 * k, k));
    expect(collapseSynchrony(spread, N).collapseSync).toBe(0);
    // Pairs closer than 600 km don't count; with no far pairs the ratio is 1.
    const near = [{ year: 800, x: 0, y: 0 }, { year: 800, x: 100, y: 0 }];
    expect(collapseSynchrony(near, N)).toEqual({ farPairs: 0, collapseSync: 1 });
  });
});

describe("median", () => {
  it("averages the middle two of an even count, and is NaN for none", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([])).toBeNaN();
  });
});

describe("scoreRun on hand-made samples", () => {
  const base = makeTestMap(40, 30, 3);
  const map = { ...base, lat: new Float32Array(1200).fill(31), lon: new Float32Array(1200).fill(46) };
  const grid = createGrid(map.width, map.height);
  /** A short real run whose samples are then replaced by `coreLargest` over time, one entry per sample. */
  const score = (coreLargest: number[], from = 0, coreSignificant = 5) => {
    const sim = init(map, {}, 7);
    if (from) sim.step(from);
    const rec = new RunRecorder(map, grid, from);
    sim.step(SAMPLE_EVERY);
    rec.sample(sim);
    const one = rec.samples[0];
    rec.samples.length = 0;
    coreLargest.forEach((x, k) => rec.samples.push({ ...one, year: (k + 1) * SAMPLE_EVERY, coreLargest: x, coreLeader: 1, coreSignificant, coreDensity: k < 10 ? 0 : 1 }));
    const s = scoreRun(7, sim, rec, map);
    return (name: string) => s.targets.find((t) => t.name === name)!;
  };
  const at = (n: number, f: (year: number) => number) => Array.from({ length: n }, (_, k) => f((k + 1) * SAMPLE_EVERY));

  it("city-states first: judged by the first year half the alluvium is one polity's, and how many there were before", () => {
    const late = score(at(40, (y) => (y >= 600 ? 0.6 : 0.2)))("City-states before territorial states");
    expect(late.score).toBeCloseTo(5 / 3, 9); // the weaker part: 5 polities against 3 (600 years against 300 gives 2)
    expect(late.pass).toBe(true);
    const early = score(at(40, (y) => (y >= 150 ? 0.6 : 0.2)))("City-states before territorial states");
    expect(early.score).toBeCloseTo(0.5, 9);
    expect(early.pass).toBe(false);
  });

  it("unites, then breaks up: a century of one power, then a century of none", () => {
    const spell = (share: number, samples = 4): number[] => new Array(samples).fill(share);
    const name = "Unites, then breaks up";
    expect(score([...spell(0.6), ...spell(0.4), ...spell(0.7), ...spell(0.3), ...spell(0.9)])(name).score).toBe(2); // the last hold never ends
    expect(score([...spell(0.6, 2), ...spell(0.4)])(name).pass).toBe(false); // too brief to be an era
    expect(score(spell(0.6, 40))(name).pass).toBe(false); // united for good
  });

  it("skips the first 500 years of the run, not of a recorder that starts later", () => {
    // Density is 0 in the first ten samples and 1 after.
    const whole = score(at(40, () => 0.2))("Alluvial density");
    expect(whole.score! * 0.6).toBeCloseTo(1, 9); // from year 500: all ones
    const later = score(at(40, () => 0.2), 750)("Alluvial density");
    expect(later.score! * 0.6).toBeCloseTo(0.75, 9); // from year 775: every sample counts
    expect(later.value).toContain("from year 750");
  });
});
