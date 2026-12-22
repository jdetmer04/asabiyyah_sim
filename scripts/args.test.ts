import { describe, expect, it } from "vitest";
import { parseConfig, parseFlags, parseSeeds } from "./args";

describe("script arguments", () => {
  it("accepts real parameters and refuses typos and wrong types", () => {
    expect(parseConfig('{"asabiyyaDecay":0.02,"cities":false}')).toEqual({ asabiyyaDecay: 0.02, cities: false });
    expect(() => parseConfig('{"asabiyaDecay":0.02}')).toThrow(/asabiyaDecay/);
    expect(() => parseConfig('{"toString":1}')).toThrow(/toString/);
    expect(() => parseConfig('{"cities":"false"}')).toThrow(/boolean/);
    expect(() => parseConfig('{"asabiyyaDecay":null}')).toThrow(/number/);
    expect(() => parseConfig("[]")).toThrow(/object/);
  });

  it("reads seed lists and ranges, and refuses what it can't read", () => {
    expect(parseSeeds("13-15")).toEqual([13, 14, 15]);
    expect(parseSeeds("1,5,8-9")).toEqual([1, 5, 8, 9]);
    for (const bad of ["13–15", "", "9-3", "a"]) expect(() => parseSeeds(bad)).toThrow(/seeds/);
  });

  it("refuses unknown options", () => {
    expect(parseFlags(["--seeds", "1-2", "--quick"], ["seeds", "quick"])).toEqual({ seeds: "1-2", quick: "true" });
    expect(() => parseFlags(["--seed", "13"], ["seeds"])).toThrow(/--seed/);
    expect(() => parseFlags(["13"], ["seeds"])).toThrow(/13/);
  });
});
