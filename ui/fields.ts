import type { Sim } from "../sim/index";
import type { Fields } from "./protocol";

/** Copies the sim's dynamic per-cell fields for the UI (the worker transfers them). */
export function fieldsOf(sim: Sim): Fields {
  const s = sim.state;
  return {
    P: s.P.slice(),
    S: s.S.slice(),
    owner: s.owner.slice(),
    overlord: s.owner.map((k) => (k ? (s.polities[k - 1].overlord ?? 0) : 0)),
    proj: s.proj.slice(),
    A: s.A.slice(),
    culture: s.culture.map((c) => c.slice()),
    changeYear: s.change.year.slice(),
    urban: s.urban.slice(),
    cityAt: s.cityAt.slice(),
    catchment: s.catchment.slice(),
    walls: s.walls.slice(),
    residents: s.residents.slice(),
    insecurity: s.insecurity.slice(),
    harvest: s.climate ? s.climate.harvest.slice() : new Float32Array(s.P.length).fill(1),
    herders: s.herders ? s.herders.slice() : new Float32Array(s.P.length),
    switchGap: s.switchGap ? s.switchGap.slice() : new Float32Array(s.P.length),
    raid: s.raid ? s.raid.slice() : new Float32Array(s.P.length),
    outsiders: s.outsiders ? s.outsiders.slice() : new Float32Array(s.P.length),
    canals: s.canals && sim.config.canals ? s.canals.slice() : sim.statics.riverAccess.slice(),
    capitals: Int32Array.from(s.polities.filter((p) => p.deathYear === null).map((p) => p.center)),
    capitalIds: Int32Array.from(s.polities.filter((p) => p.deathYear === null).map((p) => p.id)),
    year: sim.year,
  };
}

/** The buffers of `f`, for postMessage's transfer list. */
export function fieldBuffers(f: Fields): ArrayBuffer[] {
  const { year: _, culture, ...arrays } = f;
  return [...Object.values(arrays), ...culture].map((a) => a.buffer as ArrayBuffer);
}
