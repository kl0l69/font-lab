import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { FONTS } from '../data/fonts';
import { HOSTED } from '../data/hosted';
import { MINE } from '../data/mine';
import { ensureCustomFont, forgetCustomFont } from '../lib/fontload';
import { deleteFontFile } from '../lib/idb';
import { clearState, initialState, loadState, saveState } from '../lib/storage';
import type {
  AppState,
  CustomFont,
  Family,
  FontItem,
  LabSettings,
  Pair,
  Palette,
  Project,
  Scale,
} from '../lib/types';

export type ViewKey = 'lab' | 'bag' | 'colors' | 'scale' | 'kashida' | 'pairs' | 'project';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'ok' | 'warn';
}

interface StoreValue {
  state: AppState;
  families: Family[];
  items: FontItem[];
  itemById: (id: string | null | undefined) => FontItem | undefined;
  visibleItems: FontItem[];
  toast: (text: string, tone?: 'ok' | 'warn') => void;
  toasts: ToastMessage[];
  dismissToast: (id: number) => void;
  setTheme: (theme: 'light' | 'dark') => void;
  toggleTheme: () => void;
  patchLab: (patch: Partial<LabSettings>) => void;
  addCustomFont: (font: CustomFont) => void;
  updateCustomFont: (id: string, patch: Partial<CustomFont>) => void;
  removeCustomFont: (id: string) => void;
  toggleFavorite: (id: string) => void;
  toggleHidden: (id: string) => void;
  restoreAllHidden: () => void;
  addPalette: (palette: Omit<Palette, 'id' | 'createdAt'>) => Palette;
  updatePalette: (id: string, patch: Partial<Palette>) => void;
  removePalette: (id: string) => void;
  addScale: (scale: Omit<Scale, 'id' | 'createdAt'>) => Scale;
  removeScale: (id: string) => void;
  addPair: (pair: Omit<Pair, 'id' | 'createdAt'>) => Pair;
  removePair: (id: string) => void;
  patchProject: (patch: Partial<Project>) => void;
  setInstallDismissed: (value: boolean) => void;
  replaceState: (next: AppState) => void;
  resetAll: () => Promise<void>;
}

const StoreContext = createContext<StoreValue | null>(null);

