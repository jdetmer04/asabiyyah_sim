/**
 * Binary min-heap of (key, node) pairs in typed arrays, for Dijkstra.
 * Ties on key break by node index, so pop order is deterministic.
 * Lazy deletion: callers push duplicates and skip stale pops.
 */
export class MinHeap {
  private keys: Float64Array;
  private nodes: Int32Array;
  size = 0;

  constructor(capacity = 1024) {
    this.keys = new Float64Array(capacity);
    this.nodes = new Int32Array(capacity);
  }

  clear(): void {
    this.size = 0;
  }

  push(key: number, node: number): void {
    if (this.size === this.keys.length) this.grow();
    const { keys, nodes } = this;
    let i = this.size++;
    while (i > 0) {
      const p = (i - 1) >> 1;
      const kp = keys[p];
      if (key > kp || (key === kp && node >= nodes[p])) break;
      keys[i] = kp;
      nodes[i] = nodes[p];
      i = p;
    }
    keys[i] = key;
    nodes[i] = node;
  }

  /** Key of the top entry; read before pop(). */
  topKey(): number {
    return this.keys[0];
  }

  /** Removes the smallest entry and returns its node. */
  pop(): number {
    const { keys, nodes } = this;
    const size = --this.size;
    const top = nodes[0];
    const key = keys[size];
    const node = nodes[size];
    let i = 0;
    for (;;) {
      let c = 2 * i + 1;
      if (c >= size) break;
      let kc = keys[c];
      if (c + 1 < size) {
        const kr = keys[c + 1];
        if (kr < kc || (kr === kc && nodes[c + 1] < nodes[c])) {
          c++;
          kc = kr;
        }
      }
      if (kc > key || (kc === key && nodes[c] >= node)) break;
      keys[i] = kc;
      nodes[i] = nodes[c];
      i = c;
    }
    keys[i] = key;
    nodes[i] = node;
    return top;
  }

  private grow(): void {
    const keys = new Float64Array(this.keys.length * 2);
    const nodes = new Int32Array(this.nodes.length * 2);
    keys.set(this.keys);
    nodes.set(this.nodes);
    this.keys = keys;
    this.nodes = nodes;
  }
}
