import { useRef, useState } from 'react';
import { guessFormat, nameFromFile, parseFontFile, type ParsedFont } from '../lib/fontfile';
import { ensureCustomFont } from '../lib/fontload';
import { putFontFile } from '../lib/idb';
import type { Category, Script } from '../lib/types';
import { cx, formatBytes, uid } from '../lib/util';
import { useStore } from '../state/store';
import { IconTrash, IconUpload } from './Icons';
import { Modal } from './Modal';

interface Pending {
  key: string;
  file: File;
  buffer: ArrayBuffer;
  name: string;
  script: Script;
  category: Category;
  weight: number;
  format: string;
  preview: string;
}

const ACCEPT = '.ttf,.otf,.woff,.woff2';

interface Props {
  open: boolean;
  onClose: () => void;
  files?: File[];
}

export function AddFontDialog({ open, onClose, files }: Props) {
  const { addCustomFont, toast } = useStore();
  const [pending, setPending] = useState<Pending[]>([]);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const seen = useRef<Set<string>>(new Set());

  const ingest = async (list: File[]) => {
    const next: Pending[] = [];
    for (const file of list) {
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      if (!['ttf', 'otf', 'woff', 'woff2'].includes(ext)) continue;
      const dedupe = `${file.name}:${file.size}`;
      if (seen.current.has(dedupe)) continue;
      seen.current.add(dedupe);
      const buffer = await file.arrayBuffer();
      const parsed: ParsedFont = ext === 'ttf' || ext === 'otf' ? parseFontFile(buffer) : {};
      const key = uid('p');
      const preview = `FLprev-${key}`;
      try {
        const face = new FontFace(preview, buffer);
        await face.load();
        document.fonts.add(face);
      } catch {
        /* معاينة مش متاحة — الملف هيتضاف عادي */
      }
      next.push({
        key,
        file,
        buffer,
        name: parsed.family || nameFromFile(file.name) || 'خط بدون اسم',
        script: parsed.hasArabic ? 'arabic' : 'latin',
        category: 'sans',
        weight: parsed.weight || 400,
        format: guessFormat(file.name),
        preview,
      });
    }
    if (next.length) setPending((prev) => [...prev, ...next]);
    else toast('الملفات دي مش ملفات خط (.ttf أو .otf أو .woff)', 'warn');
  };

  // لما تتفتح من سحب وإفلات
  const lastFiles = useRef<File[] | undefined>(undefined);
  if (open && files && files !== lastFiles.current) {
    lastFiles.current = files;
    void ingest(files);
  }

  const save = async () => {
    if (!pending.length) return;
    setBusy(true);
    for (const p of pending) {
      const id = `local_${uid('f')}`;
      const family = `FL-${id.replace(/[^a-z0-9]/gi, '')}`;
      try {
        await putFontFile(id, p.buffer);
        const font = {
          id,
          name: p.name.trim() || nameFromFile(p.file.name),
          family,
          fileName: p.file.name,
          format: p.format,
          script: p.script,
          category: p.category,
          weight: p.weight,
          sizeBytes: p.file.size,
          addedAt: Date.now(),
        };
        addCustomFont(font);
        await ensureCustomFont(font);
      } catch {
        toast(`فشل حفظ ${p.file.name}`, 'warn');
      }
    }
    setBusy(false);
    setPending([]);
    toast(pending.length === 1 ? 'الخط اتضاف للحقيبة' : `${pending.length} خطوط اتضافت للحقيبة`);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        setPending([]);
        seen.current.clear();
        onClose();
      }}
      title="أضف خط للحقيبة"
      subtitle="الملف يتحفظ في المتصفح بس — مش بيترفع لأي سيرفر."
      size="wide"
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            إلغاء
          </button>
          <button type="button" className="btn btn--primary" onClick={save} disabled={!pending.length || busy}>
            {busy ? 'بيتحفظ…' : pending.length ? `أضف ${pending.length} للحقيبة` : 'أضف للحقيبة'}
          </button>
        </>
      }
    >
      <label
        className="dropzone"
        onDragOver={(e) => {
          e.preventDefault();
          e.currentTarget.classList.add('is-over');
        }}
        onDragLeave={(e) => e.currentTarget.classList.remove('is-over')}
        onDrop={(e) => {
          e.preventDefault();
          e.currentTarget.classList.remove('is-over');
          void ingest([...e.dataTransfer.files]);
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          multiple
          onChange={(e) => {
            void ingest([...(e.target.files || [])]);
            e.currentTarget.value = '';
          }}
        />
        <IconUpload />
        <strong>اسحب ملفات الخط هنا أو اضغط للاختيار</strong>
        <span>TTF · OTF · WOFF · WOFF2 — تقدر تضيف أكتر من ملف مرة واحدة</span>
      </label>

      {pending.length ? (
        <div className="pending-list">
          {pending.map((p, i) => (
            <div className="pending" key={p.key}>
              <div className="pending-head">
                <span className="pending-file" title={p.file.name}>
                  {p.file.name}
                </span>
                <small>{formatBytes(p.file.size)}</small>
                <button
                  type="button"
                  className="icon-btn icon-btn--tiny"
                  onClick={() => setPending((list) => list.filter((x) => x.key !== p.key))}
                  aria-label="شيل الملف"
                >
                  <IconTrash />
                </button>
              </div>
              <div className="pending-grid">
                <label className="field">
                  <span>الاسم في الحقيبة</span>
                  <input
                    type="text"
                    value={p.name}
                    onChange={(e) =>
                      setPending((list) => list.map((x, xi) => (xi === i ? { ...x, name: e.target.value } : x)))
                    }
                  />
                </label>
                <label className="field">
                  <span>اللغة</span>
                  <select
                    value={p.script}
                    onChange={(e) =>
                      setPending((list) =>
                        list.map((x, xi) => (xi === i ? { ...x, script: e.target.value as Script } : x)),
                      )
                    }
                  >
                    <option value="arabic">عربي</option>
                    <option value="latin">لاتيني</option>
                  </select>
                </label>
                <label className="field">
                  <span>التصنيف</span>
                  <select
                    value={p.category}
                    onChange={(e) =>
                      setPending((list) =>
                        list.map((x, xi) => (xi === i ? { ...x, category: e.target.value as Category } : x)),
                      )
                    }
                  >
                    <option value="sans">سَنس</option>
                    <option value="serif">سِريف</option>
                    <option value="display">دِسبلاي</option>
                    <option value="slab">سْلاب</option>
                    <option value="script">سكريبت</option>
                  </select>
                </label>
                <label className="field">
                  <span>الوزن</span>
                  <select
                    value={p.weight}
                    onChange={(e) =>
                      setPending((list) =>
                        list.map((x, xi) => (xi === i ? { ...x, weight: Number(e.target.value) } : x)),
                      )
                    }
                  >
                    {[100, 200, 300, 400, 500, 600, 700, 800, 900].map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <p
                className="pending-preview"
                dir={p.script === 'arabic' ? 'rtl' : 'ltr'}
                style={{ fontFamily: `"${p.preview}", var(--f-ui)`, fontWeight: p.weight, fontSize: 22, lineHeight: 1.6 }}
              >
                {p.script === 'arabic' ? 'التصميم الجيد يُرى قبل أن يُقرأ' : 'The quick brown fox jumps over the lazy dog'}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <p className="hint">
          بنقرا اسم الخط ووزنه من الملف نفسه لو كان TTF/OTF، وتقدر تغيّر الاسم زي ما تحب. ملفات WOFF/WOFF2 مضغوطة،
          فبناخد الاسم من اسم الملف.
        </p>
      )}
    </Modal>
  );
}
