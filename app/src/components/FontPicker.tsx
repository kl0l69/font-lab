import { useMemo, useRef, useState } from 'react';
import { useStore } from '../state/store';
import { cx } from '../lib/util';
import { IconChevron, IconSearch, IconX } from './Icons';

interface Props {
  value: string | null;
  onChange: (id: string | null) => void;
  placeholder?: string;
  allowEmpty?: boolean;
  label?: string;
}

/** اختيار خط من الحقيبة بالبحث — يعرض ١١٢ عائلة + خطوط المستخدم. */
export function FontPicker({ value, onChange, placeholder = 'اختار خط', allowEmpty = false }: Props) {
  const { items, itemById } = useStore();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const boxRef = useRef<HTMLDivElement | null>(null);
  const selected = itemById(value);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? items.filter((i) => i.name.toLowerCase().includes(q)) : items;
    return list.slice(0, 60);
  }, [items, query]);

  return (
    <div
      className="picker"
      ref={boxRef}
      onBlur={(e) => {
        if (!boxRef.current?.contains(e.relatedTarget as Node)) setOpen(false);
      }}
    >
      <button type="button" className={cx('picker-btn', !selected && 'is-empty')} onClick={() => setOpen((v) => !v)}>
        <span className="picker-name">{selected ? selected.name : placeholder}</span>
        <IconChevron className="picker-arrow" />
      </button>

      {open ? (
        <div className="picker-pop">
          <div className="picker-search">
            <IconSearch />
            <input
              autoFocus
              type="search"
              value={query}
              placeholder="دوّر على خط…"
              onChange={(e) => setQuery(e.target.value)}
            />
            {query ? (
              <button type="button" className="icon-btn icon-btn--tiny" onClick={() => setQuery('')} aria-label="مسح">
                <IconX />
              </button>
            ) : null}
          </div>
          <div className="picker-list" role="listbox">
            {allowEmpty ? (
              <button type="button" className="picker-item picker-item--muted" onClick={() => { onChange(null); setOpen(false); }}>
                بدون
              </button>
            ) : null}
            {results.map((item) => (
              <button
                type="button"
                key={item.id}
                className={cx('picker-item', item.id === value && 'is-on')}
                onClick={() => {
                  onChange(item.id);
                  setOpen(false);
                  setQuery('');
                }}
                role="option"
                aria-selected={item.id === value}
              >
                <span>{item.name}</span>
                <small>{item.custom ? 'خطك' : item.script === 'arabic' ? 'عربي' : 'لاتيني'}</small>
              </button>
            ))}
            {!results.length ? <p className="picker-empty">مفيش خط بالاسم ده</p> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