let toastSeq = 0;

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(() => loadState());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = state.theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', state.theme === 'dark' ? '#0c0c0e' : '#f2efe8');
  }, [state.theme]);

  // تسجيل خطوط المستخدم المحفوظة عند أول تحميل
  useEffect(() => {
    state.custom.forEach((font) => {
      void ensureCustomFont(font);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const dismissToast = useCallback((id: number) => {
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    (text: string, tone: 'ok' | 'warn' = 'ok') => {
      const id = ++toastSeq;
      setToasts((list) => [...list.slice(-2), { id, text, tone }]);
      const timer = window.setTimeout(() => dismissToast(id), 2400);
      timers.current.push(timer);
    },
    [dismissToast],
  );

  const patch = useCallback((updater: (prev: AppState) => AppState) => {
    setState((prev) => updater(prev));
  }, []);

  const value = useMemo<StoreValue>(() => {
    const customItems: FontItem[] = state.custom.map((c) => ({
      id: c.id,
      name: c.name,
      family: c.family,
      script: c.script,
      category: c.category,
      weights: [c.weight],
      source: 'local',
      designers: 'خطك',
      custom: true,
      license: 'ofl',
    }));

    const allFamilies: Family[] = [...FONTS, ...HOSTED, ...MINE];
    const builtInItems: FontItem[] = allFamilies.map((f) => ({
      id: f.id,
      name: f.name,
      family: f.family,
      script: f.script,
      category: f.category,
      weights: f.weights,
      source: f.source,
      designers: f.designers,
      custom: false,
      license: f.license ?? 'ofl',
      style: f.style ?? null,
      slug: f.fontshareSlug,
      googleFamily: f.googleFamily,
      hosted: f.hosted ?? null,
      mine: f.mine ?? false,
      licenseName: f.licenseName ?? null,
      licenseFile: f.licenseFile ?? null,
    }));

    const items = [...customItems, ...builtInItems];
    const map = new Map(items.map((i) => [i.id, i]));
    const hiddenSet = new Set(state.hidden);

    const q = state.lab.query.trim().toLowerCase();
    let visible = items.filter((i) => !hiddenSet.has(i.id));
    // مجموعة المستخدم منفصلة تمامًا عن المكتبة المفتوحة
    visible = visible.filter((i) => (state.lab.collection === 'mine' ? !!i.mine : !i.mine));
    if (state.lab.script !== 'all') visible = visible.filter((i) => i.script === state.lab.script);
    if (state.lab.category !== 'all') visible = visible.filter((i) => i.category === state.lab.category);
    if (state.lab.style && state.lab.style !== 'all') visible = visible.filter((i) => i.style === state.lab.style);
    if (q) visible = visible.filter((i) => `${i.name} ${i.designers}`.toLowerCase().includes(q));

    if (state.lab.sort === 'default') {
      // العربي الأول زي مواقع الخطوط العربية
      visible = [...visible].sort((a, b) => {
        if (a.script !== b.script) return a.script === 'arabic' ? -1 : 1;
        return 0;
      });
    }
    if (state.lab.sort === 'az') visible = [...visible].sort((a, b) => a.name.localeCompare(b.name));
    if (state.lab.sort === 'za') visible = [...visible].sort((a, b) => b.name.localeCompare(a.name));
    if (state.lab.sort === 'random') {
      // ترتيب شبه عشوائي ثابت لكل خلطة
      const seeded = (id: string) => {
        let h = 0;
        for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 100000;
        return (h * state.lab.shuffleSeed) % 9973;
      };
      visible = [...visible].sort((a, b) => seeded(a.id) - seeded(b.id));
    }

    return {
      state,
      families: allFamilies,
      items,
      itemById: (id) => (id ? map.get(id) : undefined),
      visibleItems: visible,
      toast,
      toasts,
      dismissToast,
      setTheme: (theme) => patch((prev) => ({ ...prev, theme })),
      toggleTheme: () => patch((prev) => ({ ...prev, theme: prev.theme === 'dark' ? 'light' : 'dark' })),
      patchLab: (p) => patch((prev) => ({ ...prev, lab: { ...prev.lab, ...p } })),
      addCustomFont: (font) => patch((prev) => ({ ...prev, custom: [font, ...prev.custom] })),
      updateCustomFont: (id, p) =>
        patch((prev) => ({
          ...prev,
          custom: prev.custom.map((c) => (c.id === id ? { ...c, ...p } : c)),
        })),
      removeCustomFont: (id) => {
        forgetCustomFont(id);
        void deleteFontFile(id);
        patch((prev) => ({
          ...prev,
          custom: prev.custom.filter((c) => c.id !== id),
          favorites: prev.favorites.filter((f) => f !== id),
          project: {
            ...prev.project,
            headingId: prev.project.headingId === id ? null : prev.project.headingId,
            bodyId: prev.project.bodyId === id ? null : prev.project.bodyId,
          },
          pairs: prev.pairs.filter((p) => p.headingId !== id && p.bodyId !== id),
          scales: prev.scales.map((s) => (s.fontId === id ? { ...s, fontId: null } : s)),
        }));
      },
      toggleFavorite: (id) =>
        patch((prev) => ({
          ...prev,
          favorites: prev.favorites.includes(id)
            ? prev.favorites.filter((f) => f !== id)
            : [...prev.favorites, id],
        })),
      toggleHidden: (id) =>
        patch((prev) => ({
          ...prev,
          hidden: prev.hidden.includes(id) ? prev.hidden.filter((h) => h !== id) : [...prev.hidden, id],
        })),
      restoreAllHidden: () => patch((prev) => ({ ...prev, hidden: [] })),
      addPalette: (palette) => {
        const created: Palette = { ...palette, id: `pal_${Date.now().toString(36)}`, createdAt: Date.now() };
        patch((prev) => ({ ...prev, palettes: [created, ...prev.palettes] }));
        return created;
      },
      updatePalette: (id, p) =>
        patch((prev) => ({
          ...prev,
          palettes: prev.palettes.map((x) => (x.id === id ? { ...x, ...p } : x)),
        })),
      removePalette: (id) =>
        patch((prev) => ({
          ...prev,
          palettes: prev.palettes.filter((p) => p.id !== id),
          pairs: prev.pairs.map((p) => (p.paletteId === id ? { ...p, paletteId: null } : p)),
          project: { ...prev.project, paletteId: prev.project.paletteId === id ? null : prev.project.paletteId },
        })),
      addScale: (scale) => {
        const created: Scale = { ...scale, id: `scl_${Date.now().toString(36)}`, createdAt: Date.now() };
        patch((prev) => ({ ...prev, scales: [created, ...prev.scales] }));
        return created;
      },
      removeScale: (id) =>
        patch((prev) => ({
          ...prev,
          scales: prev.scales.filter((s) => s.id !== id),
          project: { ...prev.project, scaleId: prev.project.scaleId === id ? null : prev.project.scaleId },
        })),
      addPair: (pair) => {
        const created: Pair = { ...pair, id: `pair_${Date.now().toString(36)}`, createdAt: Date.now() };
        patch((prev) => ({ ...prev, pairs: [created, ...prev.pairs] }));
        return created;
      },
      removePair: (id) => patch((prev) => ({ ...prev, pairs: prev.pairs.filter((p) => p.id !== id) })),
      patchProject: (p) => patch((prev) => ({ ...prev, project: { ...prev.project, ...p } })),
      setInstallDismissed: (value) => patch((prev) => ({ ...prev, installDismissed: value })),
      replaceState: (next) => setState(next),
      resetAll: async () => {
        clearState();
        const fresh: AppState = JSON.parse(JSON.stringify(initialState));
        setState(fresh);
      },
    };
  }, [state, toast, patch, dismissToast]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
