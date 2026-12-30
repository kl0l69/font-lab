import { useMemo, useState } from 'react';
import { IconCheck, IconCopy, IconPalette, IconPlus, IconSparkles, IconTrash, IconUpload } from '../components/Icons';
import {
  HARMONY_LABELS,
  buildPalette,
  buildShades,
  gradientFrom,
  normalizeHex,
  paletteFromImage,
  randomBase,
  readableInk,
  wcag,
  type HarmonyMode,
} from '../lib/color';
import { copyText, cx, formatDate } from '../lib/util';
import { useStore } from '../state/store';

const MODES: HarmonyMode[] = ['analogous', 'complement', 'split', 'triad', 'tetrad', 'mono'];

export function ColorsView() {
  const { state, addPalette, removePalette, updatePalette, patchProject, toast } = useStore();
  const [base, setBase] = useState('#c2402a');
  const [mode, setMode] = useState<HarmonyMode>('analogous');
  const [colors, setColors] = useState<string[]>(() => buildPalette('#c2402a', 'analogous', 5));
  const [name, setName] = useState('');
  const [fg, setFg] = useState('#17160f');
  const [bg, setBg] = useState('#f2efe8');
  const [busy, setBusy] = useState(false);

  const generate = (nextBase = base, nextMode = mode) => {
    const palette = buildPalette(nextBase, nextMode, 5);
    setColors(palette);
    setBg(palette[0]);
    setFg(palette[palette.length - 1]);
  };

  const verdict = useMemo(() => wcag(fg, bg), [fg, bg]);
  const shades = useMemo(() => buildShades(base), [base]);

  const save = () => {
    const palette = addPalette({ name: name.trim() || `لوحة ${state.palettes.length + 1}`, colors, mode });
    patchProject({ paletteId: palette.id });
    setName('');
    toast('اللوحة اتحفظت وبقت لوحة المشروع');
  };

  return (
    <div className="view">
      <header className="view-head">
        <div>
          <p className="eyebrow">حقيبة المصمم</p>
          <h1>الألوان</h1>
          <p className="lede">ولّد لوحة من لون واحد بنظرية ألوان، خدها من صورة، شوف التباين، واحفظها في الحقيبة.</p>
        </div>
      </header>

      <section className="panel">
        <div className="panel-head">
          <h2>
            <IconPalette /> مولّد اللوحات
          </h2>
          <div className="panel-acts">
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => {
                const next = randomBase();
                setBase(next);
                generate(next, mode);
              }}
            >
              <IconSparkles /> لون عشوائي
            </button>
          </div>
        </div>

        <div className="color-controls">
          <label className="color-field">
            <span>اللون الأساس</span>
            <span className="color-input">
              <input type="color" value={normalizeHex(base)} onChange={(e) => { setBase(e.target.value); generate(e.target.value, mode); }} />
              <input
                type="text"
                value={base}
                onChange={(e) => {
                  const v = e.target.value;
                  setBase(v);
                  if (/^#?[0-9a-f]{6}$/i.test(v)) generate(normalizeHex(v), mode);
                }}
              />
            </span>
          </label>

          <div className="modes">
            {MODES.map((m) => (
              <button
                key={m}
                type="button"
                className={cx('chip', mode === m && 'is-on')}
                onClick={() => {
                  setMode(m);
                  generate(base, m);
                }}
              >
                {HARMONY_LABELS[m]}
              </button>
            ))}
          </div>

          <label className="btn btn--ghost btn--sm file-btn">
            <IconUpload /> من صورة
            <input
              type="file"
              accept="image/*"
              hidden
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setBusy(true);
                try {
                  const extracted = await paletteFromImage(file, 5);
                  if (extracted.length) {
                    setColors(extracted);
                    setBg(extracted[0]);
                    setFg(extracted[extracted.length - 1]);
                    toast('اللوحة اتاخدت من الصورة');
                  } else {
                    toast('مش قادر أقرا ألوان الصورة', 'warn');
                  }
                } finally {
                  setBusy(false);
                  e.target.value = '';
                }
              }}
            />
          </label>
        </div>

        <div className="swatches">
          {colors.map((color) => {
            const ink = readableInk(color);
            return (
              <button
                key={color}
                type="button"
                className="swatch"
                style={{ background: color, color: ink }}
                onClick={async () => toast((await copyText(color)) ? `اتنسخ ${color}` : 'مش قادر أنسخ')}
                title="اضغط لنسخ الكود"
              >
                <span className="swatch-hex">{color}</span>
                <span className="swatch-ratio">{wcag(color, ink).ratio >= 4.5 ? 'AA' : 'Aa'}</span>
              </button>
            );
          })}
        </div>

        <div className="gradient-bar" style={{ background: gradientFrom(colors) }} />

        <div className="save-row">
          <input
            type="text"
            placeholder="اسم اللوحة (اختياري)"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button type="button" className="btn btn--primary" onClick={save} disabled={busy}>
            <IconPlus /> احفظ اللوحة
          </button>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={async () => {
              const css = `:root {\n${colors.map((c, i) => `  --color-${i + 1}: ${c};`).join('\n')}\n}`;
              toast((await copyText(css)) ? 'اتنسخ كود الألوان' : 'مش قادر أنسخ');
            }}
          >
            <IconCopy /> كود CSS
          </button>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={async () => {
              const css = `background: ${gradientFrom(colors)};`;
              toast((await copyText(css)) ? 'اتنسخ التدرّج' : 'مش قادر أنسخ');
            }}
          >
            تدرّج
          </button>
        </div>

        <div className="shades">
          {shades.map((shade) => (
            <button
              key={shade}
              type="button"
              className="shade"
              style={{ background: shade, color: readableInk(shade) }}
              onClick={async () => toast((await copyText(shade)) ? `اتنسخ ${shade}` : 'مش قادر أنسخ')}
            >
              {shade}
            </button>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>فاحص التباين</h2>
          <span className={cx('verdict', verdict.aaNormal ? 'is-ok' : 'is-bad')}>{verdict.label}</span>
        </div>
        <div className="contrast-grid">
          <label className="color-field">
            <span>النص</span>
            <span className="color-input">
              <input type="color" value={normalizeHex(fg)} onChange={(e) => setFg(e.target.value)} />
              <input type="text" value={fg} onChange={(e) => setFg(e.target.value)} />
            </span>
          </label>
          <label className="color-field">
            <span>الخلفية</span>
            <span className="color-input">
              <input type="color" value={normalizeHex(bg)} onChange={(e) => setBg(e.target.value)} />
              <input type="text" value={bg} onChange={(e) => setBg(e.target.value)} />
            </span>
          </label>
          <div className="contrast-sample" style={{ background: normalizeHex(bg), color: normalizeHex(fg) }}>
            <strong>نص كبير ٢٤px</strong>
            <span>نص عادي ١٦px — التصميم الجيد يُرى قبل أن يُقرأ.</span>
          </div>
        </div>
        <ul className="contrast-list">
          <li className={verdict.aaNormal ? 'ok' : 'bad'}>
            AA نص عادي (٤.٥:١) {verdict.aaNormal ? <IconCheck /> : null}
          </li>
          <li className={verdict.aaLarge ? 'ok' : 'bad'}>
            AA نص كبير (٣:١) {verdict.aaLarge ? <IconCheck /> : null}
          </li>
          <li className={verdict.aaaNormal ? 'ok' : 'bad'}>
            AAA نص عادي (٧:١) {verdict.aaaNormal ? <IconCheck /> : null}
          </li>
          <li className="ratio">النسبة: {verdict.ratio.toFixed(2)}:1</li>
        </ul>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>لوحاتي</h2>
          <span className="muted">{state.palettes.length} لوحة محفوظة</span>
        </div>
        {state.palettes.length ? (
          <div className="palette-grid">
            {state.palettes.map((p) => (
              <article key={p.id} className="palette-card">
                <div className="palette-strip">
                  {p.colors.map((c) => (
                    <span key={c} style={{ background: c }} />
                  ))}
                </div>
                <div className="palette-info">
                  <input
                    className="palette-name"
                    value={p.name}
                    onChange={(e) => updatePalette(p.id, { name: e.target.value })}
                    aria-label="اسم اللوحة"
                  />
                  <small>
                    {HARMONY_LABELS[p.mode as HarmonyMode] || p.mode} · {formatDate(p.createdAt)}
                  </small>
                </div>
                <div className="palette-acts">
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => {
                      patchProject({ paletteId: p.id });
                      toast('اللوحة بقت لوحة المشروع');
                    }}
                  >
                    استخدمها
                  </button>
                  <button
                    type="button"
                    className="icon-btn icon-btn--danger"
                    onClick={() => {
                      removePalette(p.id);
                      toast('اللوحة اتمسحت');
                    }}
                    aria-label="حذف اللوحة"
                  >
                    <IconTrash />
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="hint">لسه مفيش لوحات محفوظة — ولّد واحدة واحفظها.</p>
        )}
      </section>
    </div>
  );
}
