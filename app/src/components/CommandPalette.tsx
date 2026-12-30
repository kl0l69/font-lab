import { useEffect, useMemo, useState } from 'react';
import { useStore, type ViewKey } from '../state/store';
import { cx } from '../lib/util';
import { IconSearch } from './Icons';

interface Props {
  open: boolean;
  onClose: () => void;
  onNavigate: (view: ViewKey) => void;
  onPickFont: (id: string) => void;
}

const VIEWS: { key: ViewKey; label: string; hint: string }[] = [
  { key: 'lab', label: 'المعمل', hint: 'جرّب كل الخطوط بجملة' },
  { key: 'bag', label: 'الحقيبة', hint: 'أضف وامسح وسمّي الخطوط' },
  { key: 'colors', label: 'الألوان', hint: 'لوحات وتدرجات وتباين' },
  { key: 'scale', label: 'المقاسات', hint: 'سلّم طباعة من أساس ونسبة' },
  { key: 'kashida', label: 'الكشيدة', hint: 'سوّي السطور بالتطويل' },
  { key: 'pairs', label: 'الأزواج', hint: 'عنوان + نص' },
  { key: 'project', label: 'المشروع', hint: 'جمّع الحقيبة وصدّرها' },
];

export function CommandPalette({ open, onClose, onNavigate, onPickFont }: Props) {
  const { items } = useStore();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (open) setQuery('');
  }, [open]);

  const fontMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return items.filter((i) => i.name.toLowerCase().includes(q)).slice(0, 8);
  }, [items, query]);

  const viewMatches = useMemo(() => {
    const q = query.trim();
    if (!q) return VIEWS;
    return VIEWS.filter((v) => v.label.includes(q) || v.key.includes(q.toLowerCase()));
  }, [query]);

  if (!open) return null;

  return (
    <div className="cmdk" role="dialog" aria-modal="true" aria-label="أوامر سريعة">
      <div className="modal-backdrop" onClick={onClose} />
      <div className="cmdk-panel">
        <div className="cmdk-input">
          <IconSearch />
          <input
            autoFocus
            value={query}
            placeholder="روح لقسم أو دور على خط…"
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'Enter') {
                if (fontMatches[0]) {
                  onPickFont(fontMatches[0].id);
                  onClose();
                } else if (viewMatches[0]) {
                  onNavigate(viewMatches[0].key);
                  onClose();
                }
              }
            }}
          />
          <kbd>ESC</kbd>
        </div>
        <div className="cmdk-list">
          {viewMatches.length ? (
            <>
              <p className="cmdk-label">أقسام</p>
              {viewMatches.map((v) => (
                <button
                  key={v.key}
                  type="button"
                  className="cmdk-item"
                  onClick={() => {
                    onNavigate(v.key);
                    onClose();
                  }}
                >
                  <span>{v.label}</span>
                  <small>{v.hint}</small>
                </button>
              ))}
            </>
          ) : null}
          {fontMatches.length ? (
            <>
              <p className="cmdk-label">خطوط</p>
              {fontMatches.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={cx('cmdk-item')}
                  onClick={() => {
                    onPickFont(f.id);
                    onClose();
                  }}
                >
                  <span>{f.name}</span>
                  <small>{f.custom ? 'خطك' : f.script === 'arabic' ? 'عربي' : 'لاتيني'}</small>
                </button>
              ))}
            </>
          ) : null}
          {!viewMatches.length && !fontMatches.length ? <p className="cmdk-empty">مفيش نتايج</p> : null}
        </div>
      </div>
    </div>
  );
}
