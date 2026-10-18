import { describe, expect, it } from "vitest";
import { MinHeap } from "./heap";
import { Rng } from "./rng";

describe("MinHeap", () => {
  it("pops in key order, ties by node", () => {
    const h = new MinHeap(2);
    const rng = new Rng(5);
    const items: [number, number][] = [];
    for (let i = 0; i < 500; i++) {
      const k = Math.floor(rng.next() * 50);
      items.push([k, i]);
      h.push(k, i);
    }
    items.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const out: [number, number][] = [];
    while (h.size) {
      const k = h.topKey();
      out.push([k, h.pop()]);
    }
    expect(out).toEqual(items);
  });
});
