import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { FontPicker } from '../components/FontPicker';
import { IconCopy, IconDownload, IconSparkles, IconTrash } from '../components/Icons';
import { nearest } from '../lib/fontload';
import { useStickyState } from '../lib/hooks';
import { runKashida, wrapByChars, wrapByWidth, type Measure } from '../lib/kashida';
import { useFontLoad } from '../lib/useFontLoad';
import { copyText, cx, downloadFile } from '../lib/util';
import { useStore } from '../state/store';

const DEFAULT_TEXT =
  'التصميم الجيد يُرى قبل أن يُقرأ. الكشيدة هي الطريقة العربية الأصيلة لتسوية السطور، بدل ما تسيب فراغ في آخر السطر أو تمدد المسافات بين الكلمات.';

const MEASURES = [360, 480, 600, 720, 840];

export function KashidaView() {
  const { state, itemById, toast } = useStore();
  const [text, setText] = useStickyState<string>('fontlab.kashida.text', DEFAULT_TEXT);
  const [fontId, setFontId] = useStickyState<string | null>('fontlab.kashida.font', state.project.bodyId || 'g:Alexandria');
  const [size, setSize] = useStickyState<number>('fontlab.kashida.size', 28);
  const [mode, setMode] = useStickyState<'width' | 'chars'>('fontlab.kashida.mode', 'width');
  const [width, setWidth] = useStickyState<number>('fontlab.kashida.width', 600);
  const [chars, setChars] = useStickyState<number>('fontlab.kashida.chars', 55);
  const [aggr, setAggr] = useStickyState<number>('fontlab.kashida.aggr', 3);
  const [justifyLast, setJustifyLast] = useStickyState<boolean>('fontlab.kashida.last', false);
  const [preferMiddle, setPreferMiddle] = useStickyState<boolean>('fontlab.kashida.middle', true);
  const [ready, setReady] = useState(0);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [avail, setAvail] = useState(0);
  const [stageH, setStageH] = useState(0);
  const autoFit = useRef(false);

  const item = itemById(fontId);
  const weight = nearest(item?.weights || [400], 400);
  useFontLoad(item, [weight]);

  useEffect(() => {
    let alive = true;
    const bump = () => {
      if (alive) setReady((n) => n + 1);
    };
    document.fonts?.ready.then(bump).catch(() => undefined);
    if (item && document.fonts?.load) {
      document.fonts.load(`${weight} ${size}px "${item.family}"`).then(bump, bump);
    }
    return () => {
      alive = false;
    };
  }, [item, weight, size]);

  // عرض المتاح للمعاينة + ضبط تلقائي للعرض على الشاشات الصغيرة
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const update = () => setAvail(el.clientWidth);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (autoFit.current || !avail) return;
    autoFit.current = true;
    if (avail < 560 && width > avail - 60) {
      setWidth(Math.max(240, Math.floor(avail - 90)));
    }
  }, [avail, width, setWidth]);

  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);

  const measure: Measure = useMemo(() => {
    return (value: string) => {
      if (!ctxRef.current) {
        const canvas = document.createElement('canvas');
        ctxRef.current = canvas.getContext('2d');
      }
      const ctx = ctxRef.current;
      if (!ctx) return value.length * size * 0.5;
      const family = item ? `"${item.family}"` : 'serif';
      ctx.font = `${weight} ${size}px ${family}, serif`;
      return ctx.measureText(value).width;
    };
  }, [item, weight, size, ready]);

  const result = useMemo(() => {
    if (!text.trim()) {
      return { lines: [], text: '', totalKashidas: 0, minWidth: 0, maxWidth: 0, target: 0 };
    }
    if (mode === 'width') {
      return runKashida(
        text,
        measure,
        { target: width, maxPerGap: aggr, justifyLast, preferMiddle },
        (t) => wrapByWidth(t, measure, width),
      );
    }
    const raw = wrapByChars(text, chars);
    const target = Math.max(...raw.map(measure), 1);
    return runKashida(
      text,
      measure,
      { target, maxPerGap: aggr, justifyLast, preferMiddle },
      () => raw,
    );
  }, [text, mode, width, chars, aggr, justifyLast, preferMiddle, measure]);

  const stretched = result.lines.filter((l) => l.kashidas > 0).length;
  const targetPx = Math.round(result.target);
  const stageWidth = targetPx + 82;
  const scale = avail > 0 && stageWidth > avail ? avail / stageWidth : 1;

  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measureH = () => setStageH(el.offsetHeight);
    measureH();
    const ro = new ResizeObserver(measureH);
    ro.observe(el);
    return () => ro.disconnect();
  }, [result.lines.length, size, targetPx]);

  return (
    <div className="view">
      <header className="view-head">
        <div>
          <p className="eyebrow">حقيبة المصمم</p>
          <h1>الكشيدة</h1>
          <p className="lede">
            اكتب جملة أو فقرة، والتطبيق يدخل التطويل (ـ) في مواضع الكشيدة الشرعية بس — بين الحروف المتصلة، ومش بعد
            الألف والدال والراء والواو، ومش داخل لام-ألف — لحد ما السطور تتساوى.
          </p>
        </div>
      </header>

      <div className="kashida-grid">
        <section className="panel">
          <div className="panel-head">
            <h2>النص والإعدادات</h2>
            <span className="muted">{text.trim().length} حرف</span>
          </div>

          <label className="field">
            <span>النص</span>
            <textarea
              className="kashida-input"
              rows={6}
              dir="rtl"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="الصق الجملة أو الفقرة هنا…"
            />
          </label>

          <div className="kashida-row">
            <div className="field">
              <span>الخط</span>
              <FontPicker value={fontId} onChange={setFontId} allowEmpty placeholder="اختار خط" />
            </div>
            <label className="field">
              <span>الحجم</span>
              <input
                type="number"
                min={12}
                max={96}
                value={size}
                onChange={(e) => setSize(Math.max(12, Math.min(96, Number(e.target.value) || 28)))}
              />
            </label>
          </div>

          <div className="segmented" role="tablist" aria-label="طريقة القياس">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'width'}
              className={cx(mode === 'width' && 'is-on')}
              onClick={() => setMode('width')}
            >
              بعرض محدد
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'chars'}
              className={cx(mode === 'chars' && 'is-on')}
              onClick={() => setMode('chars')}
            >
              بعدد الحروف
            </button>
          </div>

          {mode === 'width' ? (
            <>
              <label className="slider">
                <span>العرض</span>
                <input
                  type="range"
                  min={240}
                  max={1000}
                  step={10}
                  value={width}
                  onChange={(e) => setWidth(Number(e.target.value))}
                />
                <b>{width}px</b>
              </label>
              <div className="chips">
                {MEASURES.map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={cx('chip', width === m && 'is-on')}
                    onClick={() => setWidth(m)}
                  >
                    {m}px
                  </button>
                ))}
              </div>
            </>
          ) : (
            <label className="slider">
              <span>حروف السطر</span>
              <input
                type="range"
                min={20}
                max={110}
                value={chars}
                onChange={(e) => setChars(Number(e.target.value))}
              />
              <b>{chars}</b>
            </label>
          )}

          <label className="slider">
            <span>قوة التمديد</span>
            <input
              type="range"
              min={1}
              max={6}
              value={aggr}
              onChange={(e) => setAggr(Number(e.target.value))}
            />
            <b>{aggr} لكل موضع</b>
          </label>

          <div className="kashida-toggles">
            <label className="check">
              <input type="checkbox" checked={justifyLast} onChange={(e) => setJustifyLast(e.target.checked)} />
              <span>امدد السطر الأخير كذلك</span>
            </label>
            <label className="check">
              <input type="checkbox" checked={preferMiddle} onChange={(e) => setPreferMiddle(e.target.checked)} />
              <span>وزّع الكشيدة من نص السطر</span>
            </label>
          </div>

          <div className="save-row">
            <button
              type="button"
              className="btn btn--primary"
              onClick={async () => {
                const ok = await copyText(result.text);
                toast(ok ? 'اتنسخ النص بالكشيدة' : 'مش قادر أنسخ', ok ? 'ok' : 'warn');
              }}
            >
              <IconCopy /> انسخ النص
            </button>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => downloadFile('kashida.txt', result.text, 'text/plain;charset=utf-8')}
            >
              <IconDownload /> نزّل .txt
            </button>
            <button type="button" className="btn btn--ghost" onClick={() => setText('')}>
              <IconTrash /> فضّي
            </button>
          </div>
        </section>

        <section className="panel panel--preview">
          <div className="panel-head">
            <h2>المعاينة</h2>
            <div className="kashida-stats">
              <span>{result.lines.length} سطر</span>
              <span>{result.totalKashidas} كشيدة</span>
              <span>{stretched} سطر ممدود</span>
            </div>
          </div>

          {result.lines.length ? (
            <>
              <div className="kashida-ruler">
                <span>العرض المستهدف</span>
                <b>{targetPx}px</b>
              </div>
              <div
                className="kashida-viewport"
                ref={viewportRef}
                style={{ height: stageH ? Math.round(stageH * scale) : undefined }}
              >
                <div
                  className="kashida-scaler"
                  ref={stageRef}
                  style={{ width: stageWidth, transform: `scale(${scale})`, transformOrigin: 'top right' }}
                >
                <div className="kashida-stage" style={{ width: stageWidth }}>
                {result.lines.map((line, i) => {
                  const short = line.target > 0 && line.width < line.target - 1.5;
                  return (
                    <div
                      key={i}
                      className={cx('kash-line', short && 'is-short')}
                      style={{
                        fontFamily: item ? `"${item.family}"` : undefined,
                        fontWeight: weight,
                        fontSize: `${size}px`,
                      }}
                    >
                      <span className="kash-text" style={{ width: `${Math.round(result.target)}px` }}>
                        {line.text}
                      </span>
                      <span className="kash-meta">
                        {Math.round(line.width)}px · {line.kashidas} كشيدة
                      </span>
                    </div>
                  );
                  })}
                </div>
                </div>
              </div>
              {scale < 0.995 ? (
                <p className="zoom-note">معاينة مصغّرة {Math.round(scale * 100)}% من المقاس الحقيقي ({targetPx}px)</p>
              ) : (
                <p className="hint">المعاينة بالمقاس الحقيقي ١:١.</p>
              )}
              <p className="hint">
                الرقم جنب كل سطر هو عرضه الفعلي وعدد الكشائد فيه. السطور اللي ماقدرتش توصل للعرض بتظهر باهتة — ده
                بيحصل لما مواضع الكشيدة في السطر تبقى قليلة.
              </p>
            </>
          ) : (
            <div className="empty">
              <IconSparkles />
              <p>اكتب نص في الشمال وشوف الكشيدة هنا.</p>
            </div>
          )}

          <details className="code-details">
            <summary>النص الناتج (بالتطويل)</summary>
            <pre className="kashida-out">{result.text || '—'}</pre>
          </details>
        </section>
      </div>
    </div>
  );
}
