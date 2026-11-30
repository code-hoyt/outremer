/** Multiply every `Npx` size in a canvas font string. */
export function scaleFont(font: string, scale: number): string {
  return font.replace(/(\d+(?:\.\d+)?)px\b/g, (_m, n) => `${Math.max(1, Math.round(Number(n) * scale))}px`);
}
