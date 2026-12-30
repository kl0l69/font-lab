import type { CustomFont, Family } from './types';
import { getFontFile } from './idb';

const loadedLinks = new Map<string, Promise<void>>();
const customLoaded = new Set<string>();

export function nearest(weights: number[], want: number): number {
  if (!weights.length) return 400;
  return weights.reduce((a, b) => (Math.abs(b - want) < Math.abs(a - want) ? b : a), weights[0]);
}

export function cssUrl(fam: Family, weights: number[]): string {
  const ws = [...new Set(weights)].sort((a, b) => a - b);
  if (fam.source === 'fontshare') {
    return `https://api.fontshare.com/v2/css?f[]=${fam.fontshareSlug}@${ws.join(',')}&display=swap`;
  }
  const g = (fam.googleFamily || fam.family).replace(/ /g, '+');
  return `https://fonts.googleapis.com/css2?family=${g}:wght@${ws.join(';')}&display=swap`;
}

/** يحمّل ورقة أنماط العائلة عند أول حاجة لها، ويرجّع نفس الوعد بعد كده. */
const hostedStyle = new Set<string>();

/** يحقن @font-face للخطوط المستضافة مع الموقع (ملفات محلية). */
function ensureHosted(fam: Family): Promise<void> {
  if (hostedStyle.has(fam.id)) return Promise.resolve();
  hostedStyle.add(fam.id);
  const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL || './';
  const faces = (fam.hosted || [])
    .map((f) => {
      const url = `${base}${f.file}`.replace(/([^:]\/)\/{2,}/g, '$1');
      return `@font-face{font-family:"${fam.family}";src:url("${url}") format("woff2");font-weight:${f.weight};font-style:normal;font-display:swap;}`;
    })
    .join('\n');
  const style = document.createElement('style');
  style.dataset.flHosted = fam.id;
  style.textContent = faces;
  document.head.appendChild(style);
  const last = fam.hosted?.[fam.hosted.length - 1]?.weight ?? 400;
  return Promise.resolve()
    .then(() => document.fonts?.load(`${last} 32px "${fam.family}"`))
    .then(() => undefined)
    .catch(() => undefined);
}

export function ensureFamily(fam: Family, weights: number[]): Promise<void> {
  if (fam.source === 'local') return Promise.resolve();
  if (fam.source === 'hosted') return ensureHosted(fam);
  const ws = [...new Set(weights)].sort((a, b) => a - b);
  const key = `${fam.id}@${ws.join(',')}`;
  const cached = loadedLinks.get(key);
  if (cached) return cached;

  const promise = new Promise<void>((resolve) => {
    const existing = document.querySelector<HTMLLinkElement>(`link[data-fl-key="${key}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => resolve(), { once: true });
      return;
    }
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = cssUrl(fam, ws);
    link.dataset.flKey = key;
    link.addEventListener('load', () => resolve(), { once: true });
    link.addEventListener('error', () => resolve(), { once: true });
    document.head.appendChild(link);
  }).then(async () => {
    try {
      if (document.fonts?.load) {
        await document.fonts.load(`${ws[ws.length - 1]} 32px "${fam.family}"`);
      }
    } catch {
      /* الخط مش موجود — المتصفح هيستخدم البديل */
    }
  });

  loadedLinks.set(key, promise);
  return promise;
}

/** يسجّل خط المستخدم في المتصفح من الملف المحفوظ في IndexedDB. */
export async function ensureCustomFont(font: Pick<CustomFont, 'id' | 'family' | 'weight'>): Promise<void> {
  if (customLoaded.has(font.id)) return;
  customLoaded.add(font.id);
  const data = await getFontFile(font.id);
  if (!data) return;
  try {
    const face = new FontFace(font.family, data, {
      weight: String(font.weight || 400),
      style: 'normal',
      display: 'swap',
    });
    await face.load();
    document.fonts.add(face);
  } catch {
    customLoaded.delete(font.id);
  }
}

export function forgetCustomFont(id: string): void {
  customLoaded.delete(id);
}

export function cssSnippet(fam: Family, weight: number): string {
  const ws = fam.weights.length > 1 ? [nearest(fam.weights, 400), nearest(fam.weights, 700)] : [fam.weights[0]];
  const url = cssUrl(fam, ws);
  return fam.source === 'fontshare' ? `@import url("${url}");` : `<link rel="stylesheet" href="${url}">`;
}

export function customSnippet(font: CustomFont, url = 'font.woff2'): string {
  return `@font-face{\n  font-family: "${font.name}";\n  src: url("${url}") format("${font.format}");\n  font-weight: ${font.weight};\n  font-display: swap;\n}`;
}
