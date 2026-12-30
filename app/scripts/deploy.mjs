import { cp, mkdir, readdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

/**
 * ينشر ناتج البناء (app/dist) في جذر الريبو، لأن GitHub Pages بيقدّم من main/root.
 * بيحذف ملفات البناء القديمة الأول عشان ما تتراكمش.
 */
const appDir = path.resolve(import.meta.dirname, '..');
const dist = path.join(appDir, 'dist');
const root = path.resolve(appDir, '..');

if (!existsSync(dist)) {
  console.error('مفيش مجلد dist — شغّل npm run build الأول.');
  process.exit(1);
}

const keep = new Set(['app', '.git', '.gitignore', 'README.md', '.github', 'CNAME']);
const entries = await readdir(root);

for (const entry of entries) {
  if (keep.has(entry)) continue;
  await rm(path.join(root, entry), { recursive: true, force: true });
}

// ناتج البناء في مجلد site/ (ده اللي بيترفع على Pages)، وكمان في جذر الريبو للتوافق.
const site = path.join(root, 'site');
await rm(site, { recursive: true, force: true });
await mkdir(site, { recursive: true });

for (const entry of await readdir(dist)) {
  await cp(path.join(dist, entry), path.join(root, entry), { recursive: true });
  await cp(path.join(dist, entry), path.join(site, entry), { recursive: true });
}
console.log('اتنشر ناتج البناء في جذر الريبو.');
