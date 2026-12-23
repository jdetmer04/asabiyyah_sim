// @vitest-environment happy-dom
/**
 * App smoke test: loads the real UI (ui/main.ts) and the real sim worker
 * (ui/simWorker.ts, run in-process) on the synthetic map, with stand-ins
 * only for what happy-dom lacks: WebGL2 (a no-op context), ResizeObserver
 * and the Worker thread. It catches what unit tests can't: main.ts failing
 * at load (Oct 23: a variable read before its declaration stopped the whole
 * app) and the worker and UI disagreeing about messages. It can't check
 * what the map looks like.
 */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { FOUNDED_BY_KINGS } from "../sim/testMap";
import { PARAMS, type ParamDef } from "../sim/paramTable";

/** A WebGL2 context that accepts every call: any property is a function returning another such stand-in; CAPS names are constants. */
const noop = (): unknown =>
  new Proxy(function () {}, {
    get: (_t, k) => (k === Symbol.toPrimitive ? () => 1 : typeof k === "string" && /^[A-Z_0-9]+$/.test(k) ? 1 : noop()),
    apply: () => noop(),
  });

const until = async (ok: () => boolean, ms = 30_000) => {
  const end = Date.now() + ms;
  while (!ok()) {
    if (Date.now() > end) throw new Error("timed out");
    await new Promise((r) => setTimeout(r, 20));
  }
};
const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
/** Steps sent and not answered yet, and the most there ever were. */
const steps = { waiting: 0, most: 0 };

