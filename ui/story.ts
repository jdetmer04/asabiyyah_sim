import { ChangeKind, type CellInfo } from "../sim/index";

/**
 * The place panel: a plain-English reading of a cell (display only), the
 * alternative to the explain panel's equations. Every sentence comes from a
 * number in CellInfo, the names or the chronicle; the words are bands of
 * those numbers (bands set from the spread seen on a Near East run, seed 13,
 * year 900). No LLM, nothing invented.
 */

export interface StoryContext {
  year: number;
  hexKm: number;
  /** A cell's name ("" at sea) */
  place: (cell: number) => string;
  /** The name of a cell's region (ui/chronicle.ts), or "" */
  region: (cell: number) => string;
  /** A polity's swatch and name, as HTML */
  polity: (id: number) => string;
  /** "the third state seated at X, a revolt from Y in year Z" and the like */
  origin: (id: number) => string;
  /** "a kingdom", "an empire", ... for a polity of `cells` with its capital at `center` */
  title: (cells: number, center: number) => string;
  /** The cell a polity is named after (-1 if unknown) */
  namesake: (id: number) => number;
  /** Names of the regions a polity holds the kingship of, and has united, as of now */
  kingships: (id: number) => string[];
  unities: (id: number) => string[];
  /** The cell's insecurity, 0..1 (fields) */
  insecurity: number;
  fmtBig: (v: number) => string;
}

const ago = (years: number) => (years <= 1 ? "this year" : `${years} years ago`);
const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
/** "the land of X", or "the lands of X, Y and Z" */
const lands = (names: string[]) => `the land${names.length > 1 ? "s" : ""} of ${list(names)}`;

/** What the land is like, from the map. */
function terrain(c: CellInfo): string {
  if (c.marsh >= 0.3) return "marshland";
  if (c.oasis >= 0.3) return "an oasis";
  if (c.playa >= 0.3) return "salt flats";
  if (c.Ymax <= 0) return c.elevation >= 1500 ? "barren mountains" : "barren desert";
  const high = c.elevation >= 1500 ? "highland " : c.elevation >= 800 ? "upland " : "";
  if (c.riverAccess >= 0.5) return `${high}irrigated river land`;
  if (c.riverAccess > 0) return `${high}farmland near a river`;
  if (c.rainfall < 250) return `${high}dry steppe`;
  return `${high}${c.rainfall >= 600 ? "well-watered" : "rain-fed"} farmland`;
}

function harvest(c: CellInfo): string {
  const h = c.harvest;
  if (!h || c.Ymax <= 0 || c.P < 1) return "";
  const t = h.total;
  const word = t >= 1.3 ? "a bumper harvest" : t >= 1.1 ? "a good harvest" : t >= 0.9 ? "a near-average harvest" : t >= 0.7 ? "a poor harvest" : "a failed harvest";
  let why = "";
  if (t < 0.9) {
    const dry = h.rain < 0.9;
    const low = c.riverAccess > 0 && h.flood < 0.9;
    why = dry && low ? (h.rain < h.flood ? " after drought" : " after a low flood") : dry ? " after drought" : low ? " after a low flood" : "";
  } else if (t >= 1.1) why = c.riverAccess > 0 && h.flood > h.rain ? " from a high flood" : h.rain >= 1.1 ? " after good rains" : "";
  return `This year brought ${word}${why}.`;
}

function lastChange(c: CellInfo, o: StoryContext): string {
  const ch = c.change;
  if (!ch) return c.Ymax > 0 ? "It has never changed hands." : "";
  const when = ago(o.year - ch.year);
  switch (ch.kind) {
    case ChangeKind.Conquered:
      return `${o.polity(ch.to)} took it from ${o.polity(ch.from)} ${when}.`;
    case ChangeKind.Claimed:
      return `${o.polity(ch.to)} claimed it, unruled until then, ${when}.`;
    case ChangeKind.Split:
      return `It broke away from ${o.polity(ch.from)} with ${o.polity(ch.to)} ${when}.`;
    case ChangeKind.Spared:
      return ch.from ? `It left ${o.polity(ch.from)} with a king of its own, of ${o.polity(ch.to)}, ${when}.` : `Beaten but not taken, it got a king of its own, of ${o.polity(ch.to)}, ${when}.`;
    case ChangeKind.Founded:
      return `${o.polity(ch.to)} was founded here ${when}.`;
    case ChangeKind.Lapsed:
      return `It threw off ${o.polity(ch.from)} ${when}, but was too poor to found a state of its own.`;
    case ChangeKind.Annexed:
      return `${o.polity(ch.to)} annexed it with the rest of ${o.polity(ch.from)}, until then its vassal, ${when}.`;
    case ChangeKind.Dissolved:
      return `${o.polity(ch.from)} faded away here ${when}.`;
  }
  return "";
}

