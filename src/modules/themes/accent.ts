type Rgb = [number, number, number];

const toRgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const toHex = (rgb: Rgb): string => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(toRgb(a)), luminance(toRgb(b))];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Schiarisce o scurisce il colore finché è leggibile (WCAG AA) sullo sfondo. */
function readableOn(hex: string, background: string): string {
  const target = luminance(toRgb(background)) > 0.5 ? 0 : 255;
  const rgb = toRgb(hex);
  for (let mix = 0; mix < 1; mix += 0.05) {
    const candidate = toHex(rgb.map((v) => v + (target - v) * mix) as Rgb);
    if (contrast(candidate, background) >= 4.5) return candidate;
  }
  return toHex([target, target, target]);
}

/** Sfondi --tint del sito: il caso peggiore su cui compare l'accento. */
export const accentVariants = (hex: string) => ({
  light: readableOn(hex, '#f5f4fa'),
  dark: readableOn(hex, '#2c2d3e'),
});

export const ACCENT_PRESETS = [
  { name: 'Terminale', value: '#137053' },
  { name: 'Mattone', value: '#b24c2b' },
  { name: 'Oceano', value: '#1f62b5' },
  { name: 'Magenta', value: '#a5327f' },
];
