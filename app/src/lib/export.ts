import type { FontItem, Palette, Project, Scale } from './types';
import { nearest } from './fontload';

export interface ExportOptions {
  project: Project;
  heading?: FontItem;
  body?: FontItem;
  palette?: Palette;
  scale?: Scale;
}

export function scaleSteps(base: number, ratio: number, steps: number): { name: string; px: number; rem: number }[] {
  const names = ['xs', 'sm', 'base', 'lg', 'xl', '2xl', '3xl', '4xl', '5xl', '6xl'];
  const out: { name: string; px: number; rem: number }[] = [];
  for (let i = 0; i < steps; i++) {
    const power = i - 2; // خطوتين تحت الأساس
    const px = Math.round(base * Math.pow(ratio, power) * 10) / 10;
    out.push({ name: names[i] || `step-${i + 1}`, px, rem: Math.round((px / 16) * 1000) / 1000 });
  }
  return out;
}

export function fontStack(item?: FontItem): string {
  if (!item) return 'var(--f-ui)';
  const fallback = item.script === 'arabic' ? '"IBM Plex Sans Arabic", system-ui, sans-serif' : 'system-ui, sans-serif';
  return `"${item.family}", ${fallback}`;
}

export function buildCss(opts: ExportOptions): string {
  const { project, heading, body, palette, scale } = opts;
  const lines: string[] = [];
  lines.push(`/* ${project.name || 'حقيبة المصمم'} — مولّد من معمل الخطوط */`);
  lines.push(':root {');

  if (heading) {
    lines.push(`  --font-heading: ${fontStack(heading)};`);
    lines.push(`  --weight-heading: ${nearest(heading.weights, 700)};`);
  }
  if (body) {
    lines.push(`  --font-body: ${fontStack(body)};`);
    lines.push(`  --weight-body: ${nearest(body.weights, 400)};`);
  }
  if (scale) {
    scaleSteps(scale.base, scale.ratio, scale.steps).forEach((s) => {
      lines.push(`  --text-${s.name}: ${s.rem}rem;`);
    });
  }
  if (palette) {
    const names = ['50', '100', '200', '300', '400', '500'];
    palette.colors.forEach((c, i) => {
      lines.push(`  --color-${names[i] || i + 1}: ${c};`);
    });
  }
  lines.push('}');
  lines.push('');
  if (heading || body) {
    lines.push('body {');
    if (body) {
      lines.push('  font-family: var(--font-body);');
      lines.push('  font-weight: var(--weight-body);');
    }
    lines.push('  line-height: 1.65;');
    lines.push('}');
    if (heading) {
      lines.push('');
      lines.push('h1, h2, h3 {');
      lines.push('  font-family: var(--font-heading);');
      lines.push('  font-weight: var(--weight-heading);');
      lines.push('  line-height: 1.15;');
      lines.push('}');
    }
  }
  return lines.join('\n');
}

export function buildJson(opts: ExportOptions): string {
  const { project, heading, body, palette, scale } = opts;
  return JSON.stringify(
    {
      name: project.name,
      tagline: project.tagline,
      generatedAt: new Date().toISOString(),
      heading: heading
        ? { name: heading.name, family: heading.family, source: heading.source, designers: heading.designers }
        : null,
      body: body ? { name: body.name, family: body.family, source: body.source } : null,
      palette: palette ? { name: palette.name, colors: palette.colors } : null,
      scale: scale
        ? { base: scale.base, ratio: scale.ratio, steps: scaleSteps(scale.base, scale.ratio, scale.steps) }
        : null,
    },
    null,
    2,
  );
}

export function pairCss(heading: FontItem, body: FontItem, palette?: Palette): string {
  const lines = [
    `/* ${heading.name} + ${body.name} */`,
    `:root {`,
    `  --font-heading: ${fontStack(heading)};`,
    `  --font-body: ${fontStack(body)};`,
  ];
  if (palette) {
    palette.colors.forEach((c, i) => lines.push(`  --color-${i + 1}: ${c};`));
  }
  lines.push('}');
  return lines.join('\n');
}
