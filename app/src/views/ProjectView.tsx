import { FontPicker } from '../components/FontPicker';
import { IconCopy, IconDownload } from '../components/Icons';
import { buildCss, buildJson, scaleSteps } from '../lib/export';
import { nearest } from '../lib/fontload';
import { useFontLoad } from '../lib/useFontLoad';
import { copyText, downloadFile, slugify } from '../lib/util';
import { useStore } from '../state/store';

export function ProjectView() {
  const { state, itemById, patchProject, toast } = useStore();
  const { project } = state;
  const heading = itemById(project.headingId);
  const body = itemById(project.bodyId);
  const palette = state.palettes.find((p) => p.id === project.paletteId);
  const scale = state.scales.find((s) => s.id === project.scaleId);

  useFontLoad(heading, [nearest(heading?.weights || [400], 700)]);
  useFontLoad(body, [nearest(body?.weights || [400], 400)]);

  const steps = scale ? scaleSteps(scale.base, scale.ratio, scale.steps) : scaleSteps(16, 1.25, 7);
  const css = buildCss({ project, heading, body, palette, scale });
  const json = buildJson({ project, heading, body, palette, scale });

  return (
    <div className="view">
      <header className="view-head">
        <div>
          <p className="eyebrow">حقيبة المصمم</p>
          <h1>المشروع</h1>
          <p className="lede">اجمع اختياراتك — خطوط، لوحة، مقاسات — في نظام واحد، وشوفه حيّ، وصدّره كود جاهز.</p>
        </div>
      </header>

      <div className="project-grid">
        <section className="panel">
          <div className="panel-head">
            <h2>اختيارات المشروع</h2>
          </div>
          <label className="field">
            <span>اسم المشروع</span>
            <input type="text" value={project.name} onChange={(e) => patchProject({ name: e.target.value })} />
          </label>
          <label className="field">
            <span>الجملة التعريفية</span>
            <input type="text" value={project.tagline} onChange={(e) => patchProject({ tagline: e.target.value })} />
          </label>
          <div className="field">
            <span>خط العناوين</span>
            <FontPicker value={project.headingId} onChange={(id) => patchProject({ headingId: id })} allowEmpty />
          </div>
          <div className="field">
            <span>خط النصوص</span>
            <FontPicker value={project.bodyId} onChange={(id) => patchProject({ bodyId: id })} allowEmpty />
          </div>
          <label className="field">
            <span>اللوحة</span>
            <select value={project.paletteId || ''} onChange={(e) => patchProject({ paletteId: e.target.value || null })}>
              <option value="">بدون</option>
              {state.palettes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>سلّم المقاسات</span>
            <select value={project.scaleId || ''} onChange={(e) => patchProject({ scaleId: e.target.value || null })}>
              <option value="">بدون</option>
              {state.scales.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>

          <div className="save-row">
            <button
              type="button"
              className="btn btn--primary"
              onClick={async () => toast((await copyText(css)) ? 'اتنسخ كود المشروع' : 'مش قادر أنسخ')}
            >
              <IconCopy /> انسخ CSS
            </button>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => downloadFile(`${slugify(project.name)}-tokens.css`, css, 'text/css')}
            >
              <IconDownload /> نزّل CSS
            </button>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => downloadFile(`${slugify(project.name)}-kit.json`, json, 'application/json')}
            >
              <IconDownload /> نزّل JSON
            </button>
          </div>
        </section>

        <section className="panel panel--preview">
          <div className="panel-head">
            <h2>معاينة حيّة</h2>
            {palette ? <span className="muted">{palette.name}</span> : null}
          </div>
          <div
            className="preview-site"
            style={{
              background: palette?.colors[0] || 'var(--surface)',
              color: palette?.colors[palette.colors.length - 1] || 'var(--ink)',
            }}
          >
            <p className="preview-eyebrow" style={{ color: palette?.colors[3] || 'var(--accent)' }}>
              {project.name}
            </p>
            <h2
              style={{
                fontFamily: heading ? `"${heading.family}"` : undefined,
                fontWeight: nearest(heading?.weights || [400], 700),
                fontSize: `${Math.round(steps[steps.length - 2]?.px || 40)}px`,
              }}
            >
              {project.tagline}
            </h2>
            <p
              style={{
                fontFamily: body ? `"${body.family}"` : undefined,
                fontWeight: nearest(body?.weights || [400], 400),
                fontSize: `${steps[2]?.px || 16}px`,
              }}
            >
              ده نص تجريبي بيوضّح شكل المحتوى في المشروع: فقرة قصيرة، سطر عنوان، وقائمة ألوان ومقاسات تحكم كل حاجة
              بعد كده.
            </p>
            <div className="preview-scale">
              {steps.map((s) => (
                <span key={s.name}>
                  {s.name} · {s.px}
                </span>
              ))}
            </div>
            {palette ? (
              <div className="pair-strip">
                {palette.colors.map((c) => (
                  <span key={c} style={{ background: c }} />
                ))}
              </div>
            ) : null}
          </div>

          <details className="code-details">
            <summary>الكود المولّد</summary>
            <pre>{css}</pre>
          </details>
        </section>
      </div>
    </div>
  );
}