/** The place panel's HTML. */
export function storyHtml(c: CellInfo, o: StoryContext): string {
  if (!c.land) return `<p class="muted small">Open water.</p>`;
  const { fmtBig } = o;
  const out: string[] = [];
  const region = o.region(c.cell);

  // The place and its people.
  const city = c.city;
  let head = `<b>${o.place(c.cell)}</b>${region ? `, in ${lands([region])}` : ""}: ${terrain(c)}.`;
  if (city) {
    const people = city.urban + city.residents;
    if (city.abandonedYear !== null || people < 100) head += ` The ruins of a city founded in year ${city.foundedYear}.`;
    else
      head +=
        ` A ${city.walls >= 0.5 ? "walled " : city.walls >= 0.1 ? "partly walled " : ""}city of ${fmtBig(people)} people` +
        `${city.isCapital && c.owner ? `, capital of ${o.polity(c.owner)}` : ""}, founded in year ${city.foundedYear}.`;
  }
  const farmers = c.P >= 1 ? `${fmtBig(c.P)} farmers live here` : c.Ymax > 0 ? "No one farms here" : "";
  const herders = c.herders && c.herders.H >= 1 ? `${fmtBig(c.herders.H)} herders graze here` : "";
  if (farmers || herders) head += ` ${[farmers, herders].filter(Boolean).join("; ")}.`;
  out.push(`<p>${head}</p>`);

  // Who rules it.
  const p = c.polity;
  if (p) {
    const kings = o.kingships(p.id);
    const unities = o.unities(p.id);
    let rule =
      `Ruled by ${o.polity(p.id)}, ${o.title(p.cells, p.center)} of ${fmtBig(p.population)} people` +
      // Name the capital only when the state isn't already named after it, and it isn't here.
      `${p.center !== c.cell && p.center !== o.namesake(p.id) ? ` from ${o.place(p.center)}` : ""}: ${o.origin(p.id)}.`;
    if (unities.length) rule += ` It has united ${lands(unities)}.`;
    if (kings.length) rule += ` It holds the kingship of ${lands(kings)}.`;
    if (p.overlord) {
      const grip = (p.hold ?? 1) < 0.6 ? ", whose grip is slipping" : "";
      rule += ` Its king pays tribute to ${o.polity(p.overlord)}${grip}, and has since year ${p.vassalSince}.`;
      if ((p.foreign ?? 0) >= 0.4) rule += " The overlord is a foreigner here, and resented.";
    }
    if (p.vassals.length) rule += ` ${p.vassals.length === 1 ? "One lesser king pays" : `${p.vassals.length} lesser kings pay`} it tribute.`;
    if (p.temper !== undefined && Math.abs(p.temper) >= 0.4) rule += p.temper > 0 ? " Its ruler is proud and forceful." : " Its ruler is cautious and easily cowed.";
    const a = p.breakdown.meanAsabiyya;
    rule += ` ${a >= 0.5 ? "Its people are fiercely loyal" : a >= 0.35 ? "Its cohesion is steady" : a >= 0.25 ? "Its cohesion is waning" : "Its cohesion has frayed"}`;
    // War losses still owed, relative to its people: most states owe some, so only a large debt is news.
    const debt = p.warDebt / Math.max(p.population, 1);
    rule += debt >= 1 ? ", and its wars have bled it white." : debt >= 0.5 ? ", and it is still paying for heavy losses in war." : debt >= 0.2 ? ", and it is recovering from recent wars." : ".";
    out.push(`<p>${rule}</p>`);
  } else if (c.Ymax > 0) out.push(`<p>No state rules here.</p>`);

  // How safe it is.
  const safe: string[] = [lastChange(c, o)];
  const now = c.now;
  if (now && c.owner) {
    const margin = c.proj / Math.max(now.R, 1e-9);
    safe.push(margin < 1 ? "It is on the brink of revolt." : margin < 1.5 ? "Its hold here is shaky." : margin < 4 ? "It is securely held." : "It is firmly held.");
    if (now.challenger) {
      const press = now.challengerPi / Math.max(now.bar, 1e-9);
      safe.push(press >= 0.8 ? `${o.polity(now.challenger)} is pressing hard on this border.` : press >= 0.4 ? `${o.polity(now.challenger)} borders it, but is not yet strong enough to take it.` : `Its neighbour ${o.polity(now.challenger)} is no threat here.`);
    }
    if (c.cultureToCapital >= 0.2) safe.push("Its people's culture is far from their rulers'.");
    else if (c.cultureToCapital >= 0.1) safe.push("Its people's culture differs somewhat from their rulers'.");
  } else if (now && now.challenger && c.Ymax > 0) {
    const press = now.challengerPi / Math.max(now.R, 1e-9);
    if (press >= 0.5) safe.push(`${o.polity(now.challenger)} ${press >= 1 ? "is about to claim it" : "is reaching toward it"}.`);
  }
  const raid = c.herders?.raid ?? 0;
  if (raid >= 0.15) safe.push(`Herders raid it heavily, taking ${(100 * raid).toFixed(0)}% of its surplus.`);
  else if (raid >= 0.03) safe.push(`Herders raid it, taking ${(100 * raid).toFixed(0)}% of its surplus.`);
  else if (c.P >= 1 && c.Ymax > 0) safe.push("It is safe from raids.");
  if (o.insecurity >= 0.3 || (c.devastation !== null && c.devastation < 0.9)) safe.push("Recent wars have scarred its fields.");
  else if (o.insecurity >= 0.1) safe.push("It has been fought over recently.");
  out.push(`<p>${safe.filter(Boolean).join(" ")}</p>`);

  // Its year.
  const year: string[] = [harvest(c)];
  if (c.feeds && !city) year.push(`It sends tribute to the city of ${o.place(c.feeds.cell)} (${fmtBig(c.feeds.urban + c.feeds.residents)} people).`);
  if (city && city.abandonedYear === null && city.catchmentCells > 0) year.push(`Tribute comes in from ${city.catchmentCells} places around it.`);
  const hd = c.herders;
  if (hd && hd.gap !== null && c.Ymax > 0) {
    if (hd.gap >= 0.1 && c.P >= 1) year.push("Herding pays better than farming here, and farmers are taking up the herds.");
    else if (hd.gap <= -0.1 && hd.H >= 1) year.push("Farming pays better than herding here, and herders are settling.");
  }
  if (hd && hd.outsiders >= 1) year.push(`${fmtBig(hd.outsiders)} settled outsiders keep their tribal ways.`);
  const y = year.filter(Boolean);
  if (y.length) out.push(`<p>${y.join(" ")}</p>`);
  return out.join("");
}
