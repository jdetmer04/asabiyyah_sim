import { defaultConfig, type SimConfig } from "../sim/config";

type NumKey = { [K in keyof SimConfig]: SimConfig[K] extends number ? K : never }[keyof SimConfig];
type BoolKey = { [K in keyof SimConfig]: SimConfig[K] extends boolean ? K : never }[keyof SimConfig];

interface NumParam {
  key: NumKey;
  label: string;
  min: number;
  max: number;
  step: number;
  /** Only read when a run starts: takes effect on Reset. */
  onReset?: boolean;
}
interface BoolParam {
  key: BoolKey;
  label: string;
}
interface Group {
  title: string;
  open?: boolean;
  params: (NumParam | BoolParam)[];
}

/** Every SimConfig parameter, grouped by rule. Symbols follow docs/core-rules.md. */
export const GROUPS: Group[] = [
  {
    title: "Rule 1 · Production",
    open: true,
    params: [
      { key: "irrigationBonus", label: "β irrigation bonus", min: 0, max: 8, step: 0.1 },
      { key: "yieldPerKm2", label: "yield per km²", min: 1, max: 50, step: 0.5 },
      { key: "rainMin", label: "rain-fed minimum (mm)", min: 0, max: 600, step: 10 },
      { key: "rainFull", label: "rain-fed full yield (mm)", min: 100, max: 1200, step: 10 },
      { key: "slopeScale", label: "slope halving yield", min: 0.005, max: 0.3, step: 0.005 },
      { key: "irrigationFlowRef", label: "flow for full irrigation (m³/s)", min: 10, max: 2000, step: 10 },
      { key: "irrigationReachKm", label: "irrigation reach (km)", min: 0, max: 150, step: 5 },
      { key: "irrigationDecay", label: "irrigation decay per 10 km", min: 0, max: 1, step: 0.05 },
      { key: "irrigationMaxSlope", label: "max slope for canals", min: 0.0005, max: 0.05, step: 0.0005 },
      { key: "irrigationSlopeScale", label: "slope halving irrigation", min: 0.0005, max: 0.05, step: 0.0005 },
      { key: "laborPerFood", label: "labor per food (L / Ymax)", min: 0.1, max: 0.9, step: 0.05 },
      { key: "marshYield", label: "full-marsh food (× ideal rain-fed)", min: 0, max: 3, step: 0.05 },
      { key: "marsh", label: "marsh on (food and travel cost)" },
      { key: "irrigationTopUp", label: "irrigation tops up missing rain (not stacked)" },
      { key: "oasis", label: "oases on (spring-fed irrigation)" },
    ],
  },
  {
    title: "Rule 2 · Population",
    open: true,
    params: [
      { key: "growthRate", label: "r growth rate", min: 0, max: 0.05, step: 0.001 },
      { key: "foodPerPerson", label: "c food per person", min: 0.5, max: 2, step: 0.05 },
      { key: "setAsideShare", label: "σ set-aside share", min: 0, max: 0.5, step: 0.01 },
      { key: "migrationRate", label: "m migration rate", min: 0, max: 0.5, step: 0.01 },
      { key: "maxOutflowFraction", label: "max yearly outflow share", min: 0, max: 0.5, step: 0.01 },
      { key: "initialPopFraction", label: "starting population (× L)", min: 0.01, max: 1, step: 0.01, onReset: true },
    ],
  },
  {
    title: "Movement and rivers",
    params: [
      { key: "crossSlopeCost", label: "cost per unit slope (× flat km)", min: 0, max: 100, step: 1 },
      { key: "riverCrossKm", label: "river crossing cost (km of flat land)", min: 0, max: 400, step: 5 },
      { key: "riverCrossFlowRef", label: "flow for full crossing cost", min: 10, max: 2000, step: 10 },
      { key: "marshCrossCost", label: "marsh crossing cost (× flat km)", min: 0, max: 12, step: 0.5 },
      { key: "ownedRiverFactor", label: "crossing factor, both banks held", min: 0, max: 1, step: 0.05 },
      { key: "riverNavMinFlow", label: "min navigable flow (m³/s)", min: 0, max: 1000, step: 10 },
      { key: "riverNavFlowRef", label: "flow for full navigability", min: 10, max: 2000, step: 10 },
      { key: "riverTravelCost", label: "river travel cost (× flat km)", min: 0.05, max: 2, step: 0.05 },
      { key: "riverUpstreamFactor", label: "upstream cost factor, no wind (towing)", min: 1, max: 8, step: 0.1 },
      { key: "windAssistRef", label: "upstream wind for free sailing (m/s)", min: 0.5, max: 10, step: 0.1 },
      { key: "riverBoardKm", label: "board / leave river (km of flat land)", min: 0, max: 100, step: 2.5 },
    ],
  },
  {
    title: "Rules 3–4 · Polities",
    open: true,
    params: [
      { key: "adminReachKm", label: "λ administrative reach (km)", min: 5, max: 100, step: 1 },
      { key: "extractionRate", label: "τ extraction rate", min: 0.05, max: 2, step: 0.05 },
      { key: "foundingThreshold", label: "θ founding threshold (per 10 km hex)", min: 10, max: 1000, step: 10 },
      { key: "foundingHinterland", label: "found on pooled hinterland surplus" },
      { key: "hinterlandThreshold", label: "Θ_h hinterland surplus to found", min: 100, max: 20000, step: 100 },
      { key: "foundingProbability", label: "p founding probability", min: 0, max: 0.1, step: 0.001 },
      { key: "resistancePerPerson", label: "ρ resistance per cohesive person", min: 0, max: 1, step: 0.01 },
      { key: "baseResistance", label: "R₀ baseline resistance (per 10 km hex)", min: 0, max: 200, step: 1 },
      { key: "hysteresis", label: "h border hysteresis", min: 0, max: 1, step: 0.01 },
      { key: "projectionFloor", label: "projection cutoff", min: 0.1, max: 20, step: 0.1 },
      { key: "fieldInterval", label: "years between field passes", min: 1, max: 20, step: 1 },
    ],
  },
  {
    title: "Rule 5 · Asabiyya",
    open: true,
    params: [
      { key: "rule5", label: "asabiyya dynamics and fission on" },
      { key: "asabiyyaGrowth", label: "r_A frontier growth", min: 0, max: 0.3, step: 0.005 },
      { key: "asabiyyaDecay", label: "δ interior decay", min: 0, max: 0.05, step: 0.001 },
      { key: "asabiyyaMin", label: "asabiyya floor", min: 0.001, max: 0.3, step: 0.001 },
      { key: "centerLossPenalty", label: "capital-loss penalty", min: 0, max: 1, step: 0.05 },
      { key: "initialAsabiyya", label: "starting asabiyya", min: 0, max: 1, step: 0.05, onReset: true },
    ],
  },
  {
    title: "Culture",
    params: [
      { key: "culture", label: "culture dynamics on" },
      { key: "cultureFrontier", label: "asabiyya keyed to cultural difference" },
      { key: "cultureRandomStart", label: "random culture seeds (Reset)" },
      { key: "cultureSeedCount", label: "random seeds", min: 2, max: 60, step: 1, onReset: true },
      { key: "cultureContact", label: "κ contact rate", min: 0, max: 0.01, step: 0.0001 },
      { key: "cultureDrift", label: "σ capital drift per √year", min: 0, max: 0.03, step: 0.001 },
      { key: "cultureAssimilation", label: "γ assimilation by rulers", min: 0, max: 0.02, step: 0.0005 },
      { key: "cultureFrontierDist", label: "distance for a full frontier", min: 0.05, max: 1.5, step: 0.05 },
      { key: "cultureFrontierMin", label: "frontier strength, same-culture border", min: 0, max: 1, step: 0.05 },
    ],
  },
  {
    title: "Cities",
    params: [
      { key: "cities", label: "cities on (capitals fed by tribute)" },
      { key: "urbanGrowth", label: "r_U urban growth toward tribute", min: 0, max: 0.3, step: 0.005 },
      { key: "cityFoundMin", label: "people a capital's tribute must feed to found a city", min: 0, max: 10000, step: 100 },
      { key: "cityAbandonMin", label: "cities smaller than this are abandoned", min: 0, max: 5000, step: 50 },
      { key: "cityAttraction", label: "α pull of city size on tribute (0 = nearest)", min: 0, max: 3, step: 0.1 },
      { key: "cityPersistence", label: "cities outlive states (capital moves, revolts, re-founding)" },
      { key: "capitalMoveForeign", label: "M: size a foreign city needs to become capital (× capital)", min: 1, max: 50, step: 0.5 },
      { key: "cityRefoundRef", label: "U_ref: city size for re-founding (p × U / U_ref per year)", min: 100, max: 20000, step: 100 },
      { key: "nucleation", label: "farmers live in town when insecure (nucleation)" },
      { key: "nucleationMax", label: "ν_max share living in town under constant war", min: 0, max: 1, step: 0.05 },
      { key: "nucleationInsecurity", label: "I_ref insecurity that counts as constant war", min: 0.01, max: 1, step: 0.01 },
      { key: "commuteKm", label: "farthest commute to fields (km)", min: 0, max: 60, step: 5 },
      { key: "capitalShare", label: "κ capital's cut of other cities' tribute", min: 0, max: 1, step: 0.05 },
      { key: "walls", label: "walls on (conquest bar, sacks, city resistance)" },
      { key: "wallThreat", label: "walls built only where insecure" },
      { key: "cityResistance", label: "city people add to resistance" },
      { key: "wallStrength", label: "ω conquest bar per unit of wall", min: 0, max: 10, step: 0.1 },
      { key: "wallBuild", label: "g_W wall building per year", min: 0, max: 0.1, step: 0.001 },
      { key: "wallTribute", label: "tribute for full building speed", min: 100, max: 20000, step: 100 },
      { key: "wallDecay", label: "δ_W wall decay per year", min: 0, max: 0.02, step: 0.0005 },
      { key: "warCost", label: "war losses in the conqueror's heartland" },
      { key: "warCostRate", label: "c_war losses per unit of defender strength", min: 0, max: 3, step: 0.05 },
      { key: "warLossMax", label: "q_max most cohesive people lost per pass", min: 0, max: 0.5, step: 0.01 },
      { key: "sackLoss", label: "share of city people lost to a sack", min: 0, max: 1, step: 0.05 },
      { key: "sackWallLoss", label: "walls lost to a sack", min: 0, max: 1, step: 0.05 },
    ],
  },
  {
    title: "Timeline",
    params: [{ key: "snapshotInterval", label: "years between snapshots", min: 10, max: 200, step: 10 }],
  },
];

