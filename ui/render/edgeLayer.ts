import { cellCenter, cornerOffset, edgeCorners, type HexGrid } from "../../sim/grid";
import { createProgram, uniforms } from "./gl";

/** One line along a hex edge: the edge of `cell` in direction `dir`. */
export interface EdgeLine {
  cell: number;
  dir: number;
  /** Line width in world units (hex widths). */
  width: number;
  color: [number, number, number, number];
}

const VS = `#version 300 es
layout(location = 0) in vec2 a_end;      // edge endpoint (hex corner)
layout(location = 1) in vec2 a_tangent;  // unit vector from corner A to corner B
layout(location = 2) in vec2 a_offset;   // (along: -1 at A / +1 at B, across: -1 / +1)
layout(location = 3) in float a_halfWidth;
layout(location = 4) in vec4 a_color;
uniform vec4 u_view;
uniform float u_worldPerPx;
uniform float u_minHalfPx;
out vec4 v_color;
out float v_across;
void main() {
  // Never thinner than u_minHalfPx on screen, so lines stay visible zoomed out.
  float h = max(a_halfWidth, u_minHalfPx * u_worldPerPx);
  vec2 normal = vec2(-a_tangent.y, a_tangent.x);
  // Extend past each corner by h so adjacent edges join without notches.
  vec2 world = a_end + a_tangent * a_offset.x * h + normal * a_offset.y * h;
  gl_Position = vec4((world - u_view.xy) * u_view.zw, 0.0, 1.0);
  v_color = a_color;
  v_across = a_offset.y;
}`;

const FS = `#version 300 es
precision highp float;
in vec4 v_color;
in float v_across;
out vec4 outColor;
void main() {
  // Antialias the long sides of the quad.
  float d = abs(v_across);
  float a = 1.0 - smoothstep(1.0 - fwidth(v_across) * 1.5, 1.0, d);
  outColor = vec4(v_color.rgb, v_color.a * a);
}`;

const FLOATS_PER_VERT = 11; // end xy, tangent xy, offset xy, halfWidth, rgba

/** Thick lines along hex edges, used for rivers now and borders later. */
export class EdgeLayer {
  private readonly prog: WebGLProgram;
  private readonly vao: WebGLVertexArrayObject;
  private readonly buf: WebGLBuffer;
  private readonly u: Record<string, WebGLUniformLocation | null>;
  private vertCount = 0;

  constructor(
    private readonly gl: WebGL2RenderingContext,
    private readonly grid: HexGrid,
    /** Minimum line width in CSS pixels. */
    private readonly minWidthPx = 2,
  ) {
    this.prog = createProgram(gl, VS, FS);
    this.u = uniforms(gl, this.prog, ["u_view", "u_worldPerPx", "u_minHalfPx"]);
    this.vao = gl.createVertexArray()!;
    this.buf = gl.createBuffer()!;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    const stride = FLOATS_PER_VERT * 4;
    const attrs: [number, number][] = [[2, 0], [2, 8], [2, 16], [1, 24], [4, 28]];
    attrs.forEach(([size, offset], loc) => {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, offset);
    });
    gl.bindVertexArray(null);
  }

  setLines(lines: readonly EdgeLine[]): void {
    const data = new Float32Array(lines.length * 6 * FLOATS_PER_VERT);
    let o = 0;
    for (const line of lines) {
      const [cx, cy] = cellCenter(this.grid, line.cell);
      const [ka, kb] = edgeCorners(line.dir);
      const [ax0, ay0] = cornerOffset(ka);
      const [bx0, by0] = cornerOffset(kb);
      const ax = cx + ax0, ay = cy + ay0, bx = cx + bx0, by = cy + by0;
      const len = Math.hypot(bx - ax, by - ay);
      const tx = (bx - ax) / len, ty = (by - ay) / len;
      const c = line.color;
      // Two triangles: (A+, A-, B+), (B+, A-, B-).
      for (const [atB, side] of [[0, 1], [0, -1], [1, 1], [1, 1], [0, -1], [1, -1]]) {
        data[o++] = atB ? bx : ax;
        data[o++] = atB ? by : ay;
        data[o++] = tx;
        data[o++] = ty;
        data[o++] = atB ? 1 : -1;
        data[o++] = side;
        data[o++] = line.width / 2;
        data[o++] = c[0];
        data[o++] = c[1];
        data[o++] = c[2];
        data[o++] = c[3];
      }
    }
    const { gl } = this;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    this.vertCount = lines.length * 6;
  }

  draw(view: [number, number, number, number], zoom: number): void {
    if (this.vertCount === 0) return;
    const { gl } = this;
    gl.useProgram(this.prog);
    gl.uniform4fv(this.u.u_view, view);
    gl.uniform1f(this.u.u_worldPerPx, 1 / zoom);
    gl.uniform1f(this.u.u_minHalfPx, this.minWidthPx / 2);
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES, 0, this.vertCount);
    gl.bindVertexArray(null);
  }
}

/** River lines from per-edge flow (m^3/s): width grows with sqrt(flow), small streams fainter. */
export function riverLines(grid: HexGrid, riverFlow: Float32Array): EdgeLine[] {
  const lines: EdgeLine[] = [];
  for (let e = 0; e < riverFlow.length; e++) {
    const flow = riverFlow[e];
    if (flow <= 0) continue;
    lines.push({
      cell: Math.floor(e / 3),
      dir: e % 3,
      width: Math.min(0.45, 0.03 + 0.01 * Math.sqrt(flow)),
      color: [0.3, 0.62, 0.95, Math.min(1, 0.45 + flow / 200)],
    });
  }
  return lines;
}

/** Political borders: edges between land cells with different owners, at least one owned. */
export function borderLines(grid: HexGrid, land: Uint8Array, owner: Int32Array): EdgeLine[] {
  const lines: EdgeLine[] = [];
  for (let i = 0; i < grid.cellCount; i++) {
    if (!land[i]) continue;
    for (let d = 0; d < 3; d++) {
      const j = grid.neighbors[i * 6 + d];
      if (j < 0 || !land[j] || owner[i] === owner[j]) continue;
      lines.push({ cell: i, dir: d, width: 0.14, color: [0.06, 0.06, 0.08, 0.9] });
    }
  }
  return lines;
}
