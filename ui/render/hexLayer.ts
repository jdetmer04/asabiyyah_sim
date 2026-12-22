import { cornerOffset } from "../../sim/grid";
import { createFloatTexture, createProgram, uniforms, uploadFloatTexture } from "./gl";

export const Palette = { Terrain: 0, Sequential: 1, Diverging: 2, Political: 3, TerrainPolitical: 4 } as const;
export type Palette = (typeof Palette)[keyof typeof Palette];

export interface HexStyle {
  palette: Palette;
  /** Value mapped to the low and high ends of the palette. */
  min: number;
  max: number;
  /** Map log(1 + v) instead of v (min/max are still in raw units). */
  log: boolean;
}

// One hexagon as six triangles fanning from the center. `rim` is 0 at the
// center and 1 at the edges; since it varies linearly across each triangle,
// it equals the normalized distance to the hex edge, which draws grid lines.
const VS = `#version 300 es
layout(location = 0) in vec2 a_offset;
layout(location = 1) in float a_rim;
uniform vec4 u_view;
uniform int u_width;
out float v_rim;
flat out ivec2 v_cell;
void main() {
  int col = gl_InstanceID % u_width;
  int row = gl_InstanceID / u_width;
  vec2 center = vec2(float(col) + ((row & 1) == 1 ? 0.5 : 0.0), float(row) * 0.8660254);
  vec2 world = center + a_offset;
  gl_Position = vec4((world - u_view.xy) * u_view.zw, 0.0, 1.0);
  v_rim = a_rim;
  v_cell = ivec2(col, row);
}`;

const FS = `#version 300 es
precision highp float;
precision highp int;
in float v_rim;
flat in ivec2 v_cell;
uniform sampler2D u_values;
uniform sampler2D u_land;
uniform sampler2D u_elev;
uniform int u_palette;
uniform vec2 u_range;
uniform bool u_log;
uniform float u_gridAlpha;
uniform float u_elevMax;
out vec4 outColor;

vec3 viridis(float t) {
  const vec3 c0 = vec3(0.2777273272234177, 0.005407344544966578, 0.3340998053353061);
  const vec3 c1 = vec3(0.1050930431085774, 1.404613529898575, 1.384590162594685);
  const vec3 c2 = vec3(-0.3308618287255563, 0.214847559468213, 0.09509516302823659);
  const vec3 c3 = vec3(-4.634230498983486, -5.799100973351585, -19.33244095627987);
  const vec3 c4 = vec3(6.228269936347081, 14.17993336680509, 56.69055260068105);
  const vec3 c5 = vec3(4.776384997670288, -13.74514537774601, -65.35303263337234);
  const vec3 c6 = vec3(-5.435455855934631, 4.645852612178535, 26.3124352495832);
  return c0 + t * (c1 + t * (c2 + t * (c3 + t * (c4 + t * (c5 + t * c6)))));
}

vec3 diverging(float t) {
  vec3 lo = vec3(0.70, 0.20, 0.17), mid = vec3(0.93, 0.92, 0.88), hi = vec3(0.16, 0.42, 0.65);
  return t < 0.5 ? mix(lo, mid, t * 2.0) : mix(mid, hi, t * 2.0 - 1.0);
}

vec3 terrain(float t) {
  // Lowland green -> steppe tan -> highland brown -> peak grey-white.
  vec3 a = vec3(0.36, 0.52, 0.30), b = vec3(0.76, 0.70, 0.48);
  vec3 c = vec3(0.55, 0.42, 0.30), d = vec3(0.92, 0.91, 0.89);
  if (t < 0.25) return mix(a, b, t / 0.25);
  if (t < 0.6) return mix(b, c, (t - 0.25) / 0.35);
  return mix(c, d, (t - 0.6) / 0.4);
}

// Polity id -> stable color (follows the polity, never its rank). Golden-ratio
// hue steps keep consecutive ids apart; borders separate equal-looking neighbors.
// A fraction (0.25, 0.5, 0.75) marks a vassal: a paler shade of its overlord's color (ui/polityColor.ts).
vec3 polityColor(float value) {
  float id = floor(value);
  float pale = value - id;
  float h = fract(id * 0.6180339887);
  float l = 0.5 + 0.1 * (mod(id, 3.0) - 1.0);
  vec3 k = clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
  vec3 c = l + 0.42 * (k - 0.5) * (1.0 - abs(2.0 * l - 1.0));
  return pale > 0.0 ? mix(c, vec3(0.95), 0.2 + 0.5 * pale) : c;
}

float elevAt(ivec2 p) {
  ivec2 size = textureSize(u_elev, 0);
  return texelFetch(u_elev, clamp(p, ivec2(0), size - 1), 0).r;
}

// Hillshade, lit from the northwest.
float hillshade() {
  float dx = elevAt(v_cell + ivec2(1, 0)) - elevAt(v_cell - ivec2(1, 0));
  float dy = elevAt(v_cell + ivec2(0, 1)) - elevAt(v_cell - ivec2(0, 1));
  return clamp(1.0 - (dx + dy) * 0.00025, 0.8, 1.15);
}

void main() {
  float land = texelFetch(u_land, v_cell, 0).r;
  vec3 color;
  if (land < 0.5) {
    color = vec3(0.11, 0.21, 0.32);
  } else if (u_palette == 3) {
    float id = texelFetch(u_values, v_cell, 0).r;
    color = id < 0.5 ? vec3(0.22, 0.22, 0.21) : polityColor(id);
  } else if (u_palette == 4) {
    // Terrain + political: polity color laid mostly-opaque over shaded terrain.
    float id = texelFetch(u_values, v_cell, 0).r;
    float shade = hillshade();
    vec3 ground = terrain(clamp(elevAt(v_cell) / u_elevMax, 0.0, 1.0)) * shade;
    color = id < 0.5 ? ground : mix(ground, polityColor(id) * shade, 0.72);
  } else {
    float v = texelFetch(u_values, v_cell, 0).r;
    float lo = u_range.x, hi = u_range.y;
    if (u_log) { v = log(1.0 + max(v, 0.0)); lo = log(1.0 + max(lo, 0.0)); hi = log(1.0 + max(hi, 0.0)); }
    float t = clamp((v - lo) / max(hi - lo, 1e-9), 0.0, 1.0);
    if (u_palette == 0) {
      color = terrain(t) * hillshade();
    } else if (u_palette == 1) {
      color = viridis(t);
    } else {
      color = diverging(t);
    }
  }
  // Hex grid lines, faded in by zoom.
  float edge = 1.0 - smoothstep(1.0 - 2.0 * fwidth(v_rim), 1.0, v_rim);
  color = mix(color * 0.75, color, mix(1.0, edge, u_gridAlpha));
  outColor = vec4(color, 1.0);
}`;

