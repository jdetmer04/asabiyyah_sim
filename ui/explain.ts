import { ChangeKind, type CellInfo } from "../sim/index";
import { polityColor, vassalShade } from "./polityColor";

let polityLabel = (id: number) => `#${id}`;
let placeLabel = (_cell: number) => "";
/** Sets how swatches name polities and how cities are named (ui/names.ts); the polity id stays in the tooltip. */
export function setLabels(polity: (id: number) => string, place: (cell: number) => string): void {
  polityLabel = polity;
  placeLabel = place;
}

/** Each vassal's overlord now, so swatches take the map's shades. */
let overlords: ReadonlyMap<number, number> = new Map();
export function setOverlords(m: ReadonlyMap<number, number>): void {
  overlords = m;
}
/** Overlord per vassal, read off the fields at its capital. */
export function overlordsOf(f: { overlord: Int32Array; capitals: Int32Array; capitalIds: Int32Array }): Map<number, number> {
  const m = new Map<number, number>();
  f.capitals.forEach((cell, i) => {
    if (f.overlord[cell]) m.set(f.capitalIds[i], f.overlord[cell]);
  });
  return m;
}
const shade = (id: number) => (overlords.has(id) ? vassalShade(overlords.get(id)!, id) : id);

/** A polity's color swatch and name, as HTML. */
export const swatch = (id: number) => `<span class="swatch" style="background:${polityColor(shade(id))}"></span><span title="#${id}">${polityLabel(id)}</span>`;
/** A city's name, or "city #id" before names are known. */
const cityRef = (id: number, cell: number) => placeLabel(cell) || `city #${id}`;
const polityRef = (id: number) => (id ? swatch(id) : "unclaimed");

export interface ExplainOptions {
  /** The current year */
  year: number;
  /** Border hysteresis h (the current setting) */
  hysteresis: number;
  /** c, food per person per year (the current setting) */
  foodPerPerson: number;
  /** omega, how much full walls raise the conquest bar (the current setting) */
  wallStrength: number;
  /** Tolls are on (config.tolls) */
  tolls?: boolean;
  fmt: (v: number) => string;
  fmtBig: (v: number) => string;
}

