import type { SimConfig } from "../sim/config";

export interface ParamSpec {
  key: keyof SimConfig;
  label: string;
  min: number;
  max: number;
  step: number;
}

/** Live parameter sliders (the spec's config-as-sliders; more get added per milestone). */
export const PARAMS: ParamSpec[] = [
  { key: "irrigationBonus", label: "β irrigation bonus", min: 0, max: 5, step: 0.1 },
  { key: "growthRate", label: "r growth rate", min: 0, max: 0.05, step: 0.001 },
  { key: "migrationRate", label: "m migration rate", min: 0, max: 0.5, step: 0.01 },
  { key: "adminReach", label: "λ administrative reach", min: 1, max: 8, step: 0.1 },
  { key: "asabiyyaGrowth", label: "r_A asabiyya growth", min: 0, max: 0.3, step: 0.005 },
  { key: "asabiyyaDecay", label: "δ asabiyya decay", min: 0, max: 0.05, step: 0.001 },
];

export function buildParamPanel(
  host: HTMLElement,
  config: SimConfig,
  onChange: (changes: Partial<SimConfig>) => void,
): void {
  for (const p of PARAMS) {
    const row = document.createElement("label");
    row.className = "param";
    const name = document.createElement("span");
    name.textContent = p.label;
    const value = document.createElement("output");
    const input = document.createElement("input");
    input.type = "range";
    input.setAttribute("aria-label", p.label);
    input.min = `${p.min}`;
    input.max = `${p.max}`;
    input.step = `${p.step}`;
    input.value = `${config[p.key]}`;
    value.textContent = input.value;
    input.oninput = () => {
      value.textContent = input.value;
      onChange({ [p.key]: Number(input.value) });
    };
    row.append(name, value, input);
    host.append(row);
  }
}
