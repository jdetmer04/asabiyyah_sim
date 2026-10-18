/**
 * Polity id -> CSS color, matching polityColor() in the hex shader
 * (render/hexLayer.ts) so swatches in the event log match the map.
 */
export function polityColor(id: number): string {
  const h = (id * 0.6180339887) % 1;
  const l = 0.5 + 0.1 * ((id % 3) - 1);
  const rgb = [0, 4, 2].map((o) => {
    const k = Math.min(1, Math.max(0, Math.abs(((h * 6 + o) % 6) - 3) - 1));
    return l + 0.42 * (k - 0.5) * (1 - Math.abs(2 * l - 1));
  });
  return `rgb(${rgb.map((c) => Math.round(Math.min(1, Math.max(0, c)) * 255)).join(",")})`;
}
