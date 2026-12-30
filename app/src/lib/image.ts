import type { Palette } from './types';
import { downloadFile } from './util';

const PAPER = '#fbf9f4';
const INK = '#17160f';
const MUTED = '#8e877a';
const ACCENT = '#c2402a';

const DPR = 2;

function makeCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');
  ctx.scale(DPR, DPR);
  return { canvas, ctx };
}

function toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('blob'))), 'image/png');
  });
}

const UI_FONT = '"IBM Plex Sans Arabic", system-ui, sans-serif';
const META_FONT = '"Space Grotesk", ui-monospace, monospace';

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function readableInk(bg: string): string {
  const hex = bg.replace('#', '');
  const r = parseInt(hex.slice(0, 2), 16) / 255;
  const g = parseInt(hex.slice(2, 4), 16) / 255;
  const b = parseInt(hex.slice(4, 6), 16) / 255;
  const lin = (v: number) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  const l = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return l > 0.5 ? '#17160f' : '#fbf9f4';
}

/** لوحة الألوان كصورة PNG جاهزة للمشاركة. */
export async function exportPaletteImage(palette: Palette): Promise<void> {
  const width = 1200;
  const height = 660;
  const { canvas, ctx } = makeCanvas(width, height);

  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, width, height);

  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = ACCENT;
  ctx.font = `600 15px ${META_FONT}`;
  ctx.fillText('حقيبة المصمم · لوحة ألوان', width - 48, 58);

  ctx.fillStyle = INK;
  ctx.font = `700 40px ${UI_FONT}`;
  ctx.fillText(palette.name || 'لوحة ألوان', width - 48, 112);

  const count = palette.colors.length;
  const gap = 14;
  const margin = 48;
  const swatchW = (width - margin * 2 - gap * (count - 1)) / count;
  const top = 156;
  const swatchH = 340;

  palette.colors.forEach((color, i) => {
    const x = width - margin - swatchW - i * (swatchW + gap);
    ctx.fillStyle = color;
    roundRect(ctx, x, top, swatchW, swatchH, 16);
    ctx.fill();

    ctx.fillStyle = readableInk(color);
    ctx.textAlign = 'right';
    ctx.font = `500 17px ${META_FONT}`;
    ctx.fillText(color.toUpperCase(), x + swatchW - 16, top + swatchH - 18);
  });

  ctx.fillStyle = MUTED;
  ctx.textAlign = 'right';
  ctx.font = `400 14px ${META_FONT}`;
  ctx.fillText('معمل الخطوط — kl0l69.github.io/font-lab', width - 48, height - 36);

  const blob = await toBlob(canvas);
  downloadFile(`palette-${(palette.name || 'colors').replace(/\s+/g, '-')}.png`, blob, 'image/png');
}

export interface ScaleExportStep {
  name: string;
  px: number;
}

export interface ScaleExportOptions {
  title: string;
  steps: ScaleExportStep[];
  sample: string;
  fontFamily?: string;
  weight: number;
}

/** سلّم المقاسات كصورة PNG فيها كل درجة بخطها وحجمها. */
export async function exportScaleImage(opts: ScaleExportOptions): Promise<void> {
  const width = 1200;
  const margin = 56;
  const headerH = 150;
  const rows = opts.steps.map((s) => ({ ...s, rowH: Math.max(64, s.px * 1.45) }));
  const height = headerH + rows.reduce((sum, r) => sum + r.rowH, 0) + 90;
  const { canvas, ctx } = makeCanvas(width, height);

  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, width, height);

  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = ACCENT;
  ctx.font = `600 15px ${META_FONT}`;
  ctx.fillText('حقيبة المصمم · سلّم المقاسات', width - margin, 56);

  ctx.fillStyle = INK;
  ctx.font = `700 38px ${UI_FONT}`;
  ctx.fillText(opts.title || 'سلّم المقاسات', width - margin, 108);

  let y = headerH;
  rows.forEach((row, i) => {
    if (i % 2 === 0) {
      ctx.fillStyle = 'rgba(23,22,15,0.03)';
      ctx.fillRect(0, y, width, row.rowH);
    }

    ctx.fillStyle = MUTED;
    ctx.textAlign = 'right';
    ctx.font = `500 13px ${META_FONT}`;
    ctx.fillText(`${row.name} · ${row.px}px`, width - margin, y + 22);

    ctx.fillStyle = INK;
    ctx.textAlign = 'right';
    const size = Math.min(row.px, row.rowH - 40);
    ctx.font = `${opts.weight} ${size}px ${opts.fontFamily ? `"${opts.fontFamily}", ` : ''}${UI_FONT}`;
    ctx.fillText(opts.sample, width - margin, y + row.rowH - 16);

    y += row.rowH;
  });

  ctx.fillStyle = MUTED;
  ctx.textAlign = 'right';
  ctx.font = `400 14px ${META_FONT}`;
  ctx.fillText('معمل الخطوط — kl0l69.github.io/font-lab', width - margin, height - 34);

  const blob = await toBlob(canvas);
  downloadFile(`type-scale-${Date.now()}.png`, blob, 'image/png');
}

