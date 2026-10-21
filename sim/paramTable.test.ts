import { describe, expect, it } from "vitest";
import { defaultConfig } from "./config";
import { PARAMS, PARAM_GROUPS, type ParamDef } from "./paramTable";

const entries = Object.entries(PARAMS) as [string, ParamDef][];

describe("parameter table", () => {
  it("builds defaultConfig from the table, one value per entry", () => {
    expect(Object.keys(defaultConfig).sort()).toEqual(entries.map(([k]) => k).sort());
    for (const [k, p] of entries) expect((defaultConfig as Record<string, unknown>)[k]).toBe(p.def);
  });

  it("gives every parameter a group, a label and a doc", () => {
    const groups = new Set<string>(PARAM_GROUPS.map((g) => g.id));
    for (const [k, p] of entries) {
      expect(groups.has(p.group), `${k} group`).toBe(true);
      expect(p.label.length, `${k} label`).toBeGreaterThan(0);
      expect(p.doc.length, `${k} doc`).toBeGreaterThan(0);
    }
    for (const g of PARAM_GROUPS) expect(entries.some(([, p]) => p.group === g.id), `${g.id} is empty`).toBe(true);
  });

  it("has sane slider ranges that contain the default", () => {
    for (const [k, p] of entries) {
      if (p.kind !== "number") continue;
      expect(p.min, `${k} min < max`).toBeLessThan(p.max);
      expect(p.step, `${k} step`).toBeGreaterThan(0);
      expect(p.def, `${k} default in range`).toBeGreaterThanOrEqual(p.min);
      expect(p.def, `${k} default in range`).toBeLessThanOrEqual(p.max);
    }
  });

  it("has unique labels, so two sliders can't look alike", () => {
    const labels = entries.map(([, p]) => p.label);
    expect(new Set(labels).size).toBe(labels.length);
  });
});
