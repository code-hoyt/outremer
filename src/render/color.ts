// Color strings used by the battle paint (hex and rgb/rgba) as straight RGBA in 0..1.
// The WebGL shader premultiplies at draw time.

export type RGBA = [number, number, number, number];

export function parseColor(input: string): RGBA {
  const s = input.trim();
  if (s[0] === '#') {
    let h = s.slice(1);
    if (h.length === 3 || h.length === 4) h = h.split('').map((c) => c + c).join('');
    const n = Number.parseInt(h, 16);
    if (h.length === 6 && Number.isFinite(n)) return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, 1];
    if (h.length === 8 && Number.isFinite(n)) return [((n >> 24) & 255) / 255, ((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }
  const m = s.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/i);
  if (m) return [Number(m[1]) / 255, Number(m[2]) / 255, Number(m[3]) / 255, m[4] == null ? 1 : Number(m[4])];
  return [1, 1, 1, 1];
}