export class HexLayer {
  private readonly prog: WebGLProgram;
  private readonly vao: WebGLVertexArrayObject;
  private readonly u: Record<string, WebGLUniformLocation | null>;
  private readonly values: WebGLTexture;
  private readonly land: WebGLTexture;
  private readonly elev: WebGLTexture;
  /** Highest land elevation, for terrain colors under other palettes */
  private readonly elevMax: number;

  constructor(
    private readonly gl: WebGL2RenderingContext,
    private readonly width: number,
    private readonly height: number,
    landMask: Uint8Array,
    elevation: Float32Array,
  ) {
    this.prog = createProgram(gl, VS, FS);
    this.u = uniforms(gl, this.prog, [
      "u_view", "u_width", "u_values", "u_land", "u_elev", "u_palette", "u_range", "u_log", "u_gridAlpha", "u_elevMax",
    ]);

    const verts: number[] = [];
    for (let k = 0; k < 6; k++) {
      const [ax, ay] = cornerOffset(k);
      const [bx, by] = cornerOffset((k + 1) % 6);
      verts.push(0, 0, 0, ax, ay, 1, bx, by, 1);
    }
    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 12, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 12, 8);
    gl.bindVertexArray(null);

    this.values = createFloatTexture(gl, width, height);
    this.land = createFloatTexture(gl, width, height);
    this.elev = createFloatTexture(gl, width, height);
    uploadFloatTexture(gl, this.land, width, height, Float32Array.from(landMask));
    uploadFloatTexture(gl, this.elev, width, height, elevation);
    let elevMax = 1;
    for (let i = 0; i < elevation.length; i++) if (landMask[i]) elevMax = Math.max(elevMax, elevation[i]);
    this.elevMax = elevMax;
  }

  /** Replaces the land mask (the paint tool's land/sea brush). */
  setLand(landMask: Uint8Array): void {
    uploadFloatTexture(this.gl, this.land, this.width, this.height, Float32Array.from(landMask));
  }

  setValues(values: Float32Array): void {
    uploadFloatTexture(this.gl, this.values, this.width, this.height, values);
  }

  draw(view: [number, number, number, number], style: HexStyle, gridAlpha: number): void {
    const { gl, u } = this;
    gl.useProgram(this.prog);
    gl.uniform4fv(u.u_view, view);
    gl.uniform1i(u.u_width, this.width);
    gl.uniform1i(u.u_palette, style.palette);
    gl.uniform2f(u.u_range, style.min, style.max);
    gl.uniform1i(u.u_log, style.log ? 1 : 0);
    gl.uniform1f(u.u_gridAlpha, gridAlpha);
    gl.uniform1f(u.u_elevMax, this.elevMax);
    const bind = (unit: number, tex: WebGLTexture, name: string) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(u[name], unit);
    };
    bind(0, this.values, "u_values");
    bind(1, this.land, "u_land");
    bind(2, this.elev, "u_elev");
    gl.bindVertexArray(this.vao);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 18, this.width * this.height);
    gl.bindVertexArray(null);
  }
}
