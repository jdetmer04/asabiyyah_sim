/** 2D camera over world space (hex-width units, y down). */
export class Camera {
  /** World point at the center of the viewport. */
  cx = 0;
  cy = 0;
  /** CSS pixels per world unit. */
  zoom = 10;
  minZoom = 1;
  maxZoom = 200;

  /** Viewport size in CSS pixels. */
  width = 1;
  height = 1;

  screenToWorld(sx: number, sy: number): [number, number] {
    return [this.cx + (sx - this.width / 2) / this.zoom, this.cy + (sy - this.height / 2) / this.zoom];
  }

  panBy(dsx: number, dsy: number): void {
    this.cx -= dsx / this.zoom;
    this.cy -= dsy / this.zoom;
  }

  /** Zoom by `factor`, keeping the world point under (sx, sy) fixed. */
  zoomAt(sx: number, sy: number, factor: number): void {
    const [wx, wy] = this.screenToWorld(sx, sy);
    this.zoom = Math.min(this.maxZoom, Math.max(this.minZoom, this.zoom * factor));
    this.cx = wx - (sx - this.width / 2) / this.zoom;
    this.cy = wy - (sy - this.height / 2) / this.zoom;
  }

  fit(x0: number, y0: number, x1: number, y1: number, marginPx = 16): void {
    this.cx = (x0 + x1) / 2;
    this.cy = (y0 + y1) / 2;
    const zx = (this.width - 2 * marginPx) / (x1 - x0);
    const zy = (this.height - 2 * marginPx) / (y1 - y0);
    this.zoom = Math.max(0.01, Math.min(zx, zy));
    this.minZoom = this.zoom * 0.5;
  }

  /** Uniform vec4 mapping world -> clip: clip = (world - c) * s, with y flipped. */
  viewUniform(): [number, number, number, number] {
    return [this.cx, this.cy, (2 * this.zoom) / this.width, (-2 * this.zoom) / this.height];
  }
}
