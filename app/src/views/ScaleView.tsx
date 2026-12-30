import { useMemo, useState } from 'react';
import { FontPicker } from '../components/FontPicker';
import { IconDownload, IconPlus, IconTrash } from '../components/Icons';
import { scaleSteps } from '../lib/export';
import { nearest } from '../lib/fontload';
import { useFontLoad } from '../lib/useFontLoad';
import { exportScaleImage } from '../lib/image';
import { cx, formatDate } from '../lib/util';
import { useStore } from '../state/store';

const RATIOS = [1.125, 1.2, 1.25, 1.333, 1.414, 1.5, 1.618];

export function ScaleView() {
  const { state, itemById, addScale, removeScale, patchProject, toast } = useStore();
  const [base, setBase] = useState(16);
  const [ratio, setRatio] = useState(1.25);
  const [steps, setSteps] = useState(7);
  const [fontId, setFontId] = useState<string | null>(state.project.headingId);
  const [weight, setWeight] = useState(700);

  const item = itemById(fontId);
  useFontLoad(item, [weight, 400]);

  const scale = useMemo(() => scaleSteps(base, ratio, steps), [base, ratio, steps]);

  return (
    <div className="view">
      <header className="view-head">
        <div>
          <p className="eyebrow">حقيبة المصمم</p>
          <h1>المقاسات</h1>
          <p className="lede">سلّم طباعة واحد يحكم كل أحجام النص في المشروع — من الأساس والنسبة بس.</p>
        </div>
      </header>

      <section className="panel">
        <div className="scale-controls">
          <label className="field">
            <span>حجم الأساس (px)</span>
            <input type="number" min={10} max={32} value={base} onChange={(e) => setBase(Number(e.target.value) || 16)} />
          </label>
          <label className="field">
            <span>النسبة</span>
            <select value={ratio} onChange={(e) => setRatio(Number(e.target.value))}>
              {RATIOS.map((r) => (
                <option key={r} value={r}>
                  {r} — {r === 1.125 ? 'ثانية كبيرة' : r === 1.25 ? 'ثالثة كبيرة' : r === 1.333 ? 'رابعة' : r === 1.414 ? 'خامسة' : r === 1.5 ? 'خامسة' : r === 1.618 ? 'ذهبية' : 'ثانية صغيرة'}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>عدد الدرجات</span>
            <input type="number" min={4} max={10} value={steps} onChange={(e) => setSteps(Number(e.target.value) || 7)} />
          </label>
          <div className="field">
            <span>خط العناوين</span>
            <FontPicker value={fontId} onChange={setFontId} allowEmpty />
          </div>
          <label className="field">
            <span>الوزن</span>
            <select value={weight} onChange={(e) => setWeight(Number(e.target.value))}>
              {(item?.weights || [400, 700]).map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="scale-preview">
          {scale.map((s) => (
            <div key={s.name} className="scale-row">
              <span className="scale-meta">
                {s.name}
                <small>
                  {s.px}px · {s.rem}rem
                </small>
              </span>
              <span
                className="scale-sample"
                style={{
                  fontSize: `${s.px}px`,
                  fontFamily: item ? `"${item.family}"` : undefined,
                  fontWeight: nearest(item?.weights || [400], weight),
                  lineHeight: 1.15,
                }}
              >
                التصميم الجيد
              </span>
            </div>
          ))}
        </div>

        <div className="save-row">
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => {
              const created = addScale({
                name: `سلّم ${ratio} · ${base}px`,
                base,
                ratio,
                steps,
                fontId,
                weight,
              });
              patchProject({ scaleId: created.id });
              toast('السلّم اتحفظ وبقى سلّم المشروع');
            }}
          >
            <IconPlus /> احفظ السلّم
          </button>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={async () => {
              await exportScaleImage({
                title: `سلّم المقاسات · ${base}px × ${ratio}`,
                steps: scale.map((s) => ({ name: s.name, px: Math.round(s.px) })),
                sample: 'التصميم الجيد يُرى قبل أن يُقرأ',
                fontFamily: item?.family,
                weight,
              });
              toast('السلّم اتنزّل كصورة');
            }}
          >
            <IconDownload /> نزّل السلّم (PNG)
          </button>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>سلالمي</h2>
          <span className="muted">{state.scales.length} محفوظ</span>
        </div>
        {state.scales.length ? (
          <ul className="saved-list">
            {state.scales.map((s) => (
              <li key={s.id}>
                <div>
                  <strong>{s.name}</strong>
                  <small>
                    أساس {s.base}px · نسبة {s.ratio} · {s.steps} درجات ·{' '}
                    {itemById(s.fontId)?.name || 'بدون خط'} · {formatDate(s.createdAt)}
                  </small>
                </div>
                <div className="row-acts">
                  <button
                    type="button"
                    className={cx('btn btn--ghost btn--sm')}
                    onClick={() => {
                      patchProject({ scaleId: s.id });
                      setBase(s.base);
                      setRatio(s.ratio);
                      setSteps(s.steps);
                      setFontId(s.fontId);
                      setWeight(s.weight);
                      toast('اتحمّل السلّم في المحرّر');
                    }}
                  >
                    حمّله
                  </button>
                  <button type="button" className="icon-btn icon-btn--danger" onClick={() => removeScale(s.id)} aria-label="حذف">
                    <IconTrash />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="hint">لسه مفيش سلالم محفوظة.</p>
        )}
      </section>
    </div>
  );
}
