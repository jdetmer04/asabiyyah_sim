import { defaultConfig, type SimConfig } from "../sim/config";
import { PARAMS, PARAM_GROUPS, type BoolDef, type NumDef } from "../sim/paramTable";

type Key = keyof SimConfig;

/** One slider or toggle: a parameter's table entry plus its key. */
type NumParam = NumDef & { key: Key };
type BoolParam = BoolDef & { key: Key };
interface Group {
  title: string;
  params: (NumParam | BoolParam)[];
}

/**
 * The panel's sections, built from the parameter table (sim/paramTable.ts).
 * To add or change a parameter, edit the table, not this file.
 */
const GROUPS: Group[] = PARAM_GROUPS.map((g) => ({
  title: g.title,
  params: (Object.entries(PARAMS) as [Key, NumDef | BoolDef][])
    .filter(([, p]) => p.group === g.id && !p.fixed)
    .map(([key, p]) => ({ key, ...p })),
}));

/** A slider drag applies its change after this long without movement. */
const SLIDER_DEBOUNCE_MS = 150;

const isBool = (p: NumParam | BoolParam): p is BoolParam => p.kind === "boolean";

/**
 * Builds the slider panel. Settings without `panel` in the table get the class
 * "extra" and show only while the host has the class "all". Returns a function that sets every control from a
 * config (used by "Defaults").
 */
export function buildParamPanel(
  host: HTMLElement,
  config: SimConfig,
  onChange: (changes: Partial<SimConfig>) => void,
): (cfg: SimConfig) => void {
  const setters: ((cfg: SimConfig) => void)[] = [];

  // Every change recomputes statics here and in the worker and drops the timeline's future, so a drag
  // sends one change when the slider pauses (merged with any others), not one per input event.
  let pending: Partial<SimConfig> = {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  const flush = () => {
    clearTimeout(timer);
    timer = undefined;
    const changes = pending;
    pending = {};
    onChange(changes);
  };
  const send = (changes: Partial<SimConfig>, now = false) => {
    Object.assign(pending, changes);
    clearTimeout(timer);
    if (now) flush();
    else timer = setTimeout(flush, SLIDER_DEBOUNCE_MS);
  };

  for (const g of GROUPS) {
    const details = document.createElement("details"); // closed by default
    const summary = document.createElement("summary");
    summary.textContent = g.title;
    details.append(summary);
    details.classList.toggle("extra", !g.params.some((p) => p.panel));

    for (const p of g.params) {
      const row = document.createElement("label");
      row.className = p.panel ? "param" : "param extra";
      row.title = p.doc;
      const name = document.createElement("span");
      name.textContent = p.label;
      if (p.onReset) {
        name.textContent += " ↺";
        row.title += " (Takes effect on Reset.)";
      }
      if (isBool(p)) {
        row.classList.add("toggle");
        const box = document.createElement("input");
        box.type = "checkbox";
        box.setAttribute("aria-label", p.label);
        box.onchange = () => send({ [p.key]: box.checked } as Partial<SimConfig>, true);
        setters.push((cfg) => (box.checked = cfg[p.key] as boolean));
        row.append(box, name);
      } else {
        const value = document.createElement("output");
        const input = document.createElement("input");
        input.type = "range";
        input.min = `${p.min}`;
        input.max = `${p.max}`;
        input.step = `${p.step}`;
        input.setAttribute("aria-label", p.label);
        input.oninput = () => {
          value.textContent = input.value;
          row.classList.toggle("changed", Number(input.value) !== defaultConfig[p.key]);
          send({ [p.key]: Number(input.value) } as Partial<SimConfig>);
        };
        setters.push((cfg) => {
          input.value = `${cfg[p.key]}`;
          value.textContent = `${cfg[p.key]}`;
          row.classList.toggle("changed", cfg[p.key] !== defaultConfig[p.key]);
        });
        row.append(name, value, input);
      }
      details.append(row);
    }
    host.append(details);
  }

  const setAll = (cfg: SimConfig) => setters.forEach((s) => s(cfg));
  setAll(config);
  return setAll;
}

/** Settings from a link (?set=, the JSON "Copy JSON" gives): known names with a value of the right kind; the rest is ignored. */
export function settingsFrom(json: string | null): Partial<SimConfig> {
  let raw: unknown = null;
  try {
    raw = JSON.parse(json ?? "null");
  } catch {
    // A mistyped link opens with the defaults.
  }
  if (!raw || typeof raw !== "object") return {};
  const known = defaultConfig as unknown as Record<string, unknown>;
  const ok = ([k, v]: [string, unknown]) => Object.hasOwn(known, k) && typeof v === typeof known[k] && (typeof v !== "number" || Number.isFinite(v));
  return Object.fromEntries(Object.entries(raw).filter(ok));
}
