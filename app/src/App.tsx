import { useCallback, useEffect, useMemo, useState, type ComponentType, type SVGProps } from 'react';
import { AddFontDialog } from './components/AddFontDialog';
import { CommandPalette } from './components/CommandPalette';
import { InstallButton } from './components/InstallButton';
import {
  IconBag,
  IconCommand,
  IconFlask,
  IconKashida,
  IconLayers,
  IconMoon,
  IconPalette,
  IconPlus,
  IconScale,
  IconSun,
  IconType,
} from './components/Icons';
import { SpecimenSheet } from './components/SpecimenSheet';
import { Toasts } from './components/Toasts';
import type { FontItem } from './lib/types';
import { cx } from './lib/util';
import { useStore, type ViewKey } from './state/store';
import { BagView } from './views/BagView';
import { ColorsView } from './views/ColorsView';
import { KashidaView } from './views/KashidaView';
import { LabView } from './views/LabView';
import { PairsView } from './views/PairsView';
import { ProjectView } from './views/ProjectView';
import { ScaleView } from './views/ScaleView';

type Icon = ComponentType<SVGProps<SVGSVGElement>>;

const NAV: { key: ViewKey; label: string; sub: string; icon: Icon }[] = [
  { key: 'lab', label: 'المعمل', sub: 'LAB', icon: IconFlask },
  { key: 'bag', label: 'الحقيبة', sub: 'BAG', icon: IconBag },
  { key: 'colors', label: 'الألوان', sub: 'COLOR', icon: IconPalette },
  { key: 'scale', label: 'المقاسات', sub: 'SCALE', icon: IconScale },
  { key: 'kashida', label: 'الكشيدة', sub: 'KASHIDA', icon: IconKashida },
  { key: 'pairs', label: 'الأزواج', sub: 'PAIRS', icon: IconType },
  { key: 'project', label: 'المشروع', sub: 'PROJECT', icon: IconLayers },
];

const FONT_EXT = /\.(ttf|otf|woff2?)$/i;

function readView(): ViewKey {
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  return (NAV.find((n) => n.key === raw)?.key ?? 'lab') as ViewKey;
}

export default function App() {
  const { state, toggleTheme, itemById } = useStore();
  const [view, setView] = useState<ViewKey>(() => readView());
  const [specimen, setSpecimen] = useState<FontItem | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [dropFiles, setDropFiles] = useState<File[] | undefined>(undefined);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const onHash = () => setView(readView());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigate = useCallback((next: ViewKey) => {
    setView(next);
    if (window.location.hash !== `#/${next}`) window.location.hash = `#/${next}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
      if (e.key === 'Escape') setPaletteOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const body = useMemo(() => {
    switch (view) {
      case 'bag':
        return <BagView onAddFont={() => { setDropFiles(undefined); setAddOpen(true); }} onOpenFont={setSpecimen} />;
      case 'colors':
        return <ColorsView />;
      case 'scale':
        return <ScaleView />;
      case 'kashida':
        return <KashidaView />;
      case 'pairs':
        return <PairsView />;
      case 'project':
        return <ProjectView />;
      default:
        return (
          <LabView
            onOpenFont={setSpecimen}
            onAddFont={() => { setDropFiles(undefined); setAddOpen(true); }}
            onOpenBag={() => navigate('bag')}
          />
        );
    }
  }, [view, navigate]);

  return (
    <div
      className={cx('app', dragging && 'is-dragging')}
      onDragOver={(e) => {
        if ([...e.dataTransfer.types].includes('Files')) {
          e.preventDefault();
          setDragging(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragging(false);
      }}
      onDrop={(e) => {
        const files = [...e.dataTransfer.files].filter((f) => FONT_EXT.test(f.name));
        setDragging(false);
        if (!files.length) return;
        e.preventDefault();
        setDropFiles(files);
        setAddOpen(true);
      }}
    >
      <aside className="sidebar">
        <a className="brand" href="#/lab" onClick={() => navigate('lab')}>
          <span className="mark">Aa</span>
          <span className="brand-txt">
            <strong>معمل الخطوط</strong>
            <span className="brand-sub">FONT&nbsp;LAB</span>
          </span>
        </a>

        <nav className="nav" aria-label="أقسام الموقع">
          {NAV.map((item) => {
            const IconEl = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                className={cx('nav-item', view === item.key && 'is-on')}
                onClick={() => navigate(item.key)}
                aria-current={view === item.key ? 'page' : undefined}
              >
                <IconEl />
                <span className="nav-label">{item.label}</span>
                <span className="nav-sub">{item.sub}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-foot">
          <div className="side-stats">
            <span>
              <b>{state.custom.length + 112}</b> عائلة
            </span>
            <span>
              <b>{state.palettes.length}</b> لوحة
            </span>
          </div>
          <InstallButton />
          <div className="side-row">
            <button type="button" className="btn btn--ghost btn--sm btn--block" onClick={toggleTheme}>
              {state.theme === 'dark' ? <IconSun /> : <IconMoon />}
              {state.theme === 'dark' ? 'وضع نهاري' : 'وضع ليلي'}
            </button>
          </div>
          <p className="side-note">صنع بـ arsinek</p>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <a className="brand brand--compact" href="#/lab" onClick={() => navigate('lab')}>
            <span className="mark">Aa</span>
            <span className="brand-txt">
              <strong>معمل الخطوط</strong>
              <span className="brand-sub">FONT LAB</span>
            </span>
          </a>
          <div className="topbar-acts">
            <button type="button" className="icon-btn" onClick={() => setPaletteOpen(true)} aria-label="أوامر سريعة">
              <IconCommand />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => { setDropFiles(undefined); setAddOpen(true); }}
              aria-label="أضف خط"
            >
              <IconPlus />
            </button>
            <button type="button" className="icon-btn" onClick={toggleTheme} aria-label="تبديل الوضع">
              {state.theme === 'dark' ? <IconSun /> : <IconMoon />}
            </button>
          </div>
        </header>

        {body}
      </main>

      <nav className="tabbar" aria-label="تنقّل">
        {NAV.map((item) => {
          const IconEl = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              className={cx('tabbar-item', view === item.key && 'is-on')}
              onClick={() => navigate(item.key)}
            >
              <IconEl />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {dragging ? <div className="drop-overlay">سيب ملف الخط هنا</div> : null}

      <AddFontDialog
        open={addOpen}
        files={dropFiles}
        onClose={() => {
          setAddOpen(false);
          setDropFiles(undefined);
        }}
      />
      <SpecimenSheet item={specimen} onClose={() => setSpecimen(null)} />
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onNavigate={navigate}
        onPickFont={(id) => {
          const found = itemById(id);
          if (found) setSpecimen(found);
        }}
      />
      <Toasts />
    </div>
  );
}
