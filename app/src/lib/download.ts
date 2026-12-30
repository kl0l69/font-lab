import type { FontItem } from './types';
import { downloadFile } from './util';

export interface LicenseInfo {
  /** اسم الترخيص كما يُعرض */
  label: string;
  /** مسموح نسلّم ملف الخط من هنا */
  allowsFile: boolean;
  /** ملاحظة قصيرة تظهر جنب زر التنزيل */
  note: string;
  /** صفحة الخط عند المزوّد */
  pageUrl?: string;
}

export function licenseInfo(item: FontItem): LicenseInfo {
  if (item.custom) {
    return { label: 'خطك', allowsFile: true, note: 'الملف على جهازك أصلًا — تقدر تنزّله من الحقيبة.' };
  }
  if (item.mine) {
    return {
      label: 'من مجموعة خطوطك',
      allowsFile: false,
      note: 'خط من ملفاتك الخاصة — مش من مكتبة التراخيص المفتوحة، فمفيش تنزيل عام منه.',
    };
  }
  if (item.license === 'itf') {
    return {
      label: 'ITF Free Font License',
      allowsFile: false,
      note: 'الترخيص بيمنع توزيع ملف الخط من موقع تاني، فالتنزيل من Fontshare نفسها.',
      pageUrl: `https://www.fontshare.com/fonts/${item.slug || ''}`,
    };
  }
  return {
    label: item.licenseName || (item.source === 'google' ? 'SIL OFL / Apache 2.0' : 'SIL OFL 1.1'),
    allowsFile: true,
    note: 'مفتوح المصدر — مسموح تستخدمه وتعيد توزيعه مع نص الترخيص.',
    pageUrl: item.licenseFile ? `${(import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL || './'}${item.licenseFile}` : undefined,
  };
}

interface FaceBlock {
  weight: number;
  url: string;
  range: string;
}

function parseFaces(css: string): FaceBlock[] {
  const faces: FaceBlock[] = [];
  const blocks = css.match(/@font-face\s*{[^}]*}/g) || [];
  for (const block of blocks) {
    const weight = Number((block.match(/font-weight:\s*(\d+)/) || [])[1] || 400);
    const src = block.match(/src:[^;]*;/)?.[0] || '';
    const woff2 = src.match(/url\((['"]?)([^'")]+\.woff2)\1\)/);
    if (!woff2) continue;
    const range = (block.match(/unicode-range:\s*([^;]+);/) || [])[1] || '';
    faces.push({ weight, url: woff2[2], range });
  }
  return faces;
}

const cssCache = new Map<string, Promise<string>>();

async function fetchCss(url: string): Promise<string> {
  const cached = cssCache.get(url);
  if (cached) return cached;
  const promise = fetch(url).then((res) => {
    if (!res.ok) throw new Error(`css ${res.status}`);
    return res.text();
  });
  cssCache.set(url, promise);
  return promise;
}

function absolute(url: string): string {
  return url.startsWith('//') ? `https:${url}` : url;
}

function safeName(name: string): string {
  return name.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, '-');
}

export interface DownloadResult {
  ok: boolean;
  message: string;
}

/** ينزّل ملف الخط (woff2) للوزن المطلوب، لو الترخيص بيسمح. */
export async function downloadFontFile(item: FontItem, weight: number): Promise<DownloadResult> {
  const license = licenseInfo(item);
  if (!license.allowsFile) {
    return { ok: false, message: `مش مسموح تنزيل ملف ${item.name} من هنا — ${license.note}` };
  }

  try {
    let url = '';
    let subset = '';

    if (item.source === 'google') {
      const family = (item.googleFamily || item.family).replace(/ /g, '+');
      const css = await fetchCss(`https://fonts.googleapis.com/css2?family=${family}:wght@${weight}&display=swap`);
      const faces = parseFaces(css);
      if (!faces.length) return { ok: false, message: 'مش لاقي ملف الخط عند المزوّد' };
      const byWeight = faces.filter((f) => f.weight === weight);
      const pool = byWeight.length ? byWeight : faces;
      const wantsArabic = item.script === 'arabic';
      const preferred = wantsArabic
        ? pool.find((f) => /U\+06/i.test(f.range)) || pool.find((f) => /U\+0[6-9]/i.test(f.range)) || pool[0]
        : pool.find((f) => /U\+0000-00FF/i.test(f.range)) || pool[0];
      url = preferred.url;
      subset = /U\+06/i.test(preferred.range) ? 'arabic' : /U\+0000-00FF/i.test(preferred.range) ? 'latin' : '';
    } else if (item.source === 'hosted') {
      const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL || './';
      const file = (item.hosted || []).find((f) => f.weight === weight) || item.hosted?.[0];
      if (!file) return { ok: false, message: 'مفيش ملف للوزن ده' };
      url = `${base}${file.file}`.replace(/([^:]\/)\/{2,}/g, '$1');
      subset = 'arabic';
    } else if (item.source === 'fontshare') {
      const css = await fetchCss(`https://api.fontshare.com/v2/css?f[]=${item.slug}@${weight}&display=swap`);
      const faces = parseFaces(css);
      if (!faces.length) return { ok: false, message: 'مش لاقي ملف الخط عند المزوّد' };
      url = faces[0].url;
    } else {
      return { ok: false, message: 'الخط ده من ملفاتك — نزّله من قسم الحقيبة' };
    }

    const response = await fetch(absolute(url));
    if (!response.ok) return { ok: false, message: `التحميل فشل (${response.status})` };
    const blob = await response.blob();
    const name = `${safeName(item.name)}-${weight}${subset ? `-${subset}` : ''}.woff2`;
    downloadFile(name, blob, 'font/woff2');
    return { ok: true, message: `اتنزّل ${name}` };
  } catch {
    return { ok: false, message: 'المتصفح منع التحميل من مصدر الخط — جرّب تاني أو نزّله من صفحة المزوّد' };
  }
}

export function providerPage(item: FontItem): string {
  if (item.custom) return '';
  if (item.source === 'google') return `https://fonts.google.com/specimen/${(item.googleFamily || item.family).replace(/ /g, '+')}`;
  return `https://www.fontshare.com/fonts/${item.slug || ''}`;
}
