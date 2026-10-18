/**
 * Single-series time-series line chart (SVG) with a hover crosshair and
 * tooltip. One series, so no legend: the panel heading names it.
 */
export class TimePlot {
  private readonly svg: SVGSVGElement;
  private readonly line: SVGPathElement;
  private readonly cross: SVGLineElement;
  private readonly dot: SVGCircleElement;
  private readonly yLabels: SVGTextElement[];
  private readonly xLabels: SVGTextElement[];
  private readonly tip: HTMLDivElement;
  private xs: number[] = [];
  private ys: number[] = [];
  private readonly W = 220;
  private readonly H = 110;
  private readonly pad = { l: 34, r: 6, t: 6, b: 16 };

  constructor(
    host: HTMLElement,
    private readonly format: (v: number) => string,
  ) {
    const NS = "http://www.w3.org/2000/svg";
    const el = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string>) => {
      const n = document.createElementNS(NS, tag);
      for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
      return n;
    };
    host.classList.add("plot");
    this.svg = el("svg", { viewBox: `0 0 ${this.W} ${this.H}`, role: "img" });
    const { l, r, t, b } = this.pad;
    // Recessive baseline and one midline.
    this.svg.append(
      el("line", { x1: `${l}`, x2: `${this.W - r}`, y1: `${this.H - b}`, y2: `${this.H - b}`, class: "axis" }),
      el("line", { x1: `${l}`, x2: `${this.W - r}`, y1: `${(t + this.H - b) / 2}`, y2: `${(t + this.H - b) / 2}`, class: "grid" }),
    );
    this.yLabels = [0, 1, 2].map((k) => {
      const y = this.H - b - (k * (this.H - b - t)) / 2;
      const tx = el("text", { x: `${l - 4}`, y: `${y + 3}`, "text-anchor": "end", class: "tick" });
      this.svg.append(tx);
      return tx;
    });
    this.xLabels = [0, 1].map((k) => {
      const tx = el("text", { x: `${k ? this.W - r : l}`, y: `${this.H - 3}`, "text-anchor": k ? "end" : "start", class: "tick" });
      this.svg.append(tx);
      return tx;
    });
    this.line = el("path", { class: "series" });
    this.cross = el("line", { y1: `${t}`, y2: `${this.H - b}`, class: "cross" });
    this.dot = el("circle", { r: "4", class: "dot" });
    this.cross.style.display = this.dot.style.display = "none";
    this.svg.append(this.line, this.cross, this.dot);
    this.tip = document.createElement("div");
    this.tip.className = "tip";
    this.tip.hidden = true;
    host.append(this.svg, this.tip);

    this.svg.addEventListener("pointermove", (e) => this.hover(e));
    this.svg.addEventListener("pointerleave", () => {
      this.cross.style.display = this.dot.style.display = "none";
      this.tip.hidden = true;
    });
  }

  clear(): void {
    this.xs = [];
    this.ys = [];
    this.render();
  }

  /** Replaces all points (e.g. after seeking on the timeline). */
  setData(xs: number[], ys: number[]): void {
    this.xs = xs.slice();
    this.ys = ys.slice();
    this.render();
  }

  push(x: number, y: number): void {
    this.xs.push(x);
    this.ys.push(y);
    this.render();
  }

  private scales() {
    const { l, r, t, b } = this.pad;
    const x0 = this.xs[0] ?? 0;
    const x1 = Math.max(x0 + 1, this.xs[this.xs.length - 1] ?? 1);
    let yMax = 0;
    for (const y of this.ys) yMax = Math.max(yMax, y);
    yMax = niceCeil(yMax || 1);
    return {
      sx: (x: number) => l + ((x - x0) / (x1 - x0)) * (this.W - l - r),
      sy: (y: number) => this.H - b - (y / yMax) * (this.H - b - t),
      x0,
      x1,
      yMax,
    };
  }

  private render(): void {
    const { sx, sy, x0, x1, yMax } = this.scales();
    // Thin very long histories to about one point per pixel.
    const step = Math.max(1, Math.floor(this.xs.length / 400));
    let d = "";
    for (let i = 0; i < this.xs.length; i += step) d += `${i ? "L" : "M"}${sx(this.xs[i]).toFixed(1)},${sy(this.ys[i]).toFixed(1)}`;
    if (this.xs.length && (this.xs.length - 1) % step) d += `L${sx(this.xs[this.xs.length - 1])},${sy(this.ys[this.ys.length - 1])}`;
    this.line.setAttribute("d", d);
    this.yLabels.forEach((tx, k) => (tx.textContent = this.format((yMax * k) / 2)));
    this.xLabels[0].textContent = `${x0}`;
    this.xLabels[1].textContent = `${x1}`;
  }

  private hover(e: PointerEvent): void {
    if (!this.xs.length) return;
    const rect = this.svg.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * this.W;
    const { sx, sy } = this.scales();
    // Nearest point by x (xs are increasing).
    let lo = 0;
    let hi = this.xs.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (sx(this.xs[mid]) < px) lo = mid + 1;
      else hi = mid;
    }
    const i = lo > 0 && Math.abs(sx(this.xs[lo - 1]) - px) < Math.abs(sx(this.xs[lo]) - px) ? lo - 1 : lo;
    const cx = sx(this.xs[i]);
    const cy = sy(this.ys[i]);
    this.cross.setAttribute("x1", `${cx}`);
    this.cross.setAttribute("x2", `${cx}`);
    this.dot.setAttribute("cx", `${cx}`);
    this.dot.setAttribute("cy", `${cy}`);
    this.cross.style.display = this.dot.style.display = "";
    this.tip.hidden = false;
    this.tip.innerHTML = `<span class="muted">Year ${this.xs[i]}</span><br><strong>${this.format(this.ys[i])}</strong>`;
    const left = (cx / this.W) * rect.width;
    this.tip.style.left = `${Math.min(left + 8, rect.width - 90)}px`;
    this.tip.style.top = `${(cy / this.H) * rect.height - 10}px`;
  }
}

function niceCeil(v: number): number {
  const p = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}
