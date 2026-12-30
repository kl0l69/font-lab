export type RGB = { r: number; g: number; b: number };
export type HSL = { h: number; s: number; l: number };

export type HarmonyMode = 'analogous' | 'complement' | 'triad' | 'tetrad' | 'split' | 'mono';

export const HARMONY_LABELS: Record<HarmonyMode, string> = {
  analogous: 'متجاورة',
  complement: 'متضادّة',
  triad: 'ثلاثية',
  tetrad: 'رباعية',
  split: 'متضادّة منقسمة',
  mono: 'لون واحد',
};

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function normalizeHex(input: string): string {
  let hex = (input || '').trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(hex)) hex = hex.split('').map((c) => c + c).join('');
  if (!/^[0-9a-f]{6}$/i.test(hex)) return '#000000';
  return '#' + hex.toLowerCase();
}

export function hexToRgb(hex: string): RGB {
  const h = normalizeHex(hex).slice(1);
  return {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16),
  };
}

export function rgbToHex({ r, g, b }: RGB): string {
  const to = (v: number) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0');
  return '#' + to(r) + to(g) + to(b);
}

export function rgbToHsl({ r, g, b }: RGB): HSL {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  return { h, s, l };
}

export function hslToRgb({ h, s, l }: HSL): RGB {
  const hh = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hh < 60) [r, g, b] = [c, x, 0];
  else if (hh < 120) [r, g, b] = [x, c, 0];
  else if (hh < 180) [r, g, b] = [0, c, x];
  else if (hh < 240) [r, g, b] = [0, x, c];
  else if (hh < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
}

export const hexToHsl = (hex: string): HSL => rgbToHsl(hexToRgb(hex));
export const hslToHex = (hsl: HSL): string => rgbToHex(hslToRgb(hsl));

export function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const ch = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
}

export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

export interface WcagVerdict {
  ratio: number;
  aaNormal: boolean;
  aaLarge: boolean;
  aaaNormal: boolean;
  aaaLarge: boolean;
  label: string;
}

export function wcag(a: string, b: string): WcagVerdict {
  const ratio = contrastRatio(a, b);
  const aaNormal = ratio >= 4.5;
  const aaLarge = ratio >= 3;
  const aaaNormal = ratio >= 7;
  const aaaLarge = ratio >= 4.5;
  let label = 'ضعيف';
  if (aaaNormal) label = 'AAA';
  else if (aaNormal) label = 'AA';
  else if (aaLarge) label = 'AA كبير';
  return { ratio, aaNormal, aaLarge, aaaNormal, aaaLarge, label };
}

export function isLight(hex: string): boolean {
  return relativeLuminance(hex) > 0.5;
}

export function readableInk(bg: string): string {
  return isLight(bg) ? '#17160f' : '#fbf9f4';
}

/** توليد لوحة ألوان من لون أساس بنظرية ألوان مختارة. */
export function buildPalette(base: string, mode: HarmonyMode, count = 5): string[] {
  const { h, s, l } = hexToHsl(base);
  const sat = clamp(s < 0.12 ? 0.42 : s, 0.28, 0.9);
  const hues: number[] = [];

  switch (mode) {
    case 'mono':
      for (let i = 0; i < count; i++) hues.push(h);
      break;
    case 'analogous':
      for (let i = 0; i < count; i++) hues.push(h + (i - Math.floor(count / 2)) * 26);
      break;
    case 'complement':
      for (let i = 0; i < count; i++) hues.push(i % 2 === 0 ? h : h + 180);
      break;
    case 'triad':
      for (let i = 0; i < count; i++) hues.push(h + (i % 3) * 120);
      break;
    case 'tetrad':
      for (let i = 0; i < count; i++) hues.push(h + (i % 4) * 90);
      break;
    case 'split':
    default:
      for (let i = 0; i < count; i++) hues.push(h + [0, 150, 210, 30, 330][i % 5]);
      break;
  }

  const lightRamp = [0.95, 0.78, 0.6, 0.42, 0.26, 0.18];
  return hues.slice(0, count).map((hue, i) => {
    const light = clamp(lightRamp[i % lightRamp.length] + (l - 0.5) * 0.22, 0.1, 0.96);
    const sat2 = clamp(sat * (i === 0 ? 0.55 : 1), 0.16, 0.95);
    return hslToHex({ h: hue, s: sat2, l: light });
  });
}

/** سلّم ظلال من ٩ درجات للون واحد — للواجهات. */
export function buildShades(base: string, steps = 9): string[] {
  const { h, s } = hexToHsl(base);
  const out: string[] = [];
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    out.push(
      hslToHex({
        h,
        s: clamp(s * (1 - t * 0.35), 0.08, 0.95),
        l: clamp(0.96 - t * 0.8, 0.08, 0.97),
      }),
    );
  }
  return out;
}

export function randomBase(): string {
  return hslToHex({ h: Math.random() * 360, s: 0.5 + Math.random() * 0.3, l: 0.42 + Math.random() * 0.16 });
}

export function gradientFrom(colors: string[], angle = 135): string {
  const stops = colors.join(', ');
  return `linear-gradient(${angle}deg, ${stops})`;
}

/** استخراج لوحة من صورة: تصغير الصورة ثم k-means على البكسلات. */
export async function paletteFromImage(file: File, count = 5): Promise<string[]> {
  const bitmap = await createImageBitmap(file);
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return [];
  ctx.drawImage(bitmap, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);

  const pixels: RGB[] = [];
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 128) continue;
    pixels.push({ r: data[i], g: data[i + 1], b: data[i + 2] });
  }
  if (!pixels.length) return [];

  let centers: RGB[] = [];
  for (let i = 0; i < count; i++) {
    const p = pixels[Math.floor((i + 0.5) * (pixels.length / count)) % pixels.length];
    centers.push({ ...p });
  }

  for (let iter = 0; iter < 12; iter++) {
    const buckets: RGB[][] = centers.map(() => []);
    for (const p of pixels) {
      let best = 0;
      let bestD = Infinity;
      for (let c = 0; c < centers.length; c++) {
        const dr = p.r - centers[c].r;
        const dg = p.g - centers[c].g;
        const db = p.b - centers[c].b;
        const d = dr * dr + dg * dg + db * db;
        if (d < bestD) {
          bestD = d;
          best = c;
        }
      }
      buckets[best].push(p);
    }
    centers = centers.map((old, i) => {
      const bucket = buckets[i];
      if (!bucket.length) return old;
      const sum = bucket.reduce((acc, p) => ({ r: acc.r + p.r, g: acc.g + p.g, b: acc.b + p.b }), {
        r: 0,
        g: 0,
        b: 0,
      });
      return { r: sum.r / bucket.length, g: sum.g / bucket.length, b: sum.b / bucket.length };
    });
  }

  return centers
    .map((c) => rgbToHex(c))
    .sort((a, b) => relativeLuminance(b) - relativeLuminance(a));
}