const isBool = (p: NumParam | BoolParam): p is BoolParam => !("min" in p);

/**
 * Builds the slider panel. Returns a function that sets every control from a
 * config (used by "Defaults").
 */
export function buildParamPanel(
  host: HTMLElement,
  config: SimConfig,
  onChange: (changes: Partial<SimConfig>) => void,
): (cfg: SimConfig) => void {
  const setters: ((cfg: SimConfig) => void)[] = [];

  for (const g of GROUPS) {
    const details = document.createElement("details");
    details.open = !!g.open;
    const summary = document.createElement("summary");
    summary.textContent = g.title;
    details.append(summary);

    for (const p of g.params) {
      const row = document.createElement("label");
      row.className = "param";
      const name = document.createElement("span");
      name.textContent = p.label;
      if (isBool(p)) {
        row.classList.add("toggle");
        const box = document.createElement("input");
        box.type = "checkbox";
        box.setAttribute("aria-label", p.label);
        box.onchange = () => onChange({ [p.key]: box.checked } as Partial<SimConfig>);
        setters.push((cfg) => (box.checked = cfg[p.key]));
        row.append(box, name);
      } else {
        if (p.onReset) name.title = "Takes effect on Reset";
        if (p.onReset) name.textContent += " ↺";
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
          onChange({ [p.key]: Number(input.value) } as Partial<SimConfig>);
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
