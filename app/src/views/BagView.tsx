import { useMemo, useRef, useState } from 'react';
import { IconCopy, IconDownload, IconEye, IconEyeOff, IconHeart, IconPlus, IconTrash, IconUpload } from '../components/Icons';
import { Modal } from '../components/Modal';
import { downloadFontFile, licenseInfo } from '../lib/download';
import { getFontFile, putFontFile, clearFontFiles } from '../lib/idb';
import type { AppState, CustomFont, FontItem } from '../lib/types';
import { copyText, cx, downloadFile, formatBytes, formatDate } from '../lib/util';
import { useStore } from '../state/store';

type TabKey = 'all' | 'favorites' | 'mine' | 'hidden';

interface Props {
  onAddFont: () => void;
  onOpenFont: (item: FontItem) => void;
}

const CAT_LABEL: Record<string, string> = {
  sans: 'سَنس',
  serif: 'سِريف',
  display: 'دِسبلاي',
  slab: 'سْلاب',
  script: 'سكريبت',
};

export function BagView({ onAddFont, onOpenFont }: Props) {
  const {
    state,
    items,
    toggleFavorite,
    toggleHidden,
    updateCustomFont,
    removeCustomFont,
    restoreAllHidden,
    replaceState,
    resetAll,
    toast,
  } = useStore();
  const [tab, setTab] = useState<TabKey>('all');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const importRef = useRef<HTMLInputElement | null>(null);

  const hiddenSet = useMemo(() => new Set(state.hidden), [state.hidden]);
  const favSet = useMemo(() => new Set(state.favorites), [state.favorites]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = items;
    if (tab === 'favorites') list = list.filter((i) => favSet.has(i.id));
    if (tab === 'mine') list = list.filter((i) => i.custom);
    if (tab === 'hidden') list = list.filter((i) => hiddenSet.has(i.id));
    if (q) list = list.filter((i) => i.name.toLowerCase().includes(q));
    return list;
  }, [items, tab, query, favSet, hiddenSet]);

  const exportBag = async () => {
    const payload = {
      app: 'font-lab',
      version: 2,
      exportedAt: new Date().toISOString(),
      state: {
        ...state,
        custom: state.custom,
      },
      files: {} as Record<string, string>,
    };
    for (const font of state.custom) {
      const data = await getFontFile(font.id);
      if (!data) continue;
      payload.files[font.id] = arrayBufferToBase64(data);
    }
    downloadFile(`font-lab-bag-${Date.now()}.json`, JSON.stringify(payload), 'application/json');
    toast('اتنزّل ملف الحقيبة');
  };

  const importBag = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { state?: AppState; files?: Record<string, string> };
      if (!parsed.state) throw new Error('bad');
      const next: AppState = { ...parsed.state, version: 2 };
      for (const [id, b64] of Object.entries(parsed.files || {})) {
        await putFontFile(id, base64ToArrayBuffer(b64));
      }
      replaceState(next);
      toast('اترجعت الحقيبة من الملف');
    } catch {
      toast('الملف مش ملف حقيبة صالح', 'warn');
    }
  };

  const customById = useMemo(() => {
    const map = new Map<string, CustomFont>();
    state.custom.forEach((c) => map.set(c.id, c));
    return map;
  }, [state.custom]);

  return (
    <div className="view">
      <header className="view-head">
        <div>
          <p className="eyebrow">حقيبة المصمم</p>
          <h1>الحقيبة</h1>
          <p className="lede">كل الخطوط اللي عندك في مكان واحد: سمّي، امسح، اخفي، وارجّع. وكل حاجة محفوظة في المتصفح.</p>
        </div>
        <div className="view-head-acts">
          <button type="button" className="btn btn--primary" onClick={onAddFont}>
            <IconPlus /> أضف خط
          </button>
        </div>
      </header>

      <div className="stat-cards">
        <div className="stat-card">
          <b>{items.length}</b>
          <span>عائلة في الحقيبة</span>
        </div>
        <div className="stat-card">
          <b>{state.custom.length}</b>
          <span>خطوطك الخاصة</span>
        </div>
        <div className="stat-card">
          <b>{state.favorites.length}</b>
          <span>في المفضلة</span>
        </div>
        <div className="stat-card">
          <b>{state.hidden.length}</b>
          <span>مخفي</span>
        </div>
      </div>

      <div className="bag-toolbar">
        <div className="segmented" role="tablist">
          {[
            { key: 'all', label: 'الكل' },
            { key: 'favorites', label: 'المفضلة' },
            { key: 'mine', label: 'خطوطي' },
            { key: 'hidden', label: 'المخفية' },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              className={cx(tab === t.key && 'is-on')}
              onClick={() => setTab(t.key as TabKey)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <label className="search search--inline">
          <input
            type="search"
            placeholder="دوّر بالاسم…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="ابحث في الحقيبة"
          />
        </label>
        {tab === 'hidden' && state.hidden.length ? (
          <button type="button" className="btn btn--ghost btn--sm" onClick={restoreAllHidden}>
            <IconEye /> رجّع الكل
          </button>
        ) : null}
      </div>

      <ul className="bag-list">
        {rows.map((item) => {
          const custom = customById.get(item.id);
          const isHidden = hiddenSet.has(item.id);
          return (
            <li key={item.id} className={cx('bag-row', isHidden && 'is-hidden')}>
              <div className="bag-main">
                {editing === item.id ? (
                  <form
                    className="rename"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const name = draftName.trim();
                      if (name && custom) {
                        updateCustomFont(item.id, { name });
                        toast('الاسم اتغيّر');
                      }
                      setEditing(null);
                    }}
                  >
                    <input autoFocus value={draftName} onChange={(e) => setDraftName(e.target.value)} />
                    <button type="submit" className="btn btn--primary btn--sm">
                      حفظ
                    </button>
                    <button type="button" className="btn btn--ghost btn--sm" onClick={() => setEditing(null)}>
                      إلغاء
                    </button>
                  </form>
                ) : (
                  <button type="button" className="bag-name" onClick={() => onOpenFont(item)}>
                    {item.name}
                  </button>
                )}
                <div className="bag-meta">
                  <span>{item.custom ? 'خطك' : CAT_LABEL[item.category] || item.category}</span>
                  <span>{item.script === 'arabic' ? 'عربي' : 'لاتيني'}</span>
                  <span>{item.weights.length > 1 ? `${item.weights.length} أوزان` : `وزن ${item.weights[0]}`}</span>
                  {custom ? <span>{formatBytes(custom.sizeBytes)} · {formatDate(custom.addedAt)}</span> : null}
                </div>
              </div>

              <div className="bag-acts">
                {custom ? (
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => {
                      setEditing(item.id);
                      setDraftName(item.name);
                    }}
                  >
                    سمّيه
                  </button>
                ) : null}
                <button
                  type="button"
                  className={cx('icon-btn', favSet.has(item.id) && 'is-on')}
                  title="مفضلة"
                  onClick={() => toggleFavorite(item.id)}
                >
                  <IconHeart />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  title={isHidden ? 'رجّعه للشبكة' : 'اخفيه من الشبكة'}
                  onClick={() => toggleHidden(item.id)}
                >
                  {isHidden ? <IconEye /> : <IconEyeOff />}
                </button>
                {licenseInfo(item).allowsFile ? (
                  <button
                    type="button"
                    className="icon-btn"
                    title={`نزّل ${item.name} (woff2)`}
                    onClick={async () => {
                      const res = await downloadFontFile(item, item.weights[0]);
                      toast(res.message, res.ok ? 'ok' : 'warn');
                    }}
                  >
                    <IconDownload />
                  </button>
                ) : null}
                <button
                  type="button"
                  className="icon-btn"
                  title="انسخ الاسم"
                  onClick={async () => toast((await copyText(item.name)) ? 'اتنسخ الاسم' : 'مش قادر أنسخ')}
                >
                  <IconCopy />
                </button>
                {custom ? (
                  <button
                    type="button"
                    className="icon-btn icon-btn--danger"
                    title="حذف من الحقيبة"
                    onClick={() => {
                      removeCustomFont(item.id);
                      toast(`اتحذف ${item.name}`);
                    }}
                  >
                    <IconTrash />
                  </button>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>

      {!rows.length ? <p className="empty-line">مفيش حاجة هنا لسه.</p> : null}

      <section className="backup">
        <h2>نسخة احتياطية من حقيبتك</h2>
        <p className="hint">
          حقيبتك (خطوطك ولوحاتك وأزواجك ومشروعك) محفوظة في المتصفح ده لوحده. لو غيّرت جهاز أو مسحت بيانات المتصفح،
          احفظ نسخة هنا وارجّعها على الجهاز التاني — النسخة دي ملف واحد، مش محتاج تفتحه أو تقرا حاجة فيه.
        </p>
        <div className="backup-acts">
          <button type="button" className="btn btn--ghost" onClick={exportBag}>
            <IconDownload /> احفظ نسخة على جهازك
          </button>
          <button type="button" className="btn btn--ghost" onClick={() => importRef.current?.click()}>
            <IconUpload /> استرجع من نسخة
          </button>
          <input
            ref={importRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void importBag(file);
              e.target.value = '';
            }}
          />
          <button type="button" className="btn btn--danger" onClick={() => setConfirmReset(true)}>
            <IconTrash /> امسح كل حاجة
          </button>
        </div>
      </section>

      <Modal
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="تمسح كل حاجة؟"
        subtitle="هيمسح خطوطك ولوحاتك وأزواجك وكل الإعدادات من المتصفح ده. مفيش رجوع بعد كده."
        footer={
          <>
            <button type="button" className="btn btn--ghost" onClick={() => setConfirmReset(false)}>
              إلغاء
            </button>
            <button
              type="button"
              className="btn btn--danger"
              onClick={async () => {
                await clearFontFiles();
                await resetAll();
                setConfirmReset(false);
                toast('اتمسح كل حاجة');
              }}
            >
              امسح
            </button>
          </>
        }
      >
        <p>الأفضل تنزّل نسخة احتياطية الأول لو مش متأكد.</p>
      </Modal>
    </div>
  );
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

