import { useState } from 'react';
import { FontPicker } from '../components/FontPicker';
import { IconCopy, IconPlus, IconTrash } from '../components/Icons';
import { pairCss } from '../lib/export';
import { nearest } from '../lib/fontload';
import { useFontLoad } from '../lib/useFontLoad';
import { copyText, formatDate } from '../lib/util';
import { useStore } from '../state/store';

export function PairsView() {
  const { state, itemById, addPair, removePair, toast } = useStore();
  const [headingId, setHeadingId] = useState<string | null>(state.project.headingId);
  const [bodyId, setBodyId] = useState<string | null>(state.project.bodyId);
  const [paletteId, setPaletteId] = useState<string | null>(state.project.paletteId);
  const [sample, setSample] = useState('التصميم الجيد يُرى قبل أن يُقرأ، والنص الجيد يُقرأ مرتين.');

  const heading = itemById(headingId);
  const body = itemById(bodyId);
  const palette = state.palettes.find((p) => p.id === paletteId);

  useFontLoad(heading, [nearest(heading?.weights || [400], 700), 400]);
  useFontLoad(body, [nearest(body?.weights || [400], 400)]);

  return (
    <div className="view">
      <header className="view-head">
        <div>
          <p className="eyebrow">حقيبة المصمم</p>
          <h1>الأزواج</h1>
          <p className="lede">عنوان + نص: جرّب أي اتنين خط من الحقيبة مع بعض، وشوفهم في بطاقة حقيقية قبل ما تستقر.</p>
        </div>
      </header>

      <section className="panel">
        <div className="pair-controls">
          <div className="field">
            <span>خط العناوين</span>
            <FontPicker value={headingId} onChange={setHeadingId} allowEmpty placeholder="اختار خط العناوين" />
          </div>
          <div className="field">
            <span>خط النصوص</span>
            <FontPicker value={bodyId} onChange={setBodyId} allowEmpty placeholder="اختار خط النصوص" />
          </div>
          <label className="field">
            <span>اللوحة</span>
            <select value={paletteId || ''} onChange={(e) => setPaletteId(e.target.value || null)}>
              <option value="">بدون</option>
              {state.palettes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field field--grow">
            <span>نص التجربة</span>
            <input type="text" value={sample} onChange={(e) => setSample(e.target.value)} />
          </label>
        </div>

        <div
          className="pair-preview"
          style={{
            background: palette?.colors[0] || 'var(--surface)',
            color: palette ? palette.colors[palette.colors.length - 1] : 'var(--ink)',
          }}
        >
          <p className="pair-eyebrow" style={{ color: palette?.colors[3] || 'var(--accent)' }}>
            عنوان + نص
          </p>
          <h2
            style={{
              fontFamily: heading ? `"${heading.family}"` : undefined,
              fontWeight: nearest(heading?.weights || [700], 700),
            }}
          >
            {sample}
          </h2>
          <p
            style={{
              fontFamily: body ? `"${body.family}"` : undefined,
              fontWeight: nearest(body?.weights || [400], 400),
            }}
          >
            {sample} لوحة الألوان بتظهر هنا عشان تشوف الخطين مع ألوان المشروع، مش لوحدهم. جرّب تبدّل أي طرف وتشوف الفرق
            على طول.
          </p>
          {palette ? (
            <div className="pair-strip">
              {palette.colors.map((c) => (
                <span key={c} style={{ background: c }} />
              ))}
            </div>
          ) : null}
        </div>

        <div className="save-row">
          <button
            type="button"
            className="btn btn--primary"
            disabled={!heading || !body}
            onClick={() => {
              if (!heading || !body) return;
              addPair({
                name: `${heading.name} + ${body.name}`,
                headingId: heading.id,
                bodyId: body.id,
                paletteId,
                note: sample,
              });
              toast('الزوج اتحفظ');
            }}
          >
            <IconPlus /> احفظ الزوج
          </button>
          <button
            type="button"
            className="btn btn--ghost"
            disabled={!heading || !body}
            onClick={async () => {
              if (!heading || !body) return;
              toast((await copyText(pairCss(heading, body, palette))) ? 'اتنسخ كود الزوج' : 'مش قادر أنسخ');
            }}
          >
            <IconCopy /> كود CSS
          </button>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>أزواجي</h2>
          <span className="muted">{state.pairs.length} محفوظ</span>
        </div>
        {state.pairs.length ? (
          <div className="pair-grid">
            {state.pairs.map((p) => {
              const h = itemById(p.headingId);
              const b = itemById(p.bodyId);
              const pal = state.palettes.find((x) => x.id === p.paletteId);
              return (
                <article key={p.id} className="pair-card">
                  <div className="pair-card-body">
                    <h3 style={{ fontFamily: h ? `"${h.family}"` : undefined, fontWeight: 700 }}>{h?.name || '—'}</h3>
                    <p style={{ fontFamily: b ? `"${b.family}"` : undefined }}>{b?.name || '—'}</p>
                    {pal ? (
                      <div className="pair-strip pair-strip--mini">
                        {pal.colors.map((c) => (
                          <span key={c} style={{ background: c }} />
                        ))}
                      </div>
                    ) : null}
                    <small>{formatDate(p.createdAt)}</small>
                  </div>
                  <div className="pair-card-acts">
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      onClick={() => {
                        setHeadingId(p.headingId);
                        setBodyId(p.bodyId);
                        setPaletteId(p.paletteId);
                      }}
                    >
                      حمّله
                    </button>
                    <button type="button" className="icon-btn icon-btn--danger" onClick={() => removePair(p.id)} aria-label="حذف">
                      <IconTrash />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="hint">لسه مفيش أزواج محفوظة.</p>
        )}
      </section>
    </div>
  );
}
