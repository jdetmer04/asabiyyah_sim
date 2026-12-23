import { expect, it } from "vitest";
import { settingsFrom } from "./params";

it("a link's settings: known names of the right kind only, and a mistyped link changes nothing", () => {
  expect(settingsFrom('{"vassals":true,"reachFloorKm":12}')).toEqual({ vassals: true, reachFloorKm: 12 });
  expect(settingsFrom('{"vassals":1,"reachFloorKm":"12","nonsense":3,"constructor":1}')).toEqual({});
  for (const s of [null, "", "{", "3", "null"]) expect(settingsFrom(s)).toEqual({});
});
