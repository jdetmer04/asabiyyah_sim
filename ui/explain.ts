import { ChangeKind, type CellInfo } from "../sim/index";
import { polityColor } from "./polityColor";

/** A polity's color swatch and id, as HTML. */
export const swatch = (id: number) => `<span class="swatch" style="background:${polityColor(id)}"></span>#${id}`;
const polityRef = (id: number) => (id ? swatch(id) : "unclaimed");

export interface ExplainOptions {
  /** The current year */
  year: number;
  /** Border hysteresis h (the current setting) */
  hysteresis: number;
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
        why = `${polityRef(ch.to)} claimed it while unclaimed: its power here, Π = ${fmt(ch.pi)}, beat the local resistance R = ${fmt(ch.vs)}.`;
        break;
      case ChangeKind.Conquered:
        why = `${polityRef(ch.to)} took it from ${polityRef(ch.from)}: Π = ${fmt(ch.pi)} against the owner's Π = ${fmt(ch.vs)}; with hysteresis h = ${h} it needed more than ${fmt((1 + h) * ch.vs)} (×${(ch.pi / Math.max(ch.vs, 1e-9)).toFixed(2)}).`;
        break;
      case ChangeKind.Split:
        why = `It revolted from ${polityRef(ch.from)} and split off as ${polityRef(ch.to)}: the old owner's Π here, ${fmt(ch.pi)}, had fallen below the local resistance R = ${fmt(ch.vs)}.`;
        break;
      case ChangeKind.Lapsed:
        why = `It revolted from ${polityRef(ch.from)} (owner's Π ${fmt(ch.pi)} &lt; R = ${fmt(ch.vs)}), but the revolt was too poor to found a state, so it was left unclaimed.`;
        break;
      case ChangeKind.Founded:
        why = `${polityRef(ch.to)} was founded here: surplus S = ${fmt(ch.pi)} above the founding threshold θ = ${fmt(ch.vs)}.`;
        break;
    }
    if (ch.to !== c.owner) why += ` <span class="muted">(Now ${polityRef(c.owner)}.)</span>`;
    out.push(`<p><b>Year ${ch.year}</b> ${ago}<br>${why}</p>`);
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
        ` <span class="muted">Cohesion is asabiyya weighted by surplus (plain mean ${b.meanAsabiyya.toFixed(3)}); its best 10% of cells give ${(100 * b.topDecileShare).toFixed(0)}% of its power.</span></p>`,
    );
  }
  return out.join("");
}
