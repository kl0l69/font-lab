/**
 * قراءة بسيطة لجدول name و OS/2 داخل ملفات sfnt الخام (TTF/OTF).
 * ملفات WOFF/WOFF2 مضغوطة، فما ينفعش نقراها هنا؛ في الحالة دي بنعتمد على اسم الملف.
 */
export interface ParsedFont {
  family?: string;
  subfamily?: string;
  weight?: number;
  hasArabic?: boolean;
}

const tagAt = (view: DataView, offset: number) =>
  String.fromCharCode(
    view.getUint8(offset),
    view.getUint8(offset + 1),
    view.getUint8(offset + 2),
    view.getUint8(offset + 3),
  );

function decodeName(view: DataView, offset: number, length: number, platformID: number): string {
  if (platformID === 3 || platformID === 0) {
    let out = '';
    for (let i = 0; i + 1 < length; i += 2) out += String.fromCharCode(view.getUint16(offset + i));
    return out.replace(/\u0000/g, '').trim();
  }
  let out = '';
  for (let i = 0; i < length; i++) out += String.fromCharCode(view.getUint8(offset + i));
  return out.trim();
}

function weightFromName(subfamily: string): number {
  const s = subfamily.toLowerCase();
  if (s.includes('thin') || s.includes('hairline')) return 100;
  if (s.includes('extralight') || s.includes('ultra light')) return 200;
  if (s.includes('light')) return 300;
  if (s.includes('medium')) return 500;
  if (s.includes('semibold') || s.includes('demibold')) return 600;
  if (s.includes('extrabold') || s.includes('ultra bold')) return 800;
  if (s.includes('black') || s.includes('heavy')) return 900;
  if (s.includes('bold')) return 700;
  return 400;
}

export function parseFontFile(buffer: ArrayBuffer): ParsedFont {
  const result: ParsedFont = {};
  try {
    const view = new DataView(buffer);
    const version = view.getUint32(0);
    const isSfnt = version === 0x00010000 || version === 0x4f54544f || version === 0x74727565;
    if (!isSfnt) return result;

    const numTables = view.getUint16(4);
    const tables = new Map<string, { offset: number; length: number }>();
    for (let i = 0; i < numTables; i++) {
      const rec = 12 + i * 16;
      if (rec + 16 > view.byteLength) break;
      tables.set(tagAt(view, rec), {
        offset: view.getUint32(rec + 8),
        length: view.getUint32(rec + 12),
      });
    }

    const nameTable = tables.get('name');
    if (nameTable) {
      const base = nameTable.offset;
      const count = view.getUint16(base + 2);
      const stringOffset = view.getUint16(base + 4);
      const records: { id: number; platform: number; value: string }[] = [];
      for (let i = 0; i < count; i++) {
        const rec = base + 6 + i * 12;
        const platform = view.getUint16(rec);
        const nameId = view.getUint16(rec + 6);
        const length = view.getUint16(rec + 8);
        const offset = view.getUint16(rec + 10);
        if (![1, 2, 4, 6, 16, 17].includes(nameId)) continue;
        const value = decodeName(view, base + stringOffset + offset, length, platform);
        if (value) records.push({ id: nameId, platform, value });
      }
      const pick = (id: number) => {
        const win = records.find((r) => r.id === id && r.platform === 3);
        return win?.value || records.find((r) => r.id === id)?.value;
      };
      result.family = pick(16) || pick(1);
      result.subfamily = pick(17) || pick(2);
    }

    const os2 = tables.get('OS/2');
    if (os2 && os2.offset + 6 <= view.byteLength) {
      const w = view.getUint16(os2.offset + 4);
      if (w >= 100 && w <= 1000) result.weight = w;
    }
    if (!result.weight && result.subfamily) result.weight = weightFromName(result.subfamily);

    const cmap = tables.get('cmap');
    if (cmap) {
      const base = cmap.offset;
      const count = view.getUint16(base + 2);
      for (let i = 0; i < count; i++) {
        const rec = base + 4 + i * 8;
        const sub = base + view.getUint32(rec + 4);
        const format = view.getUint16(sub);
        if (format === 4) {
          const segX2 = view.getUint16(sub + 6);
          const ends = sub + 14;
          const starts = ends + segX2 + 2;
          for (let s = 0; s < segX2; s += 2) {
            const end = view.getUint16(ends + s);
            const start = view.getUint16(starts + s);
            if (start <= 0x0645 && end >= 0x0645) {
              result.hasArabic = true;
              break;
            }
          }
          break;
        }
      }
    }
  } catch {
    /* ملف غير متوقع — نرجع اللي اتقرأ */
  }
  return result;
}

export function guessFormat(fileName: string): string {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  if (ext === 'woff2') return 'woff2';
  if (ext === 'woff') return 'woff';
  if (ext === 'otf') return 'opentype';
  if (ext === 'ttf') return 'truetype';
  return 'truetype';
}

export function nameFromFile(fileName: string): string {
  return fileName
    .replace(/\.(woff2?|ttf|otf)$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
