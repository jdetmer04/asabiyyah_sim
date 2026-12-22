/**
 * Polity id -> CSS color, matching polityColor() in the hex shader
 * (render/hexLayer.ts) so swatches in the event log match the map.
 * A vassal takes a shade of its overlord's color: vassalShade() encodes it
 * as the overlord's id plus 0.25, 0.5 or 0.75, which is what the map draws.
 */
export function polityColor(value: number): string {
  const id = Math.floor(value);
  const pale = value - id;
  const h = (id * 0.6180339887) % 1;
  const l = 0.5 + 0.1 * ((id % 3) - 1);
  const rgb = [0, 4, 2].map((o) => {
    const k = Math.min(1, Math.max(0, Math.abs(((h * 6 + o) % 6) - 3) - 1));
    const c = l + 0.42 * (k - 0.5) * (1 - Math.abs(2 * l - 1));
    return pale ? c + (0.95 - c) * (0.2 + 0.5 * pale) : c;
  });
  return `rgb(${rgb.map((c) => Math.round(Math.min(1, Math.max(0, c)) * 255)).join(",")})`;
}

/** The color value of vassal `id` under `overlord`. */
export const vassalShade = (overlord: number, id: number): number => overlord + 0.25 * (1 + (id % 3));