/** Why the cell last changed hands, what holds it now, and its ruler's power split into its parts. */
export function explainHtml(c: CellInfo, o: ExplainOptions): string {
  const { fmt, fmtBig } = o;
  if (!c.land) return `<p class="muted small">Sea.</p>`;
  const out: string[] = [];
  const ch = c.change;
  const h = o.hysteresis;
  if (!ch) {
    out.push(`<p>Never changed hands${c.Ymax > 0 ? "" : " (unfarmed land can't be claimed)"}.</p>`);
  } else {
    const ago = `<span class="muted">${o.year - ch.year} years ago</span>`;
    let why = "";
    switch (ch.kind) {
      case ChangeKind.Claimed:
        why =
          `${polityRef(ch.to)} claimed it while unclaimed: its power here, Π = ${fmt(ch.pi)}, beat the local resistance R = ${fmt(ch.vs)}` +
          (ch.wall > 0.01 ? ` raised by walls ${ch.wall.toFixed(2)} to ${fmt((1 + o.wallStrength * ch.wall) * ch.vs)}.` : ".");
        break;
      case ChangeKind.Conquered:
        why =
          `${polityRef(ch.to)} took it from ${polityRef(ch.from)}: Π = ${fmt(ch.pi)} against the owner's Π = ${fmt(ch.vs)}; ` +
          `with hysteresis h = ${h}${ch.wall > 0.01 ? ` and walls ${ch.wall.toFixed(2)} (ω = ${o.wallStrength})` : ""} ` +
          `it needed more than ${fmt((1 + h + o.wallStrength * ch.wall) * ch.vs)} (×${(ch.pi / Math.max(ch.vs, 1e-9)).toFixed(2)}).`;
        break;
      case ChangeKind.Split:
        why = `It revolted from ${polityRef(ch.from)} and split off as ${polityRef(ch.to)}: the old owner's Π here, ${fmt(ch.pi)}, had fallen below the local resistance R = ${fmt(ch.vs)}.`;
        break;
      case ChangeKind.Lapsed:
        why = `It revolted from ${polityRef(ch.from)} (owner's Π ${fmt(ch.pi)} &lt; R = ${fmt(ch.vs)}), but the revolt was too poor to found a state, so it was left unclaimed.`;
        break;
      case ChangeKind.Dissolved:
        why = `${polityRef(ch.from)} lapsed here: a polity of a few cells and no city, its surplus ${fmt(ch.pi)} below the founding floor's lapse bar ${fmt(ch.vs)}, so the land went back to unclaimed.`;
        break;
      case ChangeKind.Annexed:
        why = `${polityRef(ch.to)} annexed its vassal ${polityRef(ch.from)}: its administration reaches there with ${fmt(ch.pi)}× the strength needed to rule it directly.`;
        break;
      case ChangeKind.Spared:
        why = `${ch.from ? `It left ${polityRef(ch.from)}` : "Nobody ruled it; it got a king"} under ${polityRef(ch.to)}, vassal of ${polityRef(ch.pi)}: a city can be ruled directly only with a governor, and ${fmt(ch.vs)} ${ch.vs === 1 ? "city was" : "cities were"} all the state that beat or held it could govern.`;
        break;
      case ChangeKind.Founded:
        why =
          ch.pi > ch.vs
            ? `${polityRef(ch.to)} was founded here: the unclaimed hinterland's surplus, ${fmt(ch.pi)}, was above the founding threshold Θ_h = ${fmt(ch.vs)}.`
            : `${polityRef(ch.to)} was founded here around an unclaimed city (the hinterland's surplus, ${fmt(ch.pi)}, was below Θ_h = ${fmt(ch.vs)}).`;
        break;
    }
    if (ch.to !== c.owner) why += ` <span class="muted">(Now ${polityRef(c.owner)}.)</span>`;
    out.push(`<p><b>Year ${ch.year}</b> ${ago}<br>${why}</p>`);
  }

  const city = c.city;
  if (city) {
    const status = city.holder
      ? `held by ${swatch(city.holder)}${city.isCapital ? " (its capital)" : ""}`
      : `unclaimed${city.urban < 100 ? ": a ruin" : ""}`;
    out.push(
      `<p><b>${cityRef(city.id, city.cell)}</b>, ${city.foundedBy ? `a city founded year ${city.foundedYear} as the capital of ${swatch(city.foundedBy)}` : `a town gathered in year ${city.foundedYear} around a shrine and market`}; ${status}. ` +
        `${fmtBig(city.urban + city.residents)} people${city.residents >= 1 ? ` (${fmtBig(city.residents)} of them farmers living behind its walls)` : ""}${city.walls > 0.01 ? `, walls ${city.walls.toFixed(2)}` : ", no walls"}, fed by ${city.holder ? "tribute" : "offerings"} of ${fmt(city.tribute)} food a year from ${city.catchmentCells} cells ` +
        `<span class="muted">(it tends toward ${fmtBig(city.tribute / o.foodPerPerson)} people fed by tribute)</span>.</p>`,
    );
  } else if (c.feeds) {
    out.push(`<p>Sends its tribute to ${cityRef(c.feeds.id, c.feeds.cell)} (${fmtBig(c.feeds.urban + c.feeds.residents)} people).</p>`);
  }

  if (c.city?.memory !== undefined) out.push(`<p>City memory: <b>${c.city.memory.toFixed(2)}</b> <span class="muted">(institutions built under its state; as a capital it sets the state's reach)</span>.</p>`);
  if (c.trade) {
    const buys = c.trade.buys.map((b) => `${b.good} most of all from ${placeLabel(b.from) || `cell ${b.from}`} (as hard to reach as ${b.km} km of flat land)`);
    out.push(`<p>Trade${o.tolls ? "" : ` <span class="muted">(shown only: tolls are off)</span>`}: it ${o.tolls ? "spends" : "would spend"} ${fmt(c.trade.buys.reduce((a, b) => a + b.value, 0))} food a year on ${buys.join(" and ")}. Goods worth <b>${fmt(c.trade.passing)}</b> a year pass by on their way to others${o.tolls ? `, and leave ${fmt(c.trade.toll)} in tolls` : ""}.</p>`);
  }
  if (city && !city.holder && city.kingChance !== undefined)
    out.push(`<p>Nobody rules it. Chance of a king: <b>${(100 * city.kingChance).toFixed(2)}%</b> a year <span class="muted">(crowded land with nowhere to go, war, institutions a king can take over, and most of all states taking its villages)</span>.</p>`);
  const ly = c.layers;
  const parts = [
    ly.cold !== null && ly.cold < 0.995 ? `×${ly.cold.toFixed(2)} for a cold season` : "",
    ly.forest !== null && ly.forest < 0.995 ? `×${ly.forest.toFixed(2)} for uncleared forest` : "",
    ly.fish !== null ? `+${fmt(ly.fish)} food from fishing` : "",
  ].filter(Boolean);
  if (parts.length) out.push(`<p>Land: farm yield ${parts.join(", ")} <span class="muted">(map layers; in Ymax = ${fmt(c.Ymax)})</span>.</p>`);
  if (c.pressure !== null && c.L > 0) out.push(`<p>Land pressure: <b>${(100 * c.pressure).toFixed(0)}%</b> of its surplus can be taken <span class="muted">(with free land near, people can walk away)</span>.</p>`);
  if (c.reachKm !== null) out.push(`<p>Administrative reach this year: <b>${c.reachKm} km</b>.</p>`);
  if (c.canals) out.push(`<p>Canals: <b>${c.canals.built.toFixed(2)}</b> of ${c.canals.ceiling.toFixed(2)} possible access built <span class="muted">(never below ${c.canals.start.toFixed(2)}, natural flood irrigation; built by labour on hand, faster under a state)</span>.</p>`);
  if (ly.steppeKm !== null) out.push(`<p>Backed by steppe beyond the map edge (${ly.steppeKm.toFixed(0)} km of full pasture): its herders join raids and takeovers here.</p>`);

  const hv = c.harvest;
  if (hv && c.Ymax > 0) {
    const flood = c.riverAccess > 0 ? `, its river's flood ×${hv.flood.toFixed(2)}` : "";
    out.push(`<p>This year's harvest: <b>×${hv.total.toFixed(2)}</b> of a normal year <span class="muted">(rain ×${hv.rain.toFixed(2)}${flood})</span>.</p>`);
  }

  const hd = c.herders;
  if (hd && hd.outsiders >= 1) {
    out.push(`<p>Settled outsiders: <b>${fmtBig(hd.outsiders)}</b> of its farmers came from herding and keep their identity <span class="muted">(they count toward a takeover from inside)</span>.</p>`);
  }
  if (hd && hd.raid > 0.001) {
    out.push(`<p><b>Raided</b>: herders next door take ${(100 * hd.raid).toFixed(0)}% of its surplus a year <span class="muted">(raidMax × T / (T + Π + R), T the tribes within reach)</span>.</p>`);
  }
  if (hd && hd.Gmax > 0) {
    out.push(
      `<p>Herders: <b>${fmtBig(hd.H)}</b> on pasture of ${fmt(hd.pasture)} food a year ` +
        `<span class="muted">(${fmt(hd.Gmax)} with no fields and normal rain)</span>.` +
        (hd.gap !== null && c.Ymax > 0
          ? ` Over ~10 years herding has paid ${hd.gap >= 0 ? `<b>${(100 * hd.gap).toFixed(0)}% more</b>` : `${(-100 * hd.gap).toFixed(0)}% less`} than farming <span class="muted">(relative gap; ${hd.gap >= 0 ? "farmers are turning to herding" : "herders are settling"})</span>.`
          : "") +
        `</p>`,
    );
  }

  if (c.devastation !== null && c.Ymax > 0 && c.devastation < 0.995) {
    out.push(`<p>Devastated by recent wars: output ×${c.devastation.toFixed(2)} <span class="muted">(1 − ε × insecurity)</span>.</p>`);
  }

  const now = c.now;
  if (now && c.Ymax > 0) {
    if (c.owner) {
      const margin = c.proj / Math.max(now.R, 1e-9);
      const threat = now.challenger
        ? `Strongest neighbour ${swatch(now.challenger)}: Π = ${fmt(now.challengerPi)} of the ${fmt(now.bar)} needed (${((100 * now.challengerPi) / Math.max(now.bar, 1e-9)).toFixed(0)}%).`
        : `No rival borders this cell.`;
      out.push(
        `<p><b>Now</b>: ${swatch(c.owner)} projects Π = ${fmt(c.proj)}; local resistance R = ${fmt(now.R)} ` +
          `(${margin >= 1 ? `holds ×${margin.toFixed(2)}` : `<b>below R: revolts at the next pass</b>`}). ${threat}</p>`,
      );
    } else {
      out.push(
        `<p><b>Now</b>: unclaimed; R = ${fmt(now.R)}. ` +
          (now.challenger ? `${swatch(now.challenger)} projects Π = ${fmt(now.challengerPi)} (${((100 * now.challengerPi) / Math.max(now.R, 1e-9)).toFixed(0)}% of R).` : `No polity borders it.`) +
          `</p>`,
      );
    }
  }

  const p = c.polity;
  if (p) {
    const b = p.breakdown;
    const power = b.extraction * b.surplus * b.cohesion;
    out.push(
      `<p><b>${swatch(p.id)}</b>, founded year ${p.birthYear}${p.parentId ? ` (split from ${swatch(p.parentId)})` : ""}: ` +
        `${p.cells} cells, ${fmtBig(p.population)} people.</p>` +
        `<p>Power ${fmt(power)} = surplus ${fmt(b.surplus)} × cohesion ${b.cohesion.toFixed(3)} × extraction τ ${b.extraction}.` +
        (p.overlord ? ` It is a vassal of ${swatch(p.overlord)} since year ${p.vassalSince}: hold ${fmt(p.hold ?? 0)} (1 = even odds of submitting), how foreign ${fmt(p.foreign ?? 0)} (0–1).` : "") +
        (p.vassals.length ? ` Overlord of ${p.vassals.length} vassal${p.vassals.length > 1 ? "s" : ""}.` : "") +
        (p.cities.limit !== null ? ` It rules ${p.cities.held} cit${p.cities.held === 1 ? "y" : "ies"} directly and has the know-how to govern ${p.cities.limit}${p.cities.held >= p.cities.limit ? ", so it can annex no more" : ""}.` : "") +
        (p.temper !== undefined ? ` Its ruler came to the throne in year ${p.crowned}; temper ${fmt(p.temper)} (0 = average, + = forceful).` : "") +
        (p.warDebt > 1 ? ` Its heartland still owes ${fmtBig(p.warDebt)} cohesive people in war losses.` : "") +
        ` <span class="muted">Cohesion is asabiyya weighted by surplus (plain mean ${b.meanAsabiyya.toFixed(3)}); its best 10% of cells give ${(100 * b.topDecileShare).toFixed(0)}% of its power.</span></p>`,
    );
  }
  return out.join("");
}
