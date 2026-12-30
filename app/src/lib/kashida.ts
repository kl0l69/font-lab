/**
 * كشيدة عربية — تمديد السطور بالتطويل (U+0640) حتى تتساوى أطوالها.
 *
 * الكشيدة تُدخَل فقط في موضع شرعي: بين حرفين متصلين، ولا بعد حرف لا يتصل بما بعده،
 * ولا داخل رابطة لام-ألف، ولا بعد تشكيل.
 */

const TATWEEL = '\u0640';

/** حروف عربية أساسية (بدون التشكيل) */
const ARABIC_LETTER = /[\u0621-\u063A\u0641-\u064A\u066E-\u06D3\u06FA-\u06FF]/;
/** علامات تشكيل وتطويل تُلحق بالحرف */
const MARK = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/;

/** حروف لا تتصل بما بعدها */
const NON_FORWARD = new Set(['ا', 'أ', 'إ', 'آ', 'د', 'ذ', 'ر', 'ز', 'و', 'ؤ', 'ة', 'ى', 'ء']);
const ALEFS = new Set(['ا', 'أ', 'إ', 'آ']);

export interface Cluster {
  start: number;
  end: number;
  base: string;
}

export function isArabicLetter(ch: string): boolean {
  return ARABIC_LETTER.test(ch);
}

/** يقسّم النص إلى عناقيد: حرف + التشكيل اللي بعده. */
export function clusters(text: string): Cluster[] {
  const out: Cluster[] = [];
  for (let i = 0; i < text.length; ) {
    if (!ARABIC_LETTER.test(text[i])) {
      i++;
      continue;
    }
    let j = i + 1;
    while (j < text.length && MARK.test(text[j])) j++;
    out.push({ start: i, end: j, base: text[i] });
    i = j;
  }
  return out;
}

/** مواضع الكشيدة الشرعية: كل موضع هو فهرس في النص تُدرَج قبله الكشيدة. */
export function kashidaGaps(text: string): number[] {
  const list = clusters(text);
  const gaps: number[] = [];
  for (let k = 0; k < list.length - 1; k++) {
    const a = list[k];
    const b = list[k + 1];
    if (b.start !== a.end) continue; // بينهم مسافة أو ترقيم
    if (NON_FORWARD.has(a.base)) continue; // الحرف ده مش بيتصل باللي بعده
    if (a.base === 'ل' && ALEFS.has(b.base)) continue; // لام-ألف رابطة
    gaps.push(b.start);
  }
  return gaps;
}

/** يدرج الكشائد حسب العدّاد لكل موضع. */
export function applyCounts(text: string, gaps: number[], counts: number[]): string {
  let out = '';
  let last = 0;
  for (let i = 0; i < gaps.length; i++) {
    const at = gaps[i];
    out += text.slice(last, at);
    if (counts[i] > 0) out += TATWEEL.repeat(counts[i]);
    last = at;
  }
  out += text.slice(last);
  return out;
}

export type Measure = (text: string) => number;

export interface LineResult {
  text: string;
  width: number;
  target: number;
  kashidas: number;
  gaps: number;
}

export interface KashidaOptions {
  /** أقصى كشائد في الموضع الواحد */
  maxPerGap: number;
  /** يمدد السطر الأخير كذلك */
  justifyLast: boolean;
  /** يوزّع الكشائد من نص السطر للطرفين */
  preferMiddle: boolean;
  /** عرض السطر المستهدف بالبكسل */
  target: number;
}

/** توزيع الكشائد على سطر واحد حتى يقرب من العرض المستهدف. */
export function justifyLine(line: string, measure: Measure, opts: KashidaOptions): LineResult {
  const gaps = kashidaGaps(line);
  const baseWidth = measure(line);
  if (!gaps.length || baseWidth >= opts.target) {
    return { text: line, width: baseWidth, target: opts.target, kashidas: 0, gaps: gaps.length };
  }

  const counts = new Array(gaps.length).fill(0) as number[];
  const order = gaps.map((_, i) => i);
  if (opts.preferMiddle) {
    const mid = (gaps.length - 1) / 2;
    order.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
  }

  let bestText = line;
  let bestWidth = baseWidth;
  const limit = gaps.length * opts.maxPerGap + 4;

  for (let step = 0; step < limit; step++) {
    let bestCandidate: { index: number; width: number; text: string } | null = null;
    for (const index of order) {
      if (counts[index] >= opts.maxPerGap) continue;
      const trial = counts.slice();
      trial[index] += 1;
      const text = applyCounts(line, gaps, trial);
      const width = measure(text);
      const score = Math.abs(width - opts.target);
      if (!bestCandidate || score < Math.abs(bestCandidate.width - opts.target)) {
        bestCandidate = { index, width, text };
      }
    }
    if (!bestCandidate) break;
    if (Math.abs(bestCandidate.width - opts.target) >= Math.abs(bestWidth - opts.target)) break;
    counts[bestCandidate.index] += 1;
    bestText = bestCandidate.text;
    bestWidth = bestCandidate.width;
    if (Math.abs(bestWidth - opts.target) < 0.6) break;
  }

  return {
    text: bestText,
    width: bestWidth,
    target: opts.target,
    kashidas: counts.reduce((a, b) => a + b, 0),
    gaps: gaps.length,
  };
}

/** لف النص على سطور بعرض محدد (كلمة بكلمة). */
export function wrapByWidth(text: string, measure: Measure, width: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split(/\r?\n/)) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (!words.length) {
      lines.push('');
      continue;
    }
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (!current || measure(candidate) <= width) {
        current = candidate;
      } else {
        lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

/** لف النص بعدد حروف تقريبي لكل سطر، مع احترام حدود الكلمات. */
export function wrapByChars(text: string, chars: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split(/\r?\n/)) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (!words.length) {
      lines.push('');
      continue;
    }
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (!current || candidate.length <= chars) {
        current = candidate;
      } else {
        lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

export interface KashidaResult {
  lines: LineResult[];
  text: string;
  totalKashidas: number;
  minWidth: number;
  maxWidth: number;
  target: number;
}

/** يبني النتيجة كاملة من نص خام + قياس + إعدادات. */
export function runKashida(
  text: string,
  measure: Measure,
  opts: KashidaOptions,
  wrap: (t: string) => string[],
): KashidaResult {
  const rawLines = wrap(text).filter((l) => l.length > 0);
  if (!rawLines.length) {
    return { lines: [], text: '', totalKashidas: 0, minWidth: 0, maxWidth: 0, target: opts.target };
  }
  const lastIndex = rawLines.length - 1;
  const lines = rawLines.map((line, i) => {
    if (i === lastIndex && !opts.justifyLast) {
      return { text: line, width: measure(line), target: opts.target, kashidas: 0, gaps: kashidaGaps(line).length };
    }
    return justifyLine(line, measure, opts);
  });
  const widths = lines.map((l) => l.width);
  return {
    lines,
    text: lines.map((l) => l.text).join('\n'),
    totalKashidas: lines.reduce((a, l) => a + l.kashidas, 0),
    minWidth: Math.min(...widths),
    maxWidth: Math.max(...widths),
    target: opts.target,
  };
}

/** هل النص فيه أي مواضع كشيدة أصلًا؟ */
export function hasKashidaPositions(text: string): boolean {
  return kashidaGaps(text).length > 0;
}