describe("the app on the synthetic map", () => {
  beforeAll(async () => {
    const html = readFileSync("index.html", "utf8");
    document.body.innerHTML = html.slice(html.indexOf("<body>") + 6, html.indexOf("</body>")).replace(/<script[\s\S]*?<\/script>/g, "");
    history.replaceState(null, "", `/?map=test&seed=5&set=${encodeURIComponent(JSON.stringify(FOUNDED_BY_KINGS))}`);
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      return kind === "webgl2" ? noop() : (getContext as (...a: unknown[]) => unknown).call(this, kind, ...rest);
    } as typeof getContext;
    Object.assign(globalThis, {
      ResizeObserver: class {
        observe() {}
        disconnect() {}
      },
      fetch: async () => ({ ok: false, json: async () => ({}) }),
      // happy-dom has no Option constructor.
      Option: function (text = "", value?: string, _defaultSelected = false, selected = false) {
        const o = document.createElement("option");
        o.textContent = text;
        o.value = value ?? text;
        o.selected = selected;
        return o;
      },
    });

    // The worker, in-process: simWorker.ts reads `self` once at import, so give it its own.
    let toUi: ((e: { data: unknown }) => void) | null = null;
    const workerSelf = {
      onmessage: null as ((e: { data: unknown }) => void) | null,
      postMessage: (data: unknown) =>
        setTimeout(() => {
          if ((data as { to?: string }).to === "step") steps.waiting--;
          toUi?.({ data });
        }),
    };
    const realSelf = Object.getOwnPropertyDescriptor(globalThis, "self");
    Object.defineProperty(globalThis, "self", { value: workerSelf, configurable: true, writable: true });
    await import("./simWorker");
    if (realSelf) Object.defineProperty(globalThis, "self", realSelf);
    Object.assign(globalThis, {
      Worker: class {
        set onmessage(f: (e: { data: unknown }) => void) {
          toUi = f;
        }
        postMessage(data: unknown) {
          if ((data as { type: string }).type === "step") steps.most = Math.max(steps.most, ++steps.waiting);
          setTimeout(() => workerSelf.onmessage?.({ data }));
        }
      },
    });

    await import("./main");
    await until(() => !$<HTMLButtonElement>("#play").disabled);
  });

  it("starts: the controls, map modes and parameter groups are built", () => {
    expect($<HTMLSelectElement>("#overlay").options.length).toBeGreaterThan(20);
    // The map mode drawn is the one the picker shows.
    expect($<HTMLSelectElement>("#overlay").value).toBe("terrainPolitical");
    expect($("#legend").textContent).toContain("per polity");
    expect(document.querySelectorAll("#params details").length).toBeGreaterThan(5);
    expect([...document.querySelectorAll("#params details")].every((d) => !(d as HTMLDetailsElement).open)).toBe(true);
    // A short panel; "All settings" shows the rest.
    const table: ParamDef[] = Object.values(PARAMS);
    const rows = (sel: string) => document.querySelectorAll(`#params ${sel}`).length;
    expect(rows(".param:not(.extra)")).toBe(table.filter((p) => p.panel).length);
    expect(rows(".param")).toBe(table.filter((p) => !p.fixed).length);
    $<HTMLInputElement>("#params-all").click();
    expect($("#params").classList.contains("all")).toBe(true);
  });

  it("plays, and fills the leaders, the chronicle and the place panel", async () => {
    $<HTMLSelectElement>("#speed").value = "5@0"; // fastest: 5 years a frame
    $<HTMLButtonElement>("#play").click();
    await until(() => Number(/year (\d+)/.exec($("#year").textContent!)?.[1] ?? 0) >= 500);
    $<HTMLButtonElement>("#play").click();
    expect($("#board").textContent).not.toContain("Nothing yet");
    for (const tab of ["cities", "records", "polities"]) {
      $<HTMLButtonElement>(`#board-tabs button[data-tab="${tab}"]`).click();
      expect($("#board").textContent, tab).not.toMatch(/undefined|NaN/);
    }
    const item = $<HTMLLIElement>("#events li[data-cell]");
    expect(item).not.toBeNull();
    item.click();
    await until(() => !$("#story").textContent!.includes("Click a cell"));
    expect($("#story").textContent).not.toMatch(/undefined|NaN/);
  });

  it("shows a king list and a state's history", async () => {
    // A living state's row opens a cell it rules, whatever the event clicked above was about.
    $<HTMLButtonElement>('#board-tabs button[data-tab="polities"]').click();
    $<HTMLTableRowElement>("#board tr[data-cell]").click();
    await until(() => $("#history-btn") !== null);
    $<HTMLButtonElement>('#board-tabs button[data-tab="kings"]').click();
    expect($<HTMLSelectElement>("#king-region").hidden).toBe(false);
    expect($("#board").textContent).toContain("Kings of the land of");
    expect($("#board").textContent).not.toMatch(/undefined|NaN/);
    const btn = $<HTMLButtonElement>("#history-btn");
    expect(btn).not.toBeNull();
    btn.click();
    expect($("#events").textContent).toContain("History of");
    expect(document.querySelectorAll("#events li[data-cell]").length).toBeGreaterThan(0);
    $<HTMLButtonElement>("#history-clear").click();
    expect($("#events").textContent).not.toContain("History of");
  });

  it("never has two steps in the worker at once, whatever else is asked while playing", async () => {
    const year = () => Number(/year (\d+)/.exec($("#year").textContent!)?.[1] ?? 0);
    const start = year();
    steps.most = 0;
    $<HTMLButtonElement>("#play").click();
    for (let k = 0; k < 4; k++) {
      $<HTMLButtonElement>("#params-defaults").click();
      await new Promise((r) => setTimeout(r, 30));
    }
    $<HTMLButtonElement>("#play").click();
    $<HTMLButtonElement>("#play").click();
    await until(() => year() >= start + 25);
    $<HTMLButtonElement>("#play").click();
    await until(() => steps.waiting === 0);
    expect(steps.most).toBe(1);
  });

  it("switches to the culture-region map mode and back", () => {
    const sel = $<HTMLSelectElement>("#overlay");
    for (const id of ["cultureRegion", "terrainPolitical"]) {
      sel.value = id;
      sel.dispatchEvent(new Event("change"));
    }
    expect($("#legend").textContent).toContain("polity");
  });
});