export interface SummaryExportOptions {
  name: string;
  tagline: string;
  headingFamily?: string;
  bodyFamily?: string;
  palette?: Palette;
  steps: ScaleExportStep[];
}

/** ملخص بصري للمشروع كصورة واحدة. */
export async function exportSummaryImage(opts: SummaryExportOptions): Promise<void> {
  const width = 1200;
  const height = 760;
  const { canvas, ctx } = makeCanvas(width, height);

  const bg = opts.palette?.colors[0] || PAPER;
  const fg = opts.palette ? opts.palette.colors[opts.palette.colors.length - 1] : INK;
  const accent = opts.palette?.colors[3] || ACCENT;

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = accent;
  ctx.font = `600 15px ${META_FONT}`;
  ctx.fillText(opts.name || 'المشروع', width - 64, 78);

  ctx.fillStyle = fg;
  ctx.font = `700 56px ${opts.headingFamily ? `"${opts.headingFamily}", ` : ''}${UI_FONT}`;
  const words = (opts.tagline || '').split(' ');
  const lines: string[] = [];
  let line = '';
  words.forEach((word) => {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > width - 128) {
      if (line) lines.push(line);
      line = word;
    } else {
      line = test;
    }
  });
  if (line) lines.push(line);
  lines.slice(0, 3).forEach((text, i) => {
    ctx.fillText(text, width - 64, 150 + i * 66);
  });

  const paragraph =
    'نظام بصري كامل: خط عناوين، خط نصوص، لوحة ألوان، وسلّم مقاسات. كل عنصر اتختار من حقيبة المصمم واتجرّب على الشاشة قبل ما يثبت.';
  ctx.fillStyle = fg;
  ctx.globalAlpha = 0.85;
  ctx.font = `400 22px ${opts.bodyFamily ? `"${opts.bodyFamily}", ` : ''}${UI_FONT}`;
  const pWords = paragraph.split(' ');
  let pLine = '';
  let pY = 400;
  pWords.forEach((word) => {
    const test = pLine ? `${pLine} ${word}` : word;
    if (ctx.measureText(test).width > width - 128) {
      ctx.fillText(pLine, width - 64, pY);
      pLine = word;
      pY += 36;
    } else {
      pLine = test;
    }
  });
  if (pLine) ctx.fillText(pLine, width - 64, pY);
  ctx.globalAlpha = 1;

  if (opts.palette) {
    const count = opts.palette.colors.length;
    const gap = 10;
    const barW = (width - 128 - gap * (count - 1)) / count;
    opts.palette.colors.forEach((color, i) => {
      const x = width - 64 - barW - i * (barW + gap);
      ctx.fillStyle = color;
      roundRect(ctx, x, 560, barW, 76, 10);
      ctx.fill();
    });
  }

  ctx.fillStyle = fg;
  ctx.globalAlpha = 0.6;
  ctx.textAlign = 'right';
  ctx.font = `500 13px ${META_FONT}`;
  ctx.fillText(opts.steps.map((s) => `${s.name} ${s.px}`).join('  ·  '), width - 64, 680);
  ctx.globalAlpha = 1;

  const blob = await toBlob(canvas);
  downloadFile(`project-${Date.now()}.png`, blob, 'image/png');
}
