import { useEffect, useMemo, useRef } from 'react';
import { FontCard } from '../components/FontCard';
import { InstallButton } from '../components/InstallButton';
import { IconEye, IconPlus, IconSearch, IconShuffle } from '../components/Icons';
import { DEFAULT_AR, DEFAULT_LA } from '../lib/storage';
import type { Category, FontItem } from '../lib/types';
import { cx } from '../lib/util';
import { useStore } from '../state/store';

const CATS: { key: 'all' | Category; label: string }[] = [
  { key: 'all', label: 'الكل' },
  { key: 'sans', label: 'سَنس' },
  { key: 'serif', label: 'سِريف' },
  { key: 'display', label: 'دِسبلاي' },
  { key: 'slab', label: 'سْلاب' },
  { key: 'script', label: 'سكريبت' },
];

interface Props {
  onOpenFont: (item: FontItem) => void;
  onAddFont: () => void;
  onOpenBag: () => void;
}

export function LabView({ onOpenFont, onAddFont, onOpenBag }: Props) {
  const { state, items, visibleItems, patchLab } = useStore();
  const searchRef = useRef<HTMLInputElement | null>(null);

  const counts = useMemo(() => {
    const byScript: Record<string, number> = { all: items.length, arabic: 0, latin: 0 };
    const byCat: Record<string, number> = { all: items.length };
    const byStyle: Record<string, number> = {};
    for (const i of items) {
      byScript[i.script] = (byScript[i.script] ?? 0) + 1;
      byCat[i.category] = (byCat[i.category] ?? 0) + 1;
      if (i.style) byStyle[i.style] = (byStyle[i.style] ?? 0) + 1;
    }
    const styles = Object.keys(byStyle).sort((a, b) => byStyle[b] - byStyle[a]);
    return { byScript, byCat, byStyle, styles };
  }, [items]);

  const mineCount = useMemo(() => items.filter((i) => i.mine).length, [items]);
  const openCount = useMemo(() => items.filter((i) => !i.mine).length, [items]);

  const stats = useMemo(() => {
    const scope = items.filter((i) => (state.lab.collection === 'mine' ? !!i.mine : !i.mine));
    const arabic = scope.filter((i) => i.script === 'arabic').length;
    const latin = scope.filter((i) => i.script === 'latin').length;
    return { total: scope.length, arabic, latin, custom: state.custom.length, hidden: state.hidden.length };
  }, [items, state.lab.collection, state.custom.length, state.hidden.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
      if (e.key === '/' && !typing) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="view view--lab">
      <section className="hero">
        <p className="eyebrow">حقيبة المصمم · المعمل</p>
        <h1>
          اكتب جملة واحدة،
          <br />
          وشوفها في <span className="num">{stats.total}</span> خط.
          {state.lab.collection === 'mine' ? <span className="hero-tag">خطوطك</span> : null}
        </h1>
        <p className="lede">
          كل خطوط الحقيبة — عربي وإنجليزي — بتظهر بنفس الجملة في نفس اللحظة. غيّر النص والحجم والوزن، وأضف خطوطك
          الخاصة، والخطوط بتتحمّل عند الحاجة بس.
        </p>
        <ul className="stats">
          <li>
            <b>{stats.total}</b>
            <span>عيلة خط</span>
          </li>
          <li>
            <b>{stats.arabic}</b>
            <span>عربي</span>
          </li>
          <li>
            <b>{stats.latin}</b>
            <span>لاتيني</span>
          </li>
          <li>
            <b>{stats.custom}</b>
            <span>خطوطك</span>
          </li>
        </ul>
        <div className="hero-install">
          <InstallButton />
        </div>
        {stats.hidden ? (
          <button type="button" className="hero-note" onClick={onOpenBag}>
            <IconEye /> {stats.hidden} خط مخفي — ارجعه من الحقيبة
          </button>
        ) : null}
      </section>

      <section className="console" aria-label="أدوات التجربة">
        <div className="console-fields">
          <div className="field">
            <div className="field-head">
              <label htmlFor="txt-ar">نص عربي</label>
              <button type="button" className="mini" onClick={() => patchLab({ ar: DEFAULT_AR })}>
                رجّع
              </button>
            </div>
            <textarea
              id="txt-ar"
              rows={2}
              dir="rtl"
              spellCheck={false}
              value={state.lab.ar}
              onChange={(e) => patchLab({ ar: e.target.value })}
            />
          </div>
          <div className="field">
            <div className="field-head">
              <label htmlFor="txt-la">English sample</label>
              <button type="button" className="mini" onClick={() => patchLab({ la: DEFAULT_LA })}>
                Reset
              </button>
            </div>
            <textarea
              id="txt-la"
              rows={2}
              dir="ltr"
              spellCheck={false}
              value={state.lab.la}
              onChange={(e) => patchLab({ la: e.target.value })}
            />
          </div>
        </div>

        <div className="console-row">
          <label className="slider">
            <span>الحجم</span>
            <input
              type="range"
              min={20}
              max={96}
              value={state.lab.size}
              onChange={(e) => patchLab({ size: Number(e.target.value) })}
            />
            <b>{state.lab.size}px</b>
          </label>

          <label className="select">
            <span>الوزن</span>
            <select
              value={String(state.lab.weight)}
              onChange={(e) => patchLab({ weight: e.target.value === 'auto' ? 'auto' : Number(e.target.value) })}
            >
              <option value="auto">تلقائي</option>
              {[100, 200, 300, 400, 500, 600, 700, 800, 900].map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>
          </label>

          <label className="select">
            <span>الترتيب</span>
            <select value={state.lab.sort} onChange={(e) => patchLab({ sort: e.target.value as typeof state.lab.sort })}>
              <option value="default">الافتراضي</option>
              <option value="az">أ → ي</option>
              <option value="za">ي → أ</option>
              <option value="random">عشوائي</option>
            </select>
          </label>

          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => patchLab({ sort: 'random', shuffleSeed: Math.floor(Math.random() * 9999) + 1 })}
            title="خلط الترتيب"
          >
            <IconShuffle /> خلط
          </button>
          <button type="button" className="btn btn--primary btn--sm" onClick={onAddFont}>
            <IconPlus /> أضف خط
          </button>
        </div>

        <div className="filterbar">
          <div className="segmented segmented--collection" role="tablist" aria-label="المجموعة">
            <button
              type="button"
              role="tab"
              aria-selected={state.lab.collection === 'open'}
              className={cx(state.lab.collection === 'open' && 'is-on')}
              onClick={() => patchLab({ collection: 'open', style: 'all' })}
            >
              المكتبة المفتوحة
              <i className="chip-count">{openCount}</i>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={state.lab.collection === 'mine'}
              className={cx(state.lab.collection === 'mine' && 'is-on')}
              onClick={() => patchLab({ collection: 'mine', style: 'all' })}
            >
              خطوطي
              <i className="chip-count">{mineCount}</i>
            </button>
          </div>

          <div className="segmented" role="tablist" aria-label="اللغة">
            {[
              { key: 'all', label: 'الكل' },
              { key: 'arabic', label: 'عربي' },
              { key: 'latin', label: 'لاتيني' },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={state.lab.script === tab.key}
                className={cx(state.lab.script === tab.key && 'is-on')}
                onClick={() => patchLab({ script: tab.key as typeof state.lab.script })}
              >
                {tab.label}
                <i className="chip-count">{counts.byScript[tab.key] ?? 0}</i>
              </button>
            ))}
          </div>

          <div className="chips">
            {CATS.map((c) => (
              <button
                key={c.key}
                type="button"
                className={cx('chip', state.lab.category === c.key && 'is-on')}
                onClick={() => patchLab({ category: c.key })}
              >
                {c.label}
                <i className="chip-count">{counts.byCat[c.key] ?? 0}</i>
              </button>
            ))}
          </div>

          {counts.styles.length ? (
            <div className="chips chips--style" aria-label="أسلوب الخط العربي">
              <button
                type="button"
                className={cx('chip', (!state.lab.style || state.lab.style === 'all') && 'is-on')}
                onClick={() => patchLab({ style: 'all' })}
              >
                كل الأساليب
              </button>
              {counts.styles.map((st) => (
                <button
                  key={st}
                  type="button"
                  className={cx('chip', state.lab.style === st && 'is-on')}
                  onClick={() => patchLab({ style: st })}
                >
                  {st}
                  <i className="chip-count">{counts.byStyle[st]}</i>
                </button>
              ))}
            </div>
          ) : null}

          <label className="search search--inline">
            <IconSearch />
            <input
              ref={searchRef}
              type="search"
              placeholder="دوّر على خط…"
              value={state.lab.query}
              onChange={(e) => patchLab({ query: e.target.value })}
              aria-label="ابحث عن خط"
            />
            <kbd>/</kbd>
          </label>
        </div>

        <p className="result-line">
          {visibleItems.length === 1 ? 'خط واحد' : `${visibleItems.length} خط`}
          {state.lab.query ? ` · نتايج «${state.lab.query}»` : ''}
        </p>
      </section>

      {visibleItems.length ? (
        <div className="grid">
          {visibleItems.map((item, i) => (
            <FontCard
              key={item.id}
              item={item}
              index={i}
              globalWeight={state.lab.weight}
              size={state.lab.size}
              onOpen={onOpenFont}
            />
          ))}
        </div>
      ) : (
        <div className="empty">
          <p>مفيش خط بالفلتر ده.</p>
          <button type="button" className="btn btn--ghost" onClick={() => patchLab({ query: '', script: 'all', category: 'all' })}>
            صفّي الفلاتر
          </button>
        </div>
      )}
    </div>
  );
}
